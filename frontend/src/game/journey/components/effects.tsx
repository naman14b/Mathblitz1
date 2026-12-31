import { useEffect } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { Easing, SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";

const CLOUD = require("@/assets/kingdom/cloud.webp");
const SPARK_COLORS = ["#FFD84D", "#FFFFFF", "#FFB020", "#FFF3B0"];

/** Sparks that fly out from one point, slow down and fall. */
export function Sparks({ x, y, count = 14, reach = 74, delay = 0 }: { x: number; y: number; count?: number; reach?: number; delay?: number }) {
  const time = useSharedValue(0);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    time.set(withDelay(delay, withTiming(1, { duration: 650, easing: Easing.linear })));
  }, [delay, time]);
  if (reducedMotion) return null;
  return (
    <View pointerEvents="none" style={[styles.point, { left: x, top: y }]}>
      {Array.from({ length: count }, (_, i) => (
        <Spark key={i} time={time} index={i} count={count} reach={reach} />
      ))}
    </View>
  );
}

function Spark({ time, index, count, reach }: { time: SharedValue<number>; index: number; count: number; reach: number }) {
  const angle = (index / count) * Math.PI * 2 + (index % 3) * 0.2;
  const far = reach * (0.55 + ((index * 7) % 5) * 0.11);
  const size = 5 + (index % 3) * 3;
  const style = useAnimatedStyle(() => {
    const t = time.get();
    const out = 1 - Math.pow(1 - t, 3);
    return {
      opacity: t === 0 ? 0 : 1 - t * t,
      transform: [{ translateX: Math.cos(angle) * far * out }, { translateY: Math.sin(angle) * far * out + 46 * t * t }, { scale: 1 - t * 0.6 }],
    };
  });
  return <Animated.View style={[styles.spark, { width: size, height: size, borderRadius: size / 2, backgroundColor: SPARK_COLORS[index % 4] }, style]} />;
}

const CONFETTI_COLORS = ["#FF5C8A", "#4DB8FF", "#FFC93C", "#6FD08C", "#A78BFA", "#FF8A4C"];
const CONFETTI_COUNT = 34;

/** Paper confetti: thrown up from the middle, then it turns over as it falls. */
export function Confetti() {
  const time = useSharedValue(0);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    time.set(withDelay(250, withTiming(1, { duration: 3600, easing: Easing.linear })));
  }, [time]);
  if (reducedMotion) return null;
  return (
    <View pointerEvents="none" style={styles.confetti}>
      {Array.from({ length: CONFETTI_COUNT }, (_, i) => (
        <Paper key={i} time={time} index={i} />
      ))}
    </View>
  );
}

function Paper({ time, index }: { time: SharedValue<number>; index: number }) {
  const { width, height } = useWindowDimensions();
  const side = index % 2 === 0 ? -1 : 1;
  const spread = ((index * 37) % 100) / 100;
  const lift = height * (0.28 + ((index * 53) % 100) / 340);
  const turn = 700 + ((index * 91) % 900);
  const style = useAnimatedStyle(() => {
    const t = time.get();
    const out = 1 - Math.pow(1 - Math.min(1, t * 2.2), 3);
    return {
      opacity: t === 0 || t === 1 ? 0 : Math.min(1, (1 - t) * 5),
      transform: [
        { translateX: width / 2 + side * spread * width * 0.56 * out + Math.sin(t * 14 + index) * 10 },
        { translateY: height * 0.42 - lift * out + height * 0.95 * t * t },
        { perspective: 300 },
        { rotateX: `${t * turn}deg` },
        { rotateZ: `${index * 40 + t * 240}deg` },
      ],
    };
  });
  return <Animated.View style={[styles.paper, { backgroundColor: CONFETTI_COLORS[index % CONFETTI_COLORS.length] }, index % 3 === 0 && styles.paperRound, style]} />;
}

const CURTAIN = [
  { side: -1, top: -0.04, size: 1.15 },
  { side: 1, top: 0.06, size: 1.2 },
  { side: -1, top: 0.24, size: 1.3 },
  { side: 1, top: 0.36, size: 1.2 },
  { side: -1, top: 0.52, size: 1.25 },
  { side: 1, top: 0.66, size: 1.35 },
  { side: -1, top: 0.8, size: 1.2 },
];

/** Clouds that cover the screen and slide apart when a new realm opens. */
export function CloudCurtain({ onOpened }: { onOpened: () => void }) {
  const { width, height } = useWindowDimensions();
  const time = useSharedValue(0);
  useEffect(() => {
    time.set(withDelay(700, withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.cubic) })));
    const done = setTimeout(onOpened, 2500);
    return () => clearTimeout(done);
  }, [onOpened, time]);
  const veil = useAnimatedStyle(() => ({ opacity: 0.85 * (1 - time.get()) }));
  return (
    <View testID="realm-opening" pointerEvents="none" style={styles.confetti}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.veil, veil]} />
      {CURTAIN.map((cloud, i) => (
        <CurtainCloud key={i} time={time} side={cloud.side} top={cloud.top * height} size={cloud.size * Math.max(width, height * 0.55)} width={width} />
      ))}
    </View>
  );
}

function CurtainCloud({ time, side, top, size, width }: { time: SharedValue<number>; side: number; top: number; size: number; width: number }) {
  const start = side < 0 ? -size * 0.28 : width - size * 0.72;
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: start + side * time.get() * (width * 0.75 + size * 0.5) }, { scale: 1 + time.get() * 0.15 }] }));
  return <Animated.Image source={CLOUD} style={[styles.cloud, { top, width: size, height: size * 0.5625 }, style]} />;
}

const styles = StyleSheet.create({
  point: { position: "absolute", width: 0, height: 0, zIndex: 50 },
  spark: { position: "absolute", left: -4, top: -4 },
  confetti: { ...StyleSheet.absoluteFill, overflow: "hidden", zIndex: 60 },
  paper: { position: "absolute", left: 0, top: 0, width: 9, height: 14, borderRadius: 2 },
  paperRound: { width: 11, height: 11, borderRadius: 6 },
  veil: { backgroundColor: "#EAF2FF" },
  cloud: { position: "absolute", left: 0 },
});
