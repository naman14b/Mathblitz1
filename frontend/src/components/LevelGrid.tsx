import { Ionicons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import { memo, useCallback, useEffect, useMemo, useRef } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { formatSecondsToTime, getLevelThumbnail } from "@/src/game/levelAssets";

const COLUMNS = 4;

export type LevelGridItem = {
  level: number;
  unlocked: boolean;
  completed: boolean;
  canPlay: boolean;
  stars: number;
  /** Seconds, or 0 when there is no best time yet. */
  bestTime: number;
  unlockCost: number;
};

type LevelGridProps = {
  items: LevelGridItem[];
  onPressLevel: (item: LevelGridItem) => void;
  /** Where a card shows the best time. */
  timePlacement: "image" | "footer";
};

/** Four-column level picker that only draws the rows on and near the screen. */
export function LevelGrid({ items, onPressLevel, timePlacement }: LevelGridProps) {
  // A stable handler, so that a new onPressLevel doesn't redraw every card
  const handlerRef = useRef(onPressLevel);
  useEffect(() => {
    handlerRef.current = onPressLevel;
  }, [onPressLevel]);
  const handlePress = useCallback((item: LevelGridItem) => handlerRef.current(item), []);

  // Empty cells fill the last row, so its cards line up with the columns above
  const cells = useMemo<(LevelGridItem | null)[]>(() => {
    const missing = (COLUMNS - (items.length % COLUMNS)) % COLUMNS;
    return [...items, ...Array.from({ length: missing }, () => null)];
  }, [items]);

  return (
    <FlatList
      data={cells}
      numColumns={COLUMNS}
      keyExtractor={(_, index) => String(index + 1)}
      renderItem={({ item }) =>
        item ? (
          <LevelCard {...item} timePlacement={timePlacement} onPress={handlePress} />
        ) : (
          <View style={styles.emptyCell} />
        )
      }
      style={styles.list}
      columnWrapperStyle={styles.row}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      initialNumToRender={6}
      maxToRenderPerBatch={4}
      windowSize={3}
    />
  );
}

type LevelCardProps = LevelGridItem & {
  timePlacement: LevelGridProps["timePlacement"];
  onPress: (item: LevelGridItem) => void;
};

const LevelCard = memo(function LevelCard({ timePlacement, onPress, ...item }: LevelCardProps) {
  const { level, unlocked, completed, canPlay, stars, bestTime, unlockCost } = item;
  const time = bestTime > 0 ? `⏱ ${formatSecondsToTime(bestTime)}` : null;

  return (
    <Pressable
      disabled={!canPlay}
      onPress={() => onPress(item)}
      style={[
        styles.card,
        unlocked && !completed && styles.cardActive,
        completed && styles.cardCompleted,
        !unlocked && styles.cardLocked,
        !canPlay && styles.cardUnaffordable,
      ]}
    >
      <View style={styles.imageContainer}>
        <ExpoImage source={getLevelThumbnail(level)} style={styles.image} contentFit="cover" />
        <View style={styles.levelBadge}>
          <Text style={styles.levelBadgeText}>{level}</Text>
        </View>
        {time && timePlacement === "image" ? (
          <View style={styles.imageTime}>
            <Text style={styles.timeText}>{time}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.footer}>
        <View style={styles.stars}>
          {[0, 1, 2].map((index) => (
            <Ionicons
              key={index}
              name="star"
              size={10}
              color={index < stars ? "#FBBF24" : "rgba(255,255,255,0.18)"}
            />
          ))}
        </View>

        {time && timePlacement === "footer" ? (
          <View style={styles.footerTime}>
            <Text style={styles.timeText}>{time}</Text>
          </View>
        ) : null}

        {unlocked ? (
          <View style={[styles.playPill, completed && styles.playPillCompleted]}>
            <Ionicons name="play" size={9} color={completed ? "#94A3B8" : "#0F172A"} />
            <Text style={[styles.playText, completed && styles.playTextCompleted]}>Play</Text>
          </View>
        ) : (
          <View style={styles.lockedRow}>
            <Ionicons name="lock-closed" size={10} color="#94A3B8" />
            <View style={styles.cost}>
              <Ionicons name="diamond" size={9} color="#FBBF24" />
              <Text style={styles.costText}>{unlockCost}</Text>
            </View>
          </View>
        )}
      </View>
    </Pressable>
  );
});

const CELL_WIDTH = "23%";

const styles = StyleSheet.create({
  list: { flex: 1 },
  content: { paddingHorizontal: 12, paddingBottom: 95 },
  row: { justifyContent: "space-between", marginBottom: 16 },
  emptyCell: { width: CELL_WIDTH },
  card: {
    width: CELL_WIDTH,
    borderRadius: 14,
    backgroundColor: "rgba(15, 23, 42, 0.9)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.1)",
    overflow: "hidden",
  },
  cardActive: {
    borderColor: "#FBBF24",
    borderWidth: 2,
    shadowColor: "#F59E0B",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 6,
  },
  cardCompleted: { borderColor: "rgba(52, 211, 153, 0.4)" },
  cardLocked: {
    borderColor: "rgba(255, 255, 255, 0.06)",
    backgroundColor: "rgba(10, 15, 29, 0.85)",
  },
  cardUnaffordable: { opacity: 0.45 },
  imageContainer: { width: "100%", aspectRatio: 1.15, backgroundColor: "#0B1120" },
  image: { width: "100%", height: "100%" },
  levelBadge: {
    position: "absolute",
    top: 4,
    left: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "rgba(15, 23, 42, 0.85)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  levelBadgeText: { color: "#FFFFFF", fontSize: 10, fontWeight: "900" },
  imageTime: {
    position: "absolute",
    bottom: 3,
    right: 3,
    backgroundColor: "rgba(15, 23, 42, 0.92)",
    borderColor: "rgba(56, 189, 248, 0.6)",
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 3.5,
    paddingVertical: 1,
  },
  timeText: { color: "#38BDF8", fontSize: 8.5, fontWeight: "900", textAlign: "center" },
  footer: {
    paddingVertical: 5,
    paddingHorizontal: 2,
    alignItems: "center",
    gap: 3,
    backgroundColor: "rgba(11, 17, 32, 0.95)",
  },
  stars: { flexDirection: "row", gap: 2 },
  footerTime: {
    backgroundColor: "rgba(56, 189, 248, 0.16)",
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderWidth: 0.5,
    borderColor: "rgba(56, 189, 248, 0.4)",
    marginTop: 1,
  },
  playPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    backgroundColor: "#FBBF24",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
    marginTop: 1,
  },
  playPillCompleted: {
    backgroundColor: "rgba(30, 41, 59, 0.9)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
  },
  playText: { color: "#0F172A", fontSize: 9.5, fontWeight: "900" },
  playTextCompleted: { color: "#94A3B8", fontWeight: "800" },
  lockedRow: { flexDirection: "row", alignItems: "center", gap: 3, marginTop: 1 },
  cost: { flexDirection: "row", alignItems: "center", gap: 2 },
  costText: { color: "#FBBF24", fontSize: 9.5, fontWeight: "900" },
});
