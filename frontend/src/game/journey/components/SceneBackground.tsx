import { memo, useEffect } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { Image as ExpoImage } from "expo-image";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { AmbientKind, sceneFor } from "./scenes";

const CLOUD = require("@/assets/kingdom/cloud.webp");

/** The realm's painting. When the realm changes, one painting fades into the next. */
export const SceneBackground = memo(function SceneBackground({ worldNumber, moving, dim = 0 }: { worldNumber: number; moving: boolean; dim?: number }) {
  const { image, ambient, tint } = sceneFor(worldNumber);
  const reducedMotion = useReducedMotion();
  return (
    <View pointerEvents="none" style={styles.fill}>
      <ExpoImage source={image} style={styles.fill} contentFit="cover" cachePolicy="memory-disk" transition={450} />
      {tint && <View style={[styles.fill, { backgroundColor: tint }]} />}
      {moving && !reducedMotion && <Ambient key={ambient} kind={ambient} />}
      {dim > 0 && <View style={[styles.fill, { backgroundColor: `rgba(18, 16, 58, ${dim})` }]} />}
    </View>
  );
});

type Look = { count: number; seconds: number; size: number; colors: string[]; path: "fall" | "rise" | "twinkle" | "drift" };

const LOOKS: Record<AmbientKind, Look> = {
  petals: { count: 9, seconds: 13, size: 11, colors: ["#FFC4DB", "#FFE3EE", "#F99ABF"], path: "fall" },
  snow: { count: 14, seconds: 12, size: 6, colors: ["#FFFFFF", "#E7F1FF"], path: "fall" },
  embers: { count: 10, seconds: 9, size: 5, colors: ["#FFB347", "#FF7A2F", "#FFE08A"], path: "rise" },
  stars: { count: 12, seconds: 4, size: 4, colors: ["#FFFFFF", "#E9D5FF"], path: "twinkle" },
  fireflies: { count: 9, seconds: 5, size: 6, colors: ["#FFE98A", "#D9F99D"], path: "twinkle" },
  sparkle: { count: 9, seconds: 5, size: 5, colors: ["#FFF7C2", "#FFFFFF"], path: "twinkle" },
  clouds: { count: 3, seconds: 60, size: 190, colors: [], path: "drift" },
};

// The same spread every time, so that nothing jumps when the screen draws again
const spread = (i: number, salt: number) => {
  const value = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

function Ambient({ kind }: { kind: AmbientKind }) {
  const look = LOOKS[kind];
  return (
    <View style={[styles.fill, styles.clip]}>
      {Array.from({ length: look.count }, (_, i) => (
        <Particle key={i} index={i} kind={kind} look={look} />
      ))}
    </View>
  );
}

function Particle({ index, kind, look }: { index: number; kind: AmbientKind; look: Look }) {
  const { width, height } = useWindowDimensions();
  const time = useSharedValue(0);
  const offset = spread(index, 1);
  const x = spread(index, 2) * width;
  const y = spread(index, 3) * height * 0.8;
  const size = look.size * (0.65 + spread(index, 4) * 0.7);
  const seconds = look.seconds * (0.75 + spread(index, 5) * 0.6);
  const { path } = look;

  useEffect(() => {
    time.set(0);
    time.set(withRepeat(withTiming(1, { duration: seconds * 1000, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(time);
  }, [seconds, time]);

  const style = useAnimatedStyle(() => {
    const t = (time.get() + offset) % 1;
    const wave = Math.sin(t * Math.PI * 4 + index);
    if (path === "twinkle")
      return { opacity: 0.15 + 0.85 * Math.pow(Math.sin(t * Math.PI), 2), transform: [{ translateX: x + wave * 8 }, { translateY: y - t * 18 }] };
    if (path === "drift")
      return { opacity: 0.75, transform: [{ translateX: -size * 1.2 + t * (width + size * 2.2) }, { translateY: 40 + index * height * 0.17 }] };
    const edge = Math.min(1, t * 8, (1 - t) * 8);
    const down = path === "fall" ? t : 1 - t;
    return {
      opacity: edge * 0.9,
      transform: [{ translateX: x + wave * 22 }, { translateY: down * (height + 40) - 20 }, { rotate: `${t * 720 + index * 40}deg` }],
    };
  });

  if (path === "drift") return <Animated.Image source={CLOUD} style={[styles.particle, { width: size, height: size * 0.5625 }, style]} />;
  return (
    <Animated.View
      style={[
        styles.particle,
        { width: size, height: kind === "petals" ? size * 0.68 : size, borderRadius: size / 2, backgroundColor: look.colors[index % look.colors.length] },
        kind === "petals" && { borderTopRightRadius: 1 },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  clip: { overflow: "hidden" },
  particle: { position: "absolute", left: 0, top: 0 },
});
