/**
 * FunGanit Kingdom - Lightweight Ornate Compass Medallion Level Node
 * Uses pure native Views instead of 100 separate SVG trees for smooth 60 FPS scrolling.
 */

import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  cancelAnimation,
  Easing,
} from "react-native-reanimated";
import { JourneyLevelDef, StarRating } from "../types";

interface MapLevelNodeProps {
  level: JourneyLevelDef;
  isUnlocked: boolean;
  isCompleted: boolean;
  isCurrent: boolean;
  isActive?: boolean;
  stars: StarRating;
  bestTime?: number;
  onPress: (level: JourneyLevelDef) => void;
  x: number; // 0 to 1
  y: number; // Absolute Y
}

const COMPASS_ANGLES = ["0deg", "45deg", "90deg", "135deg"] as const;

function ActiveBeaconRing({ size, isActive }: { size: number; isActive: boolean }) {
  const pulseScale = useSharedValue(1);

  React.useEffect(() => {
    if (!isActive) {
      cancelAnimation(pulseScale);
      pulseScale.value = 1;
      return;
    }
    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.12, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        withTiming(1.0, { duration: 900, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    return () => {
      cancelAnimation(pulseScale);
    };
  }, [isActive, pulseScale]);

  const animatedPulse = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.beaconRing,
        {
          width: size + 16,
          height: size + 16,
          borderRadius: (size + 16) / 2,
          borderColor: "#FBBF24",
        },
        animatedPulse,
      ]}
    />
  );
}

export const MapLevelNode = React.memo(function MapLevelNode({
  level,
  isUnlocked,
  isCompleted,
  isCurrent,
  isActive = true,
  stars,
  onPress,
  x,
  y,
}: MapLevelNodeProps) {
  const isBoss = level.levelType === "boss";
  const isSpeedGate = level.levelType === "speed_gate";

  const size = isBoss ? 80 : 70;
  const innerSize = size - 14;
  const ringBorderColor = isCurrent ? "#FDE68A" : isCompleted ? "#F59E0B" : "#B45309";
  const dialBgColor = isCurrent ? "#2D2418" : isCompleted ? "#142033" : "#0F172A";
  const accentColor = isCurrent ? "#FBBF24" : isCompleted ? "#F59E0B" : "#92400E";

  return (
    <View
      style={[
        styles.container,
        {
          left: `${x * 100}%`,
          top: y,
          transform: [{ translateX: -size / 2 }],
        },
      ]}
    >
      {/* Active pulsating glowing beacon ring (only mounted on current level) */}
      {isCurrent && <ActiveBeaconRing size={size} isActive={isActive} />}

      {/* Main Ornate Compass Medallion (pure native Views — zero SVG overhead) */}
      <Pressable
        onPress={() => onPress(level)}
        disabled={!isUnlocked}
        style={({ pressed }) => [
          styles.nodePressable,
          { width: size, height: size },
          pressed && styles.nodePressed,
        ]}
      >
        {/* 8 Compass Pointer Spikes via 4 rotated axis bars */}
        <View style={styles.spikesLayer} pointerEvents="none">
          {COMPASS_ANGLES.map((angle, idx) => (
            <View
              key={angle}
              style={[
                styles.spikeBar,
                {
                  width: size,
                  height: idx % 2 === 0 ? 7 : 5,
                  backgroundColor: ringBorderColor,
                  opacity: idx % 2 === 0 ? 1 : 0.78,
                  transform: [{ rotate: angle }],
                },
              ]}
            />
          ))}
        </View>

        {/* Outer Bronze/Gold Metallic Ring */}
        <View
          style={[
            styles.outerRing,
            {
              width: size - 10,
              height: size - 10,
              borderRadius: (size - 10) / 2,
              borderColor: ringBorderColor,
              backgroundColor: "#451A03",
            },
          ]}
        >
          {/* Inner Dark Engraved Dial */}
          <View
            style={[
              styles.innerDial,
              {
                width: innerSize - 4,
                height: innerSize - 4,
                borderRadius: (innerSize - 4) / 2,
                backgroundColor: dialBgColor,
                borderColor: accentColor,
              },
            ]}
          >
            {/* Subtle Inner Engraved Ring */}
            <View
              pointerEvents="none"
              style={[
                styles.engravedRing,
                {
                  width: innerSize - 16,
                  height: innerSize - 16,
                  borderRadius: (innerSize - 16) / 2,
                  borderColor: isCurrent
                    ? "rgba(251, 191, 36, 0.45)"
                    : "rgba(255, 255, 255, 0.14)",
                },
              ]}
            />

            {/* Center Node Icon & Level Number */}
            {isBoss ? (
              <View style={styles.contentCol}>
                <Text style={styles.bossCrownIcon}>👑</Text>
                <Text style={styles.bossLevelNumText}>{level.id}</Text>
              </View>
            ) : isSpeedGate ? (
              <View style={styles.contentCol}>
                <Ionicons name="flash" size={16} color="#FBBF24" />
                <Text style={styles.nodeNumText}>{level.id}</Text>
              </View>
            ) : !isUnlocked ? (
              <View style={styles.contentCol}>
                <Ionicons name="lock-closed" size={16} color="#FDE68A" />
                <Text style={styles.lockedNodeNumText}>{level.id}</Text>
              </View>
            ) : (
              <View style={styles.contentCol}>
                {isCompleted ? (
                  <Ionicons
                    name="checkmark-circle"
                    size={13}
                    color="#10B981"
                    style={styles.checkIcon}
                  />
                ) : null}
                <Text style={[styles.nodeNumText, isCurrent && styles.activeNodeNumText]}>
                  {level.id}
                </Text>
              </View>
            )}
          </View>
        </View>
      </Pressable>

      {/* Level Title Pill */}
      <View style={[styles.titleBadge, !isUnlocked && styles.titleBadgeLocked]}>
        <Text
          numberOfLines={1}
          style={[styles.titleText, !isUnlocked && styles.titleTextLocked]}
        >
          {level.title}
        </Text>
      </View>

      {/* 3 Stars Placed Below the Circle and Title */}
      {isCompleted && (
        <View style={styles.starsRow}>
          {[1, 2, 3].map((starIndex) => (
            <Ionicons
              key={starIndex}
              name={starIndex <= stars ? "star" : "star-outline"}
              size={11}
              color={starIndex <= stars ? "#FBBF24" : "rgba(255,255,255,0.25)"}
              style={styles.starIcon}
            />
          ))}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5,
  },
  beaconRing: {
    position: "absolute",
    top: -8,
    borderWidth: 2.5,
    borderStyle: "dashed",
    opacity: 0.9,
    zIndex: 1,
  },
  nodePressable: {
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  nodePressed: {
    transform: [{ scale: 0.95 }],
  },
  spikesLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  spikeBar: {
    position: "absolute",
    borderRadius: 2,
  },
  outerRing: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3.5,
  },
  innerDial: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
  },
  engravedRing: {
    position: "absolute",
    borderWidth: 1,
    borderStyle: "dashed",
  },
  contentCol: {
    alignItems: "center",
    justifyContent: "center",
  },
  checkIcon: {
    marginBottom: -2,
  },
  bossCrownIcon: {
    fontSize: 16,
    marginBottom: -2,
  },
  bossLevelNumText: {
    color: "#FDE68A",
    fontSize: 13,
    fontWeight: "900",
  },
  nodeNumText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
  },
  activeNodeNumText: {
    color: "#FDE68A",
    fontSize: 15,
  },
  lockedNodeNumText: {
    color: "#FDE68A",
    fontSize: 12,
    fontWeight: "800",
    marginTop: 1,
  },
  titleBadge: {
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: "rgba(15, 23, 42, 0.92)",
    maxWidth: 104,
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.4)",
    zIndex: 6,
  },
  titleBadgeLocked: {
    backgroundColor: "rgba(15, 23, 42, 0.82)",
    borderColor: "rgba(255, 255, 255, 0.12)",
  },
  titleText: {
    color: "#F8FAFC",
    fontSize: 10,
    fontWeight: "800",
    textAlign: "center",
  },
  titleTextLocked: {
    color: "#94A3B8",
  },
  starsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 3,
    backgroundColor: "rgba(15, 23, 42, 0.90)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 0.8,
    borderColor: "rgba(245, 158, 11, 0.3)",
    zIndex: 6,
  },
  starIcon: {
    marginHorizontal: 1,
  },
});
