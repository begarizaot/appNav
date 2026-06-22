import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Platform } from "react-native";

export interface Coordinate {
  id: string;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  timestamp: number;
  sessionId: string;
  synced: boolean;
}

export interface Session {
  id: string;
  startTime: number;
  endTime: number | null;
  coordinateCount: number;
  synced: boolean;
  driverName: string;
}

interface TrackingContextType {
  isTracking: boolean;
  activeSession: Session | null;
  currentLocation: Coordinate | null;
  sessions: Session[];
  pendingSync: number;
  isSyncing: boolean;
  lastSyncTime: number | null;
  driverName: string;
  setDriverName: (name: string) => void;
  startTracking: () => Promise<void>;
  stopTracking: () => Promise<void>;
  syncNow: () => Promise<void>;
  clearHistory: () => Promise<void>;
  getSessionCoordinates: (sessionId: string) => Promise<Coordinate[]>;
}

const TrackingContext = createContext<TrackingContextType | null>(null);

const SESSIONS_KEY = "driver_sessions";
const COORDINATES_KEY = "driver_coordinates";
const SETTINGS_KEY = "driver_settings";
const LAST_SYNC_KEY = "driver_last_sync";
const SERVER_URL = process.env.EXPO_PUBLIC_DOMAIN
  ? `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/locations`
  : "/api/locations";

function generateId(): string {
  return Date.now().toString() + Math.random().toString(36).substr(2, 9);
}

export function TrackingProvider({ children }: { children: React.ReactNode }) {
  const [isTracking, setIsTracking] = useState(false);
  const [activeSession, setActiveSession] = useState<Session | null>(null);
  const [currentLocation, setCurrentLocation] = useState<Coordinate | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [pendingSync, setPendingSync] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<number | null>(null);
  const [driverName, setDriverNameState] = useState("Driver");

  const locationSubscription = useRef<Location.LocationSubscription | null>(null);
  const activeSessionRef = useRef<Session | null>(null);

  useEffect(() => {
    activeSessionRef.current = activeSession;
  }, [activeSession]);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const [sessionsJson, syncTimeJson, settingsJson] = await Promise.all([
        AsyncStorage.getItem(SESSIONS_KEY),
        AsyncStorage.getItem(LAST_SYNC_KEY),
        AsyncStorage.getItem(SETTINGS_KEY),
      ]);
      if (sessionsJson) setSessions(JSON.parse(sessionsJson));
      if (syncTimeJson) setLastSyncTime(JSON.parse(syncTimeJson));
      if (settingsJson) {
        const s = JSON.parse(settingsJson);
        if (s.driverName) setDriverNameState(s.driverName);
      }
      await recalcPending();
    } catch (_) {}
  }

  async function recalcPending() {
    try {
      const raw = await AsyncStorage.getItem(COORDINATES_KEY);
      const coords: Coordinate[] = raw ? JSON.parse(raw) : [];
      const count = coords.filter((c) => !c.synced).length;
      setPendingSync(count);
    } catch (_) {}
  }

  const setDriverName = useCallback(async (name: string) => {
    setDriverNameState(name);
    try {
      const raw = await AsyncStorage.getItem(SETTINGS_KEY);
      const s = raw ? JSON.parse(raw) : {};
      s.driverName = name;
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
    } catch (_) {}
  }, []);

  const startTracking = useCallback(async () => {
    if (isTracking) return;
    let permission: Location.PermissionStatus;
    if (Platform.OS !== "web") {
      const { status } = await Location.requestForegroundPermissionsAsync();
      permission = status;
      if (status !== "granted") return;
    }

    const session: Session = {
      id: generateId(),
      startTime: Date.now(),
      endTime: null,
      coordinateCount: 0,
      synced: false,
      driverName: driverName,
    };

    const raw = await AsyncStorage.getItem(SESSIONS_KEY);
    const existing: Session[] = raw ? JSON.parse(raw) : [];
    const updated = [session, ...existing];
    await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(updated));
    setSessions(updated);
    setActiveSession(session);
    setIsTracking(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (Platform.OS !== "web") {
      locationSubscription.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 5000,
          distanceInterval: 10,
        },
        async (loc) => {
          const coord: Coordinate = {
            id: generateId(),
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
            accuracy: loc.coords.accuracy,
            timestamp: loc.timestamp,
            sessionId: activeSessionRef.current?.id ?? session.id,
            synced: false,
          };
          setCurrentLocation(coord);
          await storeCoordinate(coord, activeSessionRef.current ?? session);
        }
      );
    } else {
      const watchId = navigator.geolocation.watchPosition(
        async (pos) => {
          const coord: Coordinate = {
            id: generateId(),
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            timestamp: pos.timestamp,
            sessionId: activeSessionRef.current?.id ?? session.id,
            synced: false,
          };
          setCurrentLocation(coord);
          await storeCoordinate(coord, activeSessionRef.current ?? session);
        },
        undefined,
        { enableHighAccuracy: true }
      );
      (locationSubscription.current as any) = { remove: () => navigator.geolocation.clearWatch(watchId) };
    }
  }, [isTracking, driverName]);

  async function storeCoordinate(coord: Coordinate, session: Session) {
    try {
      const raw = await AsyncStorage.getItem(COORDINATES_KEY);
      const existing: Coordinate[] = raw ? JSON.parse(raw) : [];
      existing.push(coord);
      await AsyncStorage.setItem(COORDINATES_KEY, JSON.stringify(existing));

      const sessRaw = await AsyncStorage.getItem(SESSIONS_KEY);
      const sessList: Session[] = sessRaw ? JSON.parse(sessRaw) : [];
      const idx = sessList.findIndex((s) => s.id === session.id);
      if (idx >= 0) {
        sessList[idx].coordinateCount = (sessList[idx].coordinateCount || 0) + 1;
        await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(sessList));
        setSessions([...sessList]);
        const updated = sessList[idx];
        setActiveSession((prev) => prev ? { ...prev, coordinateCount: updated.coordinateCount } : prev);
      }
      await recalcPending();
    } catch (_) {}
  }

  const stopTracking = useCallback(async () => {
    if (!isTracking) return;
    locationSubscription.current?.remove();
    locationSubscription.current = null;

    const sessRaw = await AsyncStorage.getItem(SESSIONS_KEY);
    const sessList: Session[] = sessRaw ? JSON.parse(sessRaw) : [];
    const idx = sessList.findIndex((s) => s.id === activeSession?.id);
    if (idx >= 0) {
      sessList[idx].endTime = Date.now();
      await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(sessList));
      setSessions([...sessList]);
    }

    setIsTracking(false);
    setActiveSession(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, [isTracking, activeSession]);

  const syncNow = useCallback(async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    try {
      const raw = await AsyncStorage.getItem(COORDINATES_KEY);
      const all: Coordinate[] = raw ? JSON.parse(raw) : [];
      const pending = all.filter((c) => !c.synced);
      if (pending.length === 0) {
        setIsSyncing(false);
        return;
      }
      const response = await fetch(SERVER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coordinates: pending }),
      });
      if (response.ok) {
        const ids = new Set(pending.map((c) => c.id));
        const updated = all.map((c) => ids.has(c.id) ? { ...c, synced: true } : c);
        await AsyncStorage.setItem(COORDINATES_KEY, JSON.stringify(updated));
        const now = Date.now();
        await AsyncStorage.setItem(LAST_SYNC_KEY, JSON.stringify(now));
        setLastSyncTime(now);
        setPendingSync(0);

        const sessRaw = await AsyncStorage.getItem(SESSIONS_KEY);
        const sessList: Session[] = sessRaw ? JSON.parse(sessRaw) : [];
        const syncedSessionIds = new Set(pending.map((c) => c.sessionId));
        const updatedSessions = sessList.map((s) =>
          syncedSessionIds.has(s.id) && s.endTime ? { ...s, synced: true } : s
        );
        await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(updatedSessions));
        setSessions(updatedSessions);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (_) {
    } finally {
      setIsSyncing(false);
    }
  }, [isSyncing]);

  const clearHistory = useCallback(async () => {
    await AsyncStorage.multiRemove([SESSIONS_KEY, COORDINATES_KEY, LAST_SYNC_KEY]);
    setSessions([]);
    setPendingSync(0);
    setLastSyncTime(null);
  }, []);

  const getSessionCoordinates = useCallback(async (sessionId: string): Promise<Coordinate[]> => {
    const raw = await AsyncStorage.getItem(COORDINATES_KEY);
    const all: Coordinate[] = raw ? JSON.parse(raw) : [];
    return all.filter((c) => c.sessionId === sessionId);
  }, []);

  return (
    <TrackingContext.Provider
      value={{
        isTracking,
        activeSession,
        currentLocation,
        sessions,
        pendingSync,
        isSyncing,
        lastSyncTime,
        driverName,
        setDriverName,
        startTracking,
        stopTracking,
        syncNow,
        clearHistory,
        getSessionCoordinates,
      }}
    >
      {children}
    </TrackingContext.Provider>
  );
}

export function useTracking() {
  const ctx = useContext(TrackingContext);
  if (!ctx) throw new Error("useTracking must be used inside TrackingProvider");
  return ctx;
}
