import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { cancelAnimation, Easing, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { Sparks } from "../components/effects";
import { CARD_EDGE, GREEN, GREEN_EDGE, INK, ON_SCENE, PURPLE, RED } from "../components/kingdomStyle";
import { shuffled } from "../levelModes";
import { BossDef, JourneyQuestion } from "../types";
import { BoardProps, useAfter } from "./board";
import { PromptCard } from "./PromptCard";

/** Below this screen height the boss and the answers are drawn smaller, so that all four answers fit. */
const COMPACT_HEIGHT = 700;

/** One question at a time with four answers. In a boss fight, each right answer hits the boss. */
export function QuizBoard({ level, paused, hints, questions, onAnswer, right, mistakes }: BoardProps & { questions: JourneyQuestion[]; right: number; mistakes: number }) {
  const isCompact = useWindowDimensions().height < COMPACT_HEIGHT;
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [hinted, setHinted] = useState<{ hints: number; hidden: string[] }>({ hints: 0, hidden: [] });
  const question = questions[Math.min(index, questions.length - 1)];
  const isRight = (value: string | number) => String(value) === String(question.correctAnswer);

  if (hints !== hinted.hints) {
    setHinted({ hints, hidden: shuffled(question.choices.filter((choice) => !isRight(choice.value))).slice(0, 2).map((choice) => choice.id) });
  }

  const choose = (id: string) => {
    if (picked !== null || paused) return;
    setPicked(id);
    onAnswer(question, id);
  };
  const wasRight = question.choices.some((choice) => choice.id === picked && isRight(choice.value));
  useAfter(picked !== null && index < questions.length - 1, paused, wasRight ? 700 : 1300, () => {
    setPicked(null);
    setHinted({ hints, hidden: [] });
    setIndex((i) => i + 1);
  });

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.board} showsVerticalScrollIndicator={false} testID="quiz-board">
      {level.boss && <Boss boss={level.boss} health={questions.length - right} full={questions.length} mistakes={mistakes} isCompact={isCompact} />}
      <PromptCard isCompact={isCompact} text={question.prompt} note={picked !== null ? question.explanation : undefined} />
      <Animated.View key={question.id} entering={FadeInDown.duration(220)} style={styles.choices}>
        {question.choices.map((choice) => {
          const isShownRight = picked !== null && isRight(choice.value);
          const isShownWrong = picked === choice.id && !isRight(choice.value);
          const isHidden = picked === null && hinted.hidden.includes(choice.id);
          return (
            <View key={choice.id} style={[styles.half, isHidden && styles.hidden]} pointerEvents={isHidden ? "none" : "auto"}>
              <Pressable
                testID={isRight(choice.value) ? "choice-right" : "choice-other"}
                accessibilityRole="button"
                disabled={picked !== null || isHidden}
                onPress={() => choose(choice.id)}
                style={({ pressed }) => [styles.choice, isCompact && styles.choiceCompact, pressed && styles.pressed, isShownRight && styles.right, isShownWrong && styles.wrong]}
              >
                <Text style={[styles.choiceText, choice.label.length > 12 && styles.choiceLong, (isShownRight || isShownWrong) && styles.onColor]}>{choice.label}</Text>
              </Pressable>
            </View>
          );
        })}
      </Animated.View>
    </ScrollView>
  );
}

function Boss({ boss, health, full, mistakes, isCompact }: { boss: BossDef; health: number; full: number; mistakes: number; isCompact: boolean }) {
  const reducedMotion = useReducedMotion();
  const breathe = useSharedValue(0);
  const hit = useSharedValue(0);
  const attack = useSharedValue(0);
  const bar = useSharedValue(1);
  const hits = full - health;

  useEffect(() => {
    if (reducedMotion) return;
    breathe.set(withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(breathe);
  }, [breathe, reducedMotion]);
  useEffect(() => {
    bar.set(withTiming(health / full, { duration: 350 }));
    if (hits === 0) return;
    const to = (value: number) => withTiming(value, { duration: 50 });
    hit.set(withSequence(to(1), to(-1), to(0.7), to(-0.7), to(0)));
  }, [bar, full, health, hit, hits]);
  useEffect(() => {
    if (mistakes > 0) attack.set(withSequence(withTiming(1, { duration: 170 }), withSpring(0, { damping: 9 })));
  }, [attack, mistakes]);

  const face = useAnimatedStyle(() => ({
    transform: [
      { translateX: hit.get() * 13 },
      { translateY: breathe.get() * -7 + attack.get() * 26 },
      { rotate: `${hit.get() * 9}deg` },
      { scale: 1 + attack.get() * 0.3 - Math.abs(hit.get()) * 0.12 },
    ],
  }));
  const fill = useAnimatedStyle(() => ({ width: `${bar.get() * 100}%` }));

  return (
    <View style={styles.boss} testID="boss">
      <Text style={styles.bossName}>{boss.name}</Text>
      <View style={styles.health} accessibilityLabel={`${boss.name} has ${health} of ${full} health left`}>
        <Animated.View style={[styles.healthFill, fill]} />
        <Text style={styles.healthText}>
          {health} / {full}
        </Text>
      </View>
      <View>
        <Animated.Text style={[styles.bossFace, isCompact && styles.bossFaceCompact, face]}>{health === 0 ? "🏳️" : boss.avatar}</Animated.Text>
        {hits > 0 && <Sparks key={hits} x={isCompact ? 28 : 48} y={isCompact ? 31 : 52} count={16} reach={92} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  board: { flexGrow: 1, justifyContent: "space-evenly", gap: 10 },
  choices: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 11 },
  half: { width: "50%", padding: 5 },
  hidden: { opacity: 0 },
  choice: { minHeight: 82, backgroundColor: "#FFFFFF", borderRadius: 22, borderBottomWidth: 6, borderBottomColor: CARD_EDGE, alignItems: "center", justifyContent: "center", paddingHorizontal: 8, paddingVertical: 10 },
  choiceCompact: { minHeight: 56, paddingVertical: 6 },
  pressed: { transform: [{ translateY: 3 }], backgroundColor: "#FFF1EA" },
  right: { backgroundColor: GREEN, borderBottomColor: GREEN_EDGE },
  wrong: { backgroundColor: RED, borderBottomColor: "#A61E1E" },
  choiceText: { color: INK, fontSize: 23, fontWeight: "900", textAlign: "center" },
  choiceLong: { fontSize: 16 },
  onColor: { color: "#FFFFFF" },
  boss: { alignItems: "center", gap: 6 },
  bossName: { ...ON_SCENE, fontSize: 19, fontWeight: "900" },
  health: { width: "72%", maxWidth: 340, height: 22, borderRadius: 11, borderWidth: 3, borderColor: "#FFFFFF", backgroundColor: "#4B4268", overflow: "hidden", justifyContent: "center" },
  healthFill: { ...StyleSheet.absoluteFill, right: undefined, backgroundColor: PURPLE },
  healthText: { color: "#FFFFFF", fontSize: 11, lineHeight: 14, fontWeight: "900", textAlign: "center" },
  bossFace: { fontSize: 82, lineHeight: 102, textAlign: "center" },
  bossFaceCompact: { fontSize: 48, lineHeight: 60 },
});
