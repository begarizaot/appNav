import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBadge } from "@/components/StatusBadge";
import { useNetwork } from "@/contexts/NetworkContext";
import { useTracking } from "@/contexts/TrackingContext";
import { useColors } from "@/hooks/useColors";

function ElapsedTimer({ startTime }: { startTime: number }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [startTime]);
  const h = Math.floor(elapsed / 3600);
  const m = Math.floor((elapsed % 3600) / 60);
  const s = elapsed % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return (
    <Text style={{ fontFamily: "Inter_700Bold", fontSize: 48, letterSpacing: -2 }}>
      {h > 0 ? `${h}:` : ""}{pad(m)}:{pad(s)}
    </Text>
  );
}

export default function TrackingScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { isConnected } = useNetwork();
  const {
    isTracking,
    activeSession,
    currentLocation,
    pendingSync,
    isSyncing,
    lastSyncTime,
    syncNow,
    startTracking,
    stopTracking,
  } = useTracking();

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isTracking) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, { toValue: 1, duration: 1600, useNativeDriver: true }),
          Animated.timing(glowAnim, { toValue: 0, duration: 1600, useNativeDriver: true }),
        ])
      ).start();
    } else {
      glowAnim.stopAnimation();
      glowAnim.setValue(0);
    }
  }, [isTracking, glowAnim]);

  const handleTrackingToggle = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (isTracking) {
      await stopTracking();
    } else {
      await startTracking();
    }
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const glowOpacity = glowAnim.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0.7] });

  const formatLastSync = (ts: number | null) => {
    if (!ts) return "Never";
    const diff = Math.floor((Date.now() - ts) / 1000);
    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.content, { paddingTop: topPad + 12 }]}
        scrollEnabled={!isTracking}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.topRow}>
          <View>
            <Text style={[styles.appTitle, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>
              TrackOps
            </Text>
            <Text style={[styles.appSubtitle, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
              Driver Command Center
            </Text>
          </View>
          <StatusBadge />
        </View>

        {/* Main Tracking Card */}
        <View style={[styles.trackCard, { backgroundColor: colors.card, borderColor: isTracking ? colors.primary + "40" : colors.border }]}>
          {isTracking && (
            <Animated.View
              style={[
                styles.glowRing,
                { borderColor: colors.primary, opacity: glowOpacity },
              ]}
              pointerEvents="none"
            />
          )}

          {/* Status indicator */}
          <View style={styles.statusRow}>
            <View style={[styles.liveDot, { backgroundColor: isTracking ? colors.primary : colors.muted }]}>
              {isTracking && (
                <Animated.View
                  style={[styles.livePulse, { backgroundColor: colors.primary, opacity: glowOpacity }]}
                />
              )}
            </View>
            <Text style={[styles.statusText, { color: isTracking ? colors.primary : colors.mutedForeground, fontFamily: "Inter_600SemiBold" }]}>
              {isTracking ? "TRACKING ACTIVE" : "STANDBY"}
            </Text>
          </View>

          {/* Timer */}
          <View style={styles.timerSection}>
            {isTracking && activeSession ? (
              <>
                <Animated.Text
                  style={[
                    styles.timerLabel,
                    { color: colors.mutedForeground, fontFamily: "Inter_500Medium" },
                  ]}
                >
                  Session Duration
                </Animated.Text>
                <ElapsedTimer startTime={activeSession.startTime} />
                <Text style={[styles.coordCount, { color: colors.primary, fontFamily: "Inter_600SemiBold" }]}>
                  {activeSession.coordinateCount} coordinates recorded
                </Text>
              </>
            ) : (
              <>
                <Text style={[styles.idleTitle, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
                  Ready to track
                </Text>
                <Text style={[styles.idleHint, { color: colors.mutedForeground + "80", fontFamily: "Inter_400Regular" }]}>
                  Start a session to begin recording your route
                </Text>
              </>
            )}
          </View>

          {/* Big Action Button */}
          <Pressable
            onPress={handleTrackingToggle}
            style={({ pressed }) => [
              styles.actionBtn,
              {
                backgroundColor: isTracking ? colors.destructive : colors.primary,
                opacity: pressed ? 0.85 : 1,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              },
            ]}
          >
            <Feather
              name={isTracking ? "square" : "navigation"}
              size={22}
              color={isTracking ? colors.destructiveForeground : colors.primaryForeground}
            />
            <Text style={[
              styles.actionBtnText,
              { color: isTracking ? colors.destructiveForeground : colors.primaryForeground, fontFamily: "Inter_700Bold" },
            ]}>
              {isTracking ? "Stop Session" : "Start Session"}
            </Text>
          </Pressable>
        </View>

        {/* Current Location */}
        {currentLocation && (
          <View style={[styles.coordCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.coordHeader}>
              <Feather name="crosshair" size={14} color={colors.primary} />
              <Text style={[styles.coordTitle, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
                Last Position
              </Text>
            </View>
            <View style={styles.coordRow}>
              <View style={styles.coordItem}>
                <Text style={[styles.coordLabel, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>LAT</Text>
                <Text style={[styles.coordVal, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
                  {currentLocation.latitude.toFixed(6)}
                </Text>
              </View>
              <View style={[styles.coordDivider, { backgroundColor: colors.border }]} />
              <View style={styles.coordItem}>
                <Text style={[styles.coordLabel, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>LNG</Text>
                <Text style={[styles.coordVal, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
                  {currentLocation.longitude.toFixed(6)}
                </Text>
              </View>
              {currentLocation.accuracy != null && (
                <>
                  <View style={[styles.coordDivider, { backgroundColor: colors.border }]} />
                  <View style={styles.coordItem}>
                    <Text style={[styles.coordLabel, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>ACC</Text>
                    <Text style={[styles.coordVal, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
                      ±{currentLocation.accuracy.toFixed(0)}m
                    </Text>
                  </View>
                </>
              )}
            </View>
          </View>
        )}

        {/* Sync Panel */}
        <View style={[styles.syncCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.syncRow}>
            <View style={styles.syncLeft}>
              <View style={[styles.syncIcon, { backgroundColor: pendingSync > 0 ? colors.warning + "20" : colors.muted }]}>
                <Feather name="upload-cloud" size={16} color={pendingSync > 0 ? colors.warning : colors.mutedForeground} />
              </View>
              <View>
                <Text style={[styles.syncTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
                  {pendingSync > 0 ? `${pendingSync} pending` : "All synced"}
                </Text>
                <Text style={[styles.syncSub, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
                  Last sync: {formatLastSync(lastSyncTime)}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={syncNow}
              disabled={isSyncing || pendingSync === 0 || !isConnected}
              style={({ pressed }) => [
                styles.syncBtn,
                {
                  backgroundColor: (isSyncing || pendingSync === 0 || !isConnected) ? colors.muted : colors.primary,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              {isSyncing ? (
                <ActivityIndicator size="small" color={colors.primaryForeground} />
              ) : (
                <Feather
                  name="refresh-cw"
                  size={15}
                  color={(pendingSync === 0 || !isConnected) ? colors.mutedForeground : colors.primaryForeground}
                />
              )}
            </Pressable>
          </View>
        </View>

        {/* Network Warning */}
        {!isConnected && pendingSync > 0 && (
          <View style={[styles.warnBanner, { backgroundColor: colors.warning + "15", borderColor: colors.warning + "40" }]}>
            <Feather name="wifi-off" size={14} color={colors.warning} />
            <Text style={[styles.warnText, { color: colors.warning, fontFamily: "Inter_500Medium" }]}>
              Offline — {pendingSync} coordinates queued locally
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 32 },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 20,
  },
  appTitle: { fontSize: 22 },
  appSubtitle: { fontSize: 12, marginTop: 2 },
  trackCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    marginBottom: 14,
    overflow: "hidden",
    position: "relative",
  },
  glowRing: {
    position: "absolute",
    inset: -2,
    borderRadius: 18,
    borderWidth: 2,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 20,
  },
  liveDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  livePulse: {
    position: "absolute",
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  statusText: { fontSize: 11, letterSpacing: 1.2 },
  timerSection: {
    alignItems: "center",
    paddingVertical: 20,
    gap: 6,
  },
  timerLabel: { fontSize: 12, letterSpacing: 0.5 },
  coordCount: { fontSize: 13, marginTop: 4 },
  idleTitle: { fontSize: 16, marginBottom: 4 },
  idleHint: { fontSize: 13, textAlign: "center" },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 16,
    borderRadius: 12,
    marginTop: 4,
  },
  actionBtnText: { fontSize: 16 },
  coordCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 14,
  },
  coordHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 12,
  },
  coordTitle: { fontSize: 12, letterSpacing: 0.5 },
  coordRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 0,
  },
  coordItem: { flex: 1, alignItems: "center" },
  coordLabel: { fontSize: 10, letterSpacing: 1, marginBottom: 2 },
  coordVal: { fontSize: 13 },
  coordDivider: { width: 1, height: 30, marginHorizontal: 4 },
  syncCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 14,
  },
  syncRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  syncLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  syncIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  syncTitle: { fontSize: 14 },
  syncSub: { fontSize: 12, marginTop: 1 },
  syncBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  warnBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 14,
  },
  warnText: { fontSize: 13, flex: 1 },
});
