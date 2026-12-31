import { memo, useEffect, useState } from "react";
import { GestureResponderEvent, Pressable, StyleSheet, Text, View } from "react-native";
import { Image as ExpoImage } from "expo-image";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { ON_SCENE } from "../components/kingdomStyle";
import { PulseRing } from "../components/MapLevelNode";
import { makePopSum, popQuestion, PopSum, shuffled, topicForLevel } from "../levelModes";
import { BoardProps } from "./board";
import { PromptCard } from "./PromptCard";

const BUBBLE = require("@/assets/kingdom/bubble.webp");
// 12 pictures of a soap bubble that bursts: a hole opens at the top, runs over the film, and
// its edge breaks into drops. In each picture the bubble is 62% of the width.
const BURST = require("@/assets/kingdom/bubble-pop.webp");
const BURST_COLUMNS = 4;
const BURST_ROWS = 3;
const BURST_BUBBLE = 0.62;
const BURST_MS = 430;

const COLUMNS = 3;
const ROWS = 3;
const LEAST_RIGHT = 3;

type Bubble = { key: number; sum: PopSum; state: "live" | "popped" | "wrong"; wait: number };

const newSum = (topic: ReturnType<typeof topicForLevel>, target: string, others: Bubble[]) => {
  const live = others.filter((bubble) => bubble.state === "live");
  const right = live.filter((bubble) => bubble.sum.isRight).length;
  return makePopSum(topic, target, right < LEAST_RIGHT || (right < LEAST_RIGHT + 2 && Math.random() < 0.35), others.map((bubble) => bubble.sum.text));
};

/** Bubbles with sums float about. The player pops the ones that make the target. */
export function PopBoard({ level, paused, hints, onAnswer, isWon }: BoardProps & { isWon: boolean }) {
  const [topic] = useState(() => topicForLevel(level.id));
  const [target] = useState(() => topic.target(level.difficulty));
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [hinted, setHinted] = useState<{ hints: number; key: number }>({ hints: 0, key: -1 });
  const [bubbles, setBubbles] = useState<Bubble[]>(() => {
    const sums: Bubble[] = [];
    for (let i = 0; i < COLUMNS * ROWS; i++) sums.push({ key: i, sum: newSum(topic, target, sums), state: "live", wait: 0 });
    return shuffled(sums).map((bubble, i) => ({ ...bubble, wait: i * 60 }));
  });

  if (hints !== hinted.hints) {
    setHinted({ hints, key: bubbles.find((bubble) => bubble.state === "live" && bubble.sum.isRight)?.key ?? -1 });
  }

  const tap = (bubble: Bubble) => {
    if (paused || bubble.state !== "live") return;
    setBubbles((all) => all.map((item) => (item.key === bubble.key ? { ...item, state: item.sum.isRight ? "popped" : "wrong" } : item)));
    onAnswer(popQuestion(level.id, topic, target, bubble.sum), "Yes");
  };
  const replace = (key: number) =>
    setBubbles((all) =>
      all.map((item) => (item.key === key ? { key: key + COLUMNS * ROWS, sum: newSum(topic, target, all.filter((other) => other.key !== key)), state: "live", wait: 0 } : item))
    );

  const space = size && { cell: size.width / COLUMNS, row: size.height / ROWS };
  const diameter = space ? Math.min(space.cell * 0.97, space.row * 0.86, 150) : 0;

  return (
    <>
      <PromptCard small="Pop the bubbles that" text={topic.ask(target)} />
      <View
        style={styles.board}
        testID="pop-board"
        onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
      >
        {space &&
          bubbles.map((bubble, slot) => {
            const column = slot % COLUMNS;
            const lift = (space.row - diameter) * (column === 1 ? 0.95 : 0.12);
            return (
              <View
                key={slot}
                pointerEvents="box-none"
                style={[styles.slot, { left: column * space.cell + (space.cell - diameter) / 2, top: Math.floor(slot / COLUMNS) * space.row + lift, width: diameter, height: diameter }]}
              >
                <BubbleView
                  key={bubble.key}
                  bubble={bubble}
                  slot={slot}
                  size={diameter}
                  isHinted={bubble.key === hinted.key}
                  isWon={isWon}
                  onTap={() => tap(bubble)}
                  onGone={() => replace(bubble.key)}
                />
              </View>
            );
          })}
      </View>
    </>
  );
}

type BubbleViewProps = { bubble: Bubble; slot: number; size: number; isHinted: boolean; isWon: boolean; onTap: () => void; onGone: () => void };

const BubbleView = memo(function BubbleView({ bubble, slot, size, isHinted, isWon, onTap, onGone }: BubbleViewProps) {
  const { state, sum, wait } = bubble;
  const reducedMotion = useReducedMotion();
  const [turn, setTurn] = useState(0);
  const enter = useSharedValue(0);
  const float = useSharedValue(0);
  const burst = useSharedValue(0);
  const shake = useSharedValue(0);
  // Once the level is won, the bubbles that are left burst one after the other
  const isBursting = state === "popped" || (isWon && state === "live");

  useEffect(() => {
    enter.set(withDelay(wait, withSpring(1, { damping: 13, stiffness: 110 })));
  }, [enter, wait]);

  useEffect(() => {
    if (reducedMotion) return;
    float.set(withRepeat(withTiming(1, { duration: 3600 + ((slot * 5) % 9) * 260, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(float);
  }, [float, reducedMotion, slot]);

  useEffect(() => {
    if (!isBursting) return;
    burst.set(withDelay(state === "popped" ? 0 : 60 + slot * 55, withTiming(1, { duration: BURST_MS, easing: Easing.linear })));
    if (state !== "popped") return;
    const timer = setTimeout(onGone, BURST_MS + 60);
    return () => clearTimeout(timer);
    // A new onGone comes with every draw, and must not start the burst again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBursting]);

  useEffect(() => {
    if (state !== "wrong") return;
    const to = (x: number) => withTiming(x, { duration: 55 });
    shake.set(withSequence(to(-1), to(1), to(-0.8), to(0.8), to(0)));
    enter.set(withDelay(520, withTiming(0, { duration: 260 })));
    const timer = setTimeout(onGone, 820);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const place = useAnimatedStyle(() => {
    const angle = float.get() * Math.PI * 2 + slot;
    const wobble = Math.sin(angle * 2) * 0.012;
    return {
      opacity: Math.min(1, enter.get() * 1.4),
      transform: [
        { translateX: Math.cos(angle) * 3 + shake.get() * 9 },
        { translateY: Math.sin(angle) * 5 + (1 - enter.get()) * 90 },
        { scaleX: enter.get() * (1 + wobble) },
        { scaleY: enter.get() * (1 - wobble) },
      ],
    };
  });
  const film = useAnimatedStyle(() => ({ opacity: burst.get() > 0 ? 0 : 1 }));
  // The sum rises out of the bubble as it bursts
  const label = useAnimatedStyle(() => ({ opacity: 1 - burst.get(), transform: [{ translateY: -30 * burst.get() }, { scale: 1 + 0.3 * burst.get() }] }));

  const press = (e: GestureResponderEvent) => {
    if (state !== "live") return;
    // The film opens where the finger touched it, but drops still fall down
    const { locationX, locationY } = e.nativeEvent;
    if (Number.isFinite(locationX) && Number.isFinite(locationY)) {
      const angle = (Math.atan2(locationX - size / 2, size / 2 - locationY) * 180) / Math.PI;
      setTurn(Math.max(-55, Math.min(55, angle)));
    }
    onTap();
  };

  return (
    <Animated.View style={[styles.fill, place]}>
      {isHinted && state === "live" && <PulseRing size={size} color="#FFE066" />}
      <Pressable
        testID={state !== "live" ? undefined : sum.isRight ? "bubble-right" : "bubble-other"}
        accessibilityRole="button"
        accessibilityLabel={sum.text}
        disabled={state !== "live"}
        onPressIn={press}
        onPress={press} // The web sends no press-in for a very quick tap
        style={styles.fill}
      >
        <Animated.View style={[styles.fill, film]} pointerEvents="none">
          <ExpoImage source={BUBBLE} style={styles.fill} contentFit="contain" />
          {state === "wrong" && <View style={[styles.wrong, { borderRadius: size / 2 }]} />}
        </Animated.View>
        <Burst size={size / BURST_BUBBLE} offset={(size - size / BURST_BUBBLE) / 2} turn={turn} time={burst} />
        <Animated.View style={[styles.label, label]} pointerEvents="none">
          <Text style={[styles.sum, { fontSize: Math.min(25, size * 0.215) }]} numberOfLines={2} adjustsFontSizeToFit>
            {sum.text}
          </Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
});

/** Always there but unseen, so that the pictures are ready before the first tap. */
function Burst({ size, offset, turn, time }: { size: number; offset: number; turn: number; time: ReturnType<typeof useSharedValue<number>> }) {
  const shown = useAnimatedStyle(() => ({ opacity: time.get() > 0 && time.get() < 1 ? 1 : 0 }));
  const frame = useAnimatedStyle(() => {
    const n = Math.min(BURST_COLUMNS * BURST_ROWS - 1, Math.floor(time.get() * BURST_COLUMNS * BURST_ROWS));
    return { transform: [{ translateX: -(n % BURST_COLUMNS) * size }, { translateY: -Math.floor(n / BURST_COLUMNS) * size }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.burst, { left: offset, top: offset, width: size, height: size, borderRadius: size / 2 }, shown]}>
      <View style={{ width: size, height: size, transform: [{ rotate: `${turn}deg` }] }}>
        <Animated.View style={[{ width: size * BURST_COLUMNS, height: size * BURST_ROWS }, frame]}>
          <ExpoImage source={BURST} style={styles.fill} contentFit="fill" allowDownscaling={false} />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  board: { flex: 1 },
  slot: { position: "absolute" },
  fill: { width: "100%", height: "100%" },
  burst: { position: "absolute", overflow: "hidden" },
  wrong: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(239, 68, 68, 0.45)" },
  label: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", paddingHorizontal: "9%" },
  sum: { ...ON_SCENE, fontWeight: "900", textAlign: "center" },
});
