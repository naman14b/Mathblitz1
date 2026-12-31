import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image as ExpoImage } from "expo-image";
import Animated, { Easing, SharedValue, useAnimatedStyle, useFrameCallback, useSharedValue, withDelay, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { PetArt } from "@/src/components/PetArt";
import { useCollection } from "@/src/game/collectionStore";
import { petLevel, petStage } from "@/src/game/pet";
import { Sparks } from "../components/effects";
import { PulseRing } from "../components/MapLevelNode";
import { ON_SCENE } from "../components/kingdomStyle";
import { shuffled } from "../levelModes";
import { JourneyQuestion } from "../types";
import { BoardProps, useAfter } from "./board";
import { PromptCard } from "./PromptCard";

const BALLS = [
  require("@/assets/kingdom/ball-1.webp"),
  require("@/assets/kingdom/ball-2.webp"),
  require("@/assets/kingdom/ball-3.webp"),
  require("@/assets/kingdom/ball-4.webp"),
];
const LAST_START = 0.3; // The last ball starts when the first has gone this far
const NOTHING_CAUGHT = "none";

/** Four answers fall. The player taps the right one before it lands, and it goes into the basket. */
export function CatchBoard({ level, paused, isFrozen, hints, questions, onAnswer }: BoardProps & { isFrozen: boolean; questions: JourneyQuestion[] }) {
  const [index, setIndex] = useState(0);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const question = questions[Math.min(index, questions.length - 1)];
  return (
    <>
      <PromptCard small="Catch the answer" text={question.prompt} />
      <View style={styles.board} testID="catch-board" onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}>
        {size && (
          <Round
            key={question.id}
            size={size}
            question={question}
            seconds={Math.max(6, 9.5 - level.difficulty * 0.4)}
            paused={paused}
            isFrozen={isFrozen}
            hints={hints}
            onAnswer={onAnswer}
            onNext={() => setIndex((i) => Math.min(i + 1, questions.length - 1))}
          />
        )}
      </View>
    </>
  );
}

type RoundProps = {
  size: { width: number; height: number };
  question: JourneyQuestion;
  seconds: number;
  paused: boolean;
  isFrozen: boolean;
  hints: number;
  onAnswer: BoardProps["onAnswer"];
  onNext: () => void;
};

function Round({ size, question, seconds, paused, isFrozen, hints, onAnswer, onNext }: RoundProps) {
  const { pet } = useCollection();
  const [starts] = useState(() => shuffled([0, 1, 2, 3]).map((i) => (i / 3) * LAST_START));
  const [firstHints] = useState(hints);
  const [picked, setPicked] = useState<string | null>(null);
  const fall = useSharedValue(0);
  const basket = useSharedValue(0);
  const isRight = (value: string | number) => String(value) === String(question.correctAnswer);
  const rightLane = question.choices.findIndex((choice) => isRight(choice.value));
  const caught = question.choices.find((choice) => choice.id === picked);

  const answer = (id: string) => {
    if (picked !== null || paused) return;
    setPicked(id);
    const choice = question.choices.find((item) => item.id === id);
    if (choice && isRight(choice.value)) {
      basket.set(withDelay(330, withSequence(withTiming(1, { duration: 90 }), withSpring(0, { damping: 6 }))));
    }
    onAnswer(question, id);
  };
  useAfter(picked !== null, paused, 850, onNext);

  const isFalling = !paused && !isFrozen && picked === null;
  const landing = (1 + starts[rightLane]) / (1 + LAST_START);
  const [isMissed, setIsMissed] = useState(false);
  const clock = useFrameCallback(({ timeSincePreviousFrame }) => {
    // A long pause between frames must not drop the balls
    const next = fall.get() + Math.min(60, timeSincePreviousFrame ?? 0) / (seconds * 1000);
    if (fall.get() < landing && next >= landing) scheduleOnRN(setIsMissed, true);
    fall.set(next);
  }, false);
  useEffect(() => {
    clock.setActive(isFalling);
  }, [clock, isFalling]);
  useAfter(isMissed && picked === null, paused, 0, () => answer(NOTHING_CAUGHT));

  const lane = size.width / question.choices.length;
  const ball = Math.min(lane * 0.94, size.height * 0.24, 104);
  const floor = size.height - 74;
  const bounce = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 - basket.get() * 0.18 }, { scaleX: 1 + basket.get() * 0.12 }] }));

  return (
    <>
      {question.choices.map((choice, i) => (
        <Ball
          key={choice.id}
          label={choice.label}
          picture={BALLS[i % BALLS.length]}
          size={ball}
          x={(i + 0.5) * lane}
          start={starts[i]}
          floor={floor}
          goal={{ x: size.width / 2, y: size.height - 42 }}
          fall={fall}
          state={picked === null ? "falling" : choice.id === picked ? (isRight(choice.value) ? "caught" : "wrong") : isRight(choice.value) ? "shown" : "gone"}
          isHinted={hints > firstHints && picked === null && isRight(choice.value)}
          onTap={() => answer(choice.id)}
        />
      ))}
      <Animated.View pointerEvents="none" style={[styles.catcher, bounce]}>
        {pet.kind && <PetArt kind={pet.kind} stage={petStage(petLevel(pet.xp).level)} wearing={pet.wearing} size={78} />}
        <Text style={styles.basket}>🧺</Text>
      </Animated.View>
      {caught && isRight(caught.value) && <Sparks x={size.width / 2} y={size.height - 60} delay={330} count={18} reach={90} />}
    </>
  );
}

type BallProps = {
  label: string;
  picture: number;
  size: number;
  x: number;
  start: number;
  floor: number;
  goal: { x: number; y: number };
  fall: SharedValue<number>;
  state: "falling" | "caught" | "wrong" | "shown" | "gone";
  isHinted: boolean;
  onTap: () => void;
};

function Ball({ label, picture, size, x, start, floor, goal, fall, state, isHinted, onTap }: BallProps) {
  const go = useSharedValue(0);
  const fade = useSharedValue(1);
  const shake = useSharedValue(0);

  useEffect(() => {
    if (state === "caught") go.set(withTiming(1, { duration: 360, easing: Easing.in(Easing.quad) }));
    if (state === "gone") fade.set(withTiming(0, { duration: 220 }));
    if (state === "wrong") {
      const to = (value: number) => withTiming(value, { duration: 55 });
      shake.set(withSequence(to(-1), to(1), to(-0.7), to(0.7), to(0)));
      fade.set(withDelay(380, withTiming(0, { duration: 250 })));
    }
  }, [fade, go, shake, state]);

  const style = useAnimatedStyle(() => {
    const way = Math.max(0, fall.get() * (1 + LAST_START) - start);
    const y = -size + Math.min(1, way) * (floor + size * 0.5);
    const t = go.get();
    return {
      // A ball that has landed is gone, unless it is shown as the right one
      opacity: fade.get() * (state === "falling" && way >= 1 ? 0 : 1),
      transform: [
        { translateX: x - size / 2 + (goal.x - x) * t + shake.get() * 8 },
        { translateY: y + (goal.y - size / 2 - y) * t - Math.sin(t * Math.PI) * 50 },
        { scale: 1 - t * 0.6 },
      ],
    };
  });

  return (
    <Animated.View pointerEvents={state === "falling" ? "auto" : "none"} style={[styles.ball, { width: size, height: size }, style]}>
      {(isHinted || state === "shown") && <PulseRing size={size} color={state === "shown" ? "#4ADE80" : "#FFE066"} />}
      <Pressable testID={`ball-${label}`} accessibilityRole="button" accessibilityLabel={label} onPressIn={onTap} onPress={onTap} hitSlop={6} style={styles.fill}>
        <ExpoImage source={picture} style={styles.fill} contentFit="contain" />
        {state === "wrong" && <View style={[styles.wrong, { borderRadius: size / 2 }]} />}
        <View style={styles.label} pointerEvents="none">
          <Text style={[styles.labelText, { fontSize: size * (label.length > 5 ? 0.2 : 0.28) }]} numberOfLines={1} adjustsFontSizeToFit>
            {label}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  board: { flex: 1, marginHorizontal: 8, overflow: "hidden" },
  fill: { width: "100%", height: "100%" },
  ball: { position: "absolute", left: 0, top: 0, zIndex: 3 },
  wrong: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(180, 20, 20, 0.55)" },
  label: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", paddingHorizontal: "8%" },
  labelText: { ...ON_SCENE, fontWeight: "900" },
  catcher: { position: "absolute", bottom: 0, left: 0, right: 0, flexDirection: "row", alignItems: "flex-end", justifyContent: "center" },
  basket: { fontSize: 62, lineHeight: 76 },
});
