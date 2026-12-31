import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { MODE_INFO } from "../levelModes";
import { JourneyLevelDef, StarRating } from "../types";
import { GOLD, GOLD_EDGE, GREEN, GREEN_EDGE, INK, LOCKED, LOCKED_EDGE, PLAY, PLAY_EDGE, PURPLE, PURPLE_EDGE } from "./kingdomStyle";

/** A ring that grows and fades, to show where to tap. */
export function PulseRing({ size, color = "#FFFFFF" }: { size: number; color?: string }) {
  const time = useSharedValue(0);
  const reducedMotion = useReducedMotion();
  React.useEffect(() => {
    if (reducedMotion) return;
    time.set(withRepeat(withTiming(1, { duration: 1500, easing: Easing.out(Easing.quad) }), -1, false));
    return () => cancelAnimation(time);
  }, [reducedMotion, time]);
  const style = useAnimatedStyle(() => ({ opacity: 0.85 * (1 - time.get()), transform: [{ scale: 1 + time.get() * 0.5 }] }));
  return <Animated.View pointerEvents="none" style={[styles.pulse, { width: size, height: size, borderRadius: size / 2, borderColor: color }, style]} />;
}

interface MapLevelNodeProps {
  level: JourneyLevelDef;
  isUnlocked: boolean;
  isCompleted: boolean;
  isCurrent: boolean;
  isActive: boolean;
  stars: StarRating;
  onPress: (level: JourneyLevelDef) => void;
  /** Centre of the button. */
  x: number;
  y: number;
}

/** A round button with a thick edge, which goes down when it is pressed. */
export const MapLevelNode = React.memo(function MapLevelNode({ level, isUnlocked, isCompleted, isCurrent, isActive, stars, onPress, x, y }: MapLevelNodeProps) {
  const mode = level.mode ?? "quiz";
  const isBoss = mode === "boss";
  const size = isBoss ? 84 : isCurrent ? 76 : 62;
  const [face, edge] = isCurrent && !isBoss ? [PLAY, PLAY_EDGE] : isBoss && isUnlocked ? [PURPLE, PURPLE_EDGE] : isCompleted ? [GREEN, GREEN_EDGE] : isUnlocked ? [GOLD, GOLD_EDGE] : [LOCKED, LOCKED_EDGE];
  const circle = { width: size, height: size, borderRadius: size / 2 };

  return (
    <View style={[styles.place, { left: x - size / 2, top: y - size / 2, width: size }]}>
      {isCurrent && isActive && <PulseRing size={size} />}
      <Pressable
        testID={`map-level-${level.id}`}
        accessibilityRole="button"
        accessibilityLabel={`Level ${level.id}, ${MODE_INFO[mode].name}${isUnlocked ? "" : ", locked"}`}
        disabled={!isUnlocked}
        onPress={() => onPress(level)}
        hitSlop={8}
        style={({ pressed }) => [circle, { backgroundColor: edge, transform: [{ translateY: pressed ? 4 : 0 }] }]}
      >
        <View style={[styles.face, circle, { backgroundColor: face }]}>
          <View style={[styles.shine, { width: size * 0.62, height: size * 0.26, borderRadius: size * 0.2, top: size * 0.07 }]} />
          {isBoss ? (
            <Text style={[styles.boss, !isUnlocked && styles.faded]}>{level.boss?.avatar ?? "👾"}</Text>
          ) : (
            <Text style={[styles.number, { fontSize: level.id > 999 ? 17 : isCurrent ? 27 : 21 }]}>{level.id}</Text>
          )}
        </View>
      </Pressable>
      {!isBoss && (
        <View style={[styles.mode, !isUnlocked && styles.modeLocked]} pointerEvents="none">
          {isUnlocked ? <Text style={styles.modeIcon}>{MODE_INFO[mode].icon}</Text> : <Ionicons name="lock-closed" size={11} color={INK} />}
        </View>
      )}
      {isCompleted && (
        <View style={styles.stars} pointerEvents="none">
          {[1, 2, 3].map((n) => (
            <Ionicons key={n} name="star" size={n === 2 ? 17 : 14} color={n <= stars ? "#FFC928" : "#B8C0D6"} />
          ))}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  place: { position: "absolute", alignItems: "center" },
  pulse: { position: "absolute", top: 0, borderWidth: 5 },
  face: { position: "absolute", top: -6, borderWidth: 4, borderColor: "#FFFFFF", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  shine: { position: "absolute", backgroundColor: "rgba(255, 255, 255, 0.28)" },
  number: { color: "#FFFFFF", fontWeight: "900" },
  boss: { fontSize: 38 },
  faded: { opacity: 0.6 },
  mode: { position: "absolute", right: -9, top: -12, width: 26, height: 26, borderRadius: 13, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  modeLocked: { backgroundColor: "#DDE3F2" },
  modeIcon: { fontSize: 14 },
  stars: { flexDirection: "row", alignItems: "center", marginTop: -3, backgroundColor: "rgba(28, 35, 64, 0.82)", borderRadius: 10, paddingHorizontal: 5, paddingVertical: 1 },
});
