import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { recordQuestEvent } from "@/src/game/questStore";
import { playSound, SoundKey } from "@/src/game/sounds";
import * as Haptics from "@/src/utils/haptics";

type Tier = { label: string; color: string; sparks: number; reach: number; sound: SoundKey; taps: number };

const TIERS: Tier[] = [
  { label: "Nice run!", color: "#FFD166", sparks: 8, reach: 90, sound: "combo1", taps: 1 },
  { label: "On fire!", color: "#FF9F1C", sparks: 12, reach: 130, sound: "combo2", taps: 2 },
  { label: "Unstoppable!", color: "#F472B6", sparks: 18, reach: 175, sound: "combo3", taps: 3 },
];
const DURATION_MS = 850;

/** Celebrates at 3, 5, 10, and then every 5 right answers in a row. */
export function comboTier(combo: number): Tier | null {
  if (combo === 3) return TIERS[0];
  if (combo === 5) return TIERS[1];
  if (combo >= 10 && combo % 5 === 0) return TIERS[2];
  return null;
}

/**
 * A short burst over the game when a combo grows. It never takes touches and never
 * changes scores, so it can sit on top of any mode.
 */
export function ComboCelebration({ combo }: { combo: number }) {
  const tier = comboTier(combo);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (combo > 0) void recordQuestEvent({ type: "combo", count: combo });
    if (!tier) return;
    // Just after the "correct" sound and tap, so that both are felt
    const timers = [setTimeout(() => playSound(tier.sound), 120)];
    for (let i = 0; i < tier.taps; i++) {
      timers.push(setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}), 140 + i * 110));
    }
    timers.push(setTimeout(() => setFinished(true), DURATION_MS));
    return () => {
      timers.forEach(clearTimeout);
      setFinished(false);
    };
  }, [combo, tier]);

  return tier && !finished ? <Burst key={combo} tier={tier} /> : null;
}

function Burst({ tier }: { tier: Tier }) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(1, { duration: DURATION_MS, easing: Easing.out(Easing.quad) });
  }, [progress]);

  const labelStyle = useAnimatedStyle(() => ({
    opacity: progress.value < 0.7 ? 1 : (1 - progress.value) / 0.3,
    transform: [{ scale: 0.7 + Math.min(1, progress.value * 4) * 0.3 }],
  }));

  return (
    <View testID="combo-celebration" pointerEvents="none" style={styles.layer}>
      <View style={styles.center}>
        {!reducedMotion &&
          Array.from({ length: tier.sparks }, (_, i) => (
            <Spark key={i} progress={progress} angle={(i / tier.sparks) * Math.PI * 2} tier={tier} big={i % 2 === 0} />
          ))}
        <Animated.View style={[styles.label, { borderColor: tier.color }, labelStyle]}>
          <Text style={[styles.labelText, { color: tier.color }]}>{tier.label}</Text>
        </Animated.View>
      </View>
    </View>
  );
}

function Spark({ progress, angle, tier, big }: { progress: SharedValue<number>; angle: number; tier: Tier; big: boolean }) {
  const reach = big ? tier.reach : tier.reach * 0.7;
  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [
      { translateX: Math.cos(angle) * reach * progress.value },
      { translateY: Math.sin(angle) * reach * progress.value },
      { scale: 1 - progress.value * 0.5 },
    ],
  }));
  return <Animated.View style={[styles.spark, big && styles.sparkBig, { backgroundColor: tier.color }, style]} />;
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, zIndex: 101 },
  center: { position: "absolute", top: "22%", left: 0, right: 0, height: 44, alignItems: "center", justifyContent: "center" },
  label: { backgroundColor: "rgba(0, 0, 0, 0.78)", borderWidth: 2, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 8 },
  labelText: { fontSize: 18, fontWeight: "900" },
  spark: { position: "absolute", width: 8, height: 8, borderRadius: 4 },
  sparkBig: { width: 13, height: 13, borderRadius: 7 },
});
