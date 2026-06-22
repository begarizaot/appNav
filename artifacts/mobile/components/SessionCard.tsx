import { Feather } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useColors } from "@/hooks/useColors";
import { Session } from "@/contexts/TrackingContext";

interface SessionCardProps {
  session: Session;
  onPress?: () => void;
}

function formatDuration(startTime: number, endTime: number | null): string {
  const end = endTime ?? Date.now();
  const ms = end - startTime;
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Hoy";
  if (date.toDateString() === yesterday.toDateString()) return "Ayer";
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function SessionCard({ session, onPress }: SessionCardProps) {
  const colors = useColors();
  const isActive = !session.endTime;

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={[styles.card, { backgroundColor: colors.card, borderColor: isActive ? colors.primary + "40" : colors.border }]}
    >
      <View style={styles.header}>
        <View style={styles.leftHeader}>
          <View style={[styles.iconBox, { backgroundColor: isActive ? colors.primary + "20" : colors.muted }]}>
            <Feather name={isActive ? "navigation" : "map-pin"} size={16} color={isActive ? colors.primary : colors.mutedForeground} />
          </View>
          <View>
            <Text style={[styles.date, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
              {formatDate(session.startTime)}
            </Text>
            <Text style={[styles.time, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
              {formatTime(session.startTime)}
              {session.endTime ? ` – ${formatTime(session.endTime)}` : "  · Activa"}
            </Text>
          </View>
        </View>
        <View style={styles.rightHeader}>
          <View style={[styles.syncBadge, {
            backgroundColor: isActive ? colors.primary + "20" : session.synced ? colors.success + "20" : colors.warning + "20",
            borderColor: isActive ? colors.primary + "40" : session.synced ? colors.success + "40" : colors.warning + "40",
          }]}>
            <Feather
              name={isActive ? "radio" : session.synced ? "check-circle" : "clock"}
              size={11}
              color={isActive ? colors.primary : session.synced ? colors.success : colors.warning}
            />
            <Text style={[styles.syncLabel, {
              color: isActive ? colors.primary : session.synced ? colors.success : colors.warning,
              fontFamily: "Inter_500Medium",
            }]}>
              {isActive ? "En vivo" : session.synced ? "Sincronizado" : "Pendiente"}
            </Text>
          </View>
        </View>
      </View>

      <View style={[styles.statsRow, { borderTopColor: colors.border }]}>
        <View style={styles.stat}>
          <Feather name="crosshair" size={13} color={colors.mutedForeground} />
          <Text style={[styles.statValue, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
            {session.coordinateCount}
          </Text>
          <Text style={[styles.statLabel, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>pts</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
        <View style={styles.stat}>
          <Feather name="clock" size={13} color={colors.mutedForeground} />
          <Text style={[styles.statValue, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
            {formatDuration(session.startTime, session.endTime)}
          </Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
        <View style={styles.stat}>
          <Feather name="user" size={13} color={colors.mutedForeground} />
          <Text style={[styles.statValue, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]} numberOfLines={1}>
            {session.driverName}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 10,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 14,
  },
  leftHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  date: {
    fontSize: 14,
  },
  time: {
    fontSize: 12,
    marginTop: 1,
  },
  rightHeader: {
    alignItems: "flex-end",
  },
  syncBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  syncLabel: {
    fontSize: 11,
  },
  statsRow: {
    flexDirection: "row",
    borderTopWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 0,
  },
  stat: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    justifyContent: "center",
  },
  statValue: {
    fontSize: 13,
  },
  statLabel: {
    fontSize: 12,
  },
  statDivider: {
    width: 1,
    height: 18,
    marginHorizontal: 4,
  },
});
