import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBadge } from "@/components/StatusBadge";
import { useNetwork } from "@/contexts/NetworkContext";
import { useTracking } from "@/contexts/TrackingContext";
import { useColors } from "@/hooks/useColors";

function SettingRow({
  icon,
  label,
  value,
  color,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  value: string;
  color?: string;
}) {
  const colors = useColors();
  return (
    <View style={[styles.settingRow, { borderBottomColor: colors.border }]}>
      <View style={styles.settingLeft}>
        <Feather name={icon} size={15} color={color ?? colors.mutedForeground} />
        <Text style={[styles.settingLabel, { color: colors.foreground, fontFamily: "Inter_500Medium" }]}>
          {label}
        </Text>
      </View>
      <Text style={[styles.settingValue, { color: color ?? colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
        {value}
      </Text>
    </View>
  );
}

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { isConnected } = useNetwork();
  const { driverName, setDriverName, syncNow, pendingSync, isSyncing, lastSyncTime } = useTracking();
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(driverName);
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const saveName = () => {
    const trimmed = nameInput.trim();
    if (trimmed) {
      setDriverName(trimmed);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      setNameInput(driverName);
    }
    setEditingName(false);
  };

  const formatLastSync = (ts: number | null) => {
    if (!ts) return "Never synced";
    const date = new Date(ts);
    return date.toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border, backgroundColor: colors.background }]}>
          <View>
            <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>
              Settings
            </Text>
            <Text style={[styles.subtitle, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
              Driver profile &amp; preferences
            </Text>
          </View>
          <StatusBadge />
        </View>

        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Driver Profile */}
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
            DRIVER PROFILE
          </Text>
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.profileHeader, { borderBottomColor: colors.border }]}>
              <View style={[styles.avatar, { backgroundColor: colors.primary + "20" }]}>
                <Feather name="user" size={22} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                {editingName ? (
                  <TextInput
                    value={nameInput}
                    onChangeText={setNameInput}
                    onBlur={saveName}
                    onSubmitEditing={saveName}
                    autoFocus
                    style={[styles.nameInput, { color: colors.foreground, borderColor: colors.primary, fontFamily: "Inter_600SemiBold" }]}
                    placeholderTextColor={colors.mutedForeground}
                    returnKeyType="done"
                  />
                ) : (
                  <Pressable onPress={() => { setEditingName(true); setNameInput(driverName); }}>
                    <Text style={[styles.driverName, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
                      {driverName}
                    </Text>
                    <Text style={[styles.editHint, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
                      Tap to edit name
                    </Text>
                  </Pressable>
                )}
              </View>
              {editingName ? (
                <Pressable onPress={saveName} style={[styles.saveBtn, { backgroundColor: colors.primary }]}>
                  <Feather name="check" size={15} color={colors.primaryForeground} />
                </Pressable>
              ) : (
                <Pressable onPress={() => { setEditingName(true); setNameInput(driverName); }}
                  style={[styles.editBtn, { backgroundColor: colors.muted }]}>
                  <Feather name="edit-2" size={14} color={colors.mutedForeground} />
                </Pressable>
              )}
            </View>
          </View>

          {/* Sync Settings */}
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
            SYNC
          </Text>
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <SettingRow
              icon="wifi"
              label="Connection"
              value={isConnected ? "Online" : "Offline"}
              color={isConnected ? colors.primary : colors.destructive}
            />
            <SettingRow
              icon="clock"
              label="Last Sync"
              value={formatLastSync(lastSyncTime)}
            />
            <SettingRow
              icon="upload-cloud"
              label="Pending Points"
              value={pendingSync.toString()}
              color={pendingSync > 0 ? colors.warning : undefined}
            />

            <Pressable
              onPress={syncNow}
              disabled={isSyncing || pendingSync === 0 || !isConnected}
              style={({ pressed }) => [
                styles.syncNowBtn,
                {
                  backgroundColor: (isSyncing || pendingSync === 0 || !isConnected)
                    ? colors.muted
                    : colors.primary,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Feather
                name="refresh-cw"
                size={15}
                color={(pendingSync === 0 || !isConnected) ? colors.mutedForeground : colors.primaryForeground}
              />
              <Text style={[
                styles.syncNowText,
                {
                  color: (pendingSync === 0 || !isConnected) ? colors.mutedForeground : colors.primaryForeground,
                  fontFamily: "Inter_600SemiBold",
                },
              ]}>
                {isSyncing ? "Syncing…" : pendingSync === 0 ? "Already synced" : `Sync ${pendingSync} points now`}
              </Text>
            </Pressable>
          </View>

          {/* App Info */}
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
            ABOUT
          </Text>
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <SettingRow icon="radio" label="App" value="TrackOps" />
            <SettingRow icon="tag" label="Version" value="1.0.0" />
            <SettingRow icon="database" label="Storage" value="Local (AsyncStorage)" />
            <SettingRow icon="shield" label="GPS" value="Foreground only" />
          </View>

          {/* Offline mode notice */}
          {!isConnected && (
            <View style={[styles.offlineNotice, { backgroundColor: colors.warning + "15", borderColor: colors.warning + "40" }]}>
              <Feather name="wifi-off" size={14} color={colors.warning} />
              <Text style={[styles.offlineText, { color: colors.warning, fontFamily: "Inter_400Regular" }]}>
                All coordinates are stored locally and will sync automatically when you reconnect.
              </Text>
            </View>
          )}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  title: { fontSize: 22 },
  subtitle: { fontSize: 12, marginTop: 2 },
  content: { paddingHorizontal: 16, paddingTop: 20, gap: 0 },
  sectionTitle: {
    fontSize: 11,
    letterSpacing: 1.2,
    marginBottom: 8,
    marginTop: 20,
    paddingHorizontal: 4,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 4,
  },
  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 14,
    borderBottomWidth: 0,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  driverName: { fontSize: 17 },
  editHint: { fontSize: 12, marginTop: 2 },
  nameInput: {
    fontSize: 17,
    borderBottomWidth: 1,
    paddingBottom: 2,
    paddingHorizontal: 0,
  },
  editBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  settingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  settingLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  settingLabel: { fontSize: 14 },
  settingValue: { fontSize: 14 },
  syncNowBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    margin: 12,
    padding: 13,
    borderRadius: 10,
  },
  syncNowText: { fontSize: 14 },
  offlineNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 12,
  },
  offlineText: { fontSize: 13, flex: 1, lineHeight: 18 },
});
