import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import * as Haptics from "@/src/utils/haptics";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  withSpring,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { elapsedMs, recordForCoach } from "@/src/game/coachRecording";
import type { LocalProfile, QuestionAttempt } from "@/src/game/types";
import { ComboCelebration } from "@/src/components/ComboCelebration";
import { GameBackGuard } from "@/src/components/GameBackGuard";
import { SnakeChaseVideo } from "@/src/components/SnakeChaseVideo";
import { useAfterAdBreak } from "@/src/services/useAfterAdBreak";
import { SnakeEnding } from "@/src/components/SnakeEnding";

type Props = {
  profile: LocalProfile;
  onComplete: (score: number) => void;
  onBack: () => void;
  /** True when today's tokens were already earned, so a replay pays nothing. */
  rewardClaimed: boolean;
};

type Question = {
  a: number;
  b: number;
  operator: "+" | "-";
  answer: number;
};

const DURATION_SECONDS = 60;
const MAX_WRONG_ALLOWED = 4;
const TARGET_WIN_SCORE = 10;

function createQuestion(): Question {
  const operator: "+" | "-" = Math.random() < 0.5 ? "+" : "-";

  let a = Math.floor(Math.random() * 50) + 1;
  let b = Math.floor(Math.random() * 50) + 1;

  // Keep subtraction answers non-negative.
  if (operator === "-" && b > a) {
    [a, b] = [b, a];
  }

  return {
    a,
    b,
    operator,
    answer: operator === "+" ? a + b : a - b,
  };
}

function createOptions(answer: number): number[] {
  const values = new Set<number>([answer]);

  while (values.size < 4) {
    const offset = Math.floor(Math.random() * 11) - 5;

    if (offset !== 0) {
      values.add(Math.max(0, answer + offset));
    }
  }

  return Array.from(values).sort(() => Math.random() - 0.5);
}

export default function DailyChallenge({ profile, onComplete, onBack, rewardClaimed }: Props) {
  const insets = useSafeAreaInsets();
  const [question, setQuestion] = useState<Question>(() => createQuestion());
  const [options, setOptions] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(DURATION_SECONDS);
  const [gameStatus, setGameStatus] = useState<"playing" | "won" | "lost">("playing");
  // The escape or jail clip plays before the result card opens
  const [endingDone, setEndingDone] = useState(false);
  const showResult = useAfterAdBreak(endingDone);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswerCorrect, setIsAnswerCorrect] = useState<boolean | null>(null);

  const shakeTranslateX = useSharedValue(0);
  const cardScale = useSharedValue(1);
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const scheduleTimeout = (fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timeoutsRef.current = timeoutsRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timeoutsRef.current.push(id);
  };

  useEffect(() => {
    return () => {
      timeoutsRef.current.forEach(clearTimeout);
      timeoutsRef.current = [];
    };
  }, []);

  // Answers for the Coach, saved when the round ends
  const attemptsRef = useRef<QuestionAttempt[]>([]);
  const questionStartedRef = useRef(0);
  const saveAnswersForCoach = () => {
    recordForCoach(profile, attemptsRef.current, "daily");
    attemptsRef.current = [];
  };

  useEffect(() => {
    questionStartedRef.current = Date.now();
    setOptions(createOptions(question.answer));
  }, [question]);

  // Leaving after a win, by any route, must still count the win, and only once
  const hasClaimedRef = useRef(false);
  const claimWin = () => {
    if (hasClaimedRef.current) return;
    hasClaimedRef.current = true;
    onComplete(score);
  };
  const hasWon = gameStatus === "won";
  const leave = hasWon ? claimWin : onBack;

  // Time can run out just after the last answer, and only the first ending counts
  const handleWin = () => {
    if (gameStatus !== "playing") return;
    setGameStatus("won");
    saveAnswersForCoach();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };

  const handleLoss = () => {
    if (gameStatus !== "playing") return;
    setGameStatus("lost");
    saveAnswersForCoach();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  const scoreRef = useRef(score);
  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  const handleWinRef = useRef(handleWin);
  const handleLossRef = useRef(handleLoss);
  useEffect(() => {
    handleWinRef.current = handleWin;
    handleLossRef.current = handleLoss;
  });

  // Timer Countdown
  useEffect(() => {
    if (gameStatus !== "playing") {
      return;
    }

    const timer = setInterval(() => {
      setSecondsLeft((current) => {
        if (current <= 1) {
          clearInterval(timer);
          if (scoreRef.current >= 5) {
            handleWinRef.current();
          } else {
            handleLossRef.current();
          }
          return 0;
        }
        return current - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [gameStatus]);

  const timerText = useMemo(() => {
    const minutes = Math.floor(secondsLeft / 60);
    const seconds = secondsLeft % 60;
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  }, [secondsLeft]);

  const answerQuestion = (selected: number) => {
    if (gameStatus !== "playing" || selectedOption !== null) {
      return;
    }

    setSelectedOption(selected);
    const correct = selected === question.answer;
    setIsAnswerCorrect(correct);
    setCombo(correct ? combo + 1 : 0);
    attemptsRef.current.push({
      prompt: `${question.a} ${question.operator} ${question.b} = ?`,
      player_answer: String(selected),
      correct_answer: String(question.answer),
      is_correct: correct,
      topic: "arithmetic",
      subtopic: question.operator === "+" ? "addition" : "subtraction",
      difficulty: 2,
      response_time_ms: elapsedMs(questionStartedRef.current),
      game_mode: "daily",
      timestamp: new Date().toISOString(),
    });

    if (correct) {
      const nextScore = score + 1;
      setScore(nextScore);

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

      // Success animation on card
      cardScale.value = withSequence(
        withTiming(1.05, { duration: 100 }),
        withSpring(1, { damping: 12 })
      );

      // Check win condition (Target score reached -> boy escapes)
      if (nextScore >= TARGET_WIN_SCORE) {
        scheduleTimeout(() => {
          handleWinRef.current();
        }, 300);
        return;
      }

      scheduleTimeout(() => {
        setSelectedOption(null);
        setIsAnswerCorrect(null);
        setQuestion(createQuestion());
      }, 400);
    } else {
      const nextWrong = wrongCount + 1;
      setWrongCount(nextWrong);

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});

      // Screen shake animation on wrong answer
      shakeTranslateX.value = withSequence(
        withTiming(-12, { duration: 60 }),
        withTiming(12, { duration: 60 }),
        withTiming(-8, { duration: 60 }),
        withTiming(8, { duration: 60 }),
        withTiming(0, { duration: 60 })
      );

      // If player gets 4 questions wrong -> Loss
      if (nextWrong >= MAX_WRONG_ALLOWED) {
        scheduleTimeout(() => {
          handleLossRef.current();
        }, 300);
        return;
      }

      scheduleTimeout(() => {
        setSelectedOption(null);
        setIsAnswerCorrect(null);
        setQuestion(createQuestion());
      }, 500);
    }
  };

  const shakeAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeTranslateX.value }],
  }));

  const cardAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
  }));

  // Milestone progress fraction (0 to 1)
  const progressRatio = Math.min(1, score / TARGET_WIN_SCORE);

  return (
    <View style={styles.root}>
      <SnakeChaseVideo state={gameStatus === "playing" ? "chase" : gameStatus === "won" ? "win" : "jail"} />
      <ComboCelebration combo={combo} />
      <GameBackGuard onLeave={onBack} onBackWhenOver={gameStatus === "playing" ? undefined : leave} />

      <Animated.View style={[styles.container, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }, shakeAnimatedStyle]}>
        {/* Top Navigation Bar matching Mockup */}
        <View style={styles.header}>
          <Pressable
            onPress={leave}
            style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
            <Text style={styles.backText}>Back</Text>
          </Pressable>

          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>Daily Challenge</Text>
          </View>

          <View style={styles.timer}>
            <Ionicons name="timer-outline" size={16} color="#FBBF24" />
            <Text style={styles.timerText}>{timerText}</Text>
          </View>
        </View>

        {gameStatus === "playing" && (
          <View style={styles.content}>
            {/* Subheader banner */}
            <View style={styles.instructionBanner}>
              <Text style={styles.eyebrow}>TODAY&apos;S CHALLENGE</Text>
              <Text style={styles.instruction}>
                Solve as many as you can in 1 minute.
              </Text>
            </View>

            {/* Score box and Lives / Strikes */}
            <View style={styles.statsRow}>
              {/* Score Tile */}
              <View style={styles.scoreCard}>
                <Text style={styles.scoreLabel}>SCORE</Text>
                <Text style={styles.score}>{score}</Text>
              </View>

              {/* Lives / Wrong Attempts Indicator */}
              <View style={styles.livesCard}>
                <Text style={styles.livesLabel}>WRONG ({wrongCount}/{MAX_WRONG_ALLOWED})</Text>
                <View style={styles.heartsRow}>
                  {Array.from({ length: MAX_WRONG_ALLOWED }).map((_, i) => (
                    <View
                      key={i}
                      style={[
                        styles.heartDot,
                        i < wrongCount ? styles.heartDotLost : styles.heartDotActive,
                      ]}
                    >
                      <Ionicons
                        name={i < wrongCount ? "close" : "shield"}
                        size={12}
                        color={i < wrongCount ? "#EF4444" : "#10B981"}
                      />
                    </View>
                  ))}
                </View>
              </View>
            </View>

            {/* Stone Question Card */}
            <Animated.View style={[styles.questionCard, cardAnimatedStyle]}>
              <Text style={styles.question}>
                {question.a} {question.operator} {question.b} = ?
              </Text>
            </Animated.View>

            {/* 2x2 Stone Option Buttons */}
            <View style={styles.options}>
              {options.map((option) => {
                const isSelected = selectedOption === option;
                const isCorrectOption = option === question.answer;

                let optionStyle: any = styles.option;
                let textStyle: any = styles.optionText;

                if (isSelected) {
                  if (isAnswerCorrect) {
                    optionStyle = [styles.option, styles.optionCorrect];
                    textStyle = [styles.optionText, styles.optionTextActive];
                  } else {
                    optionStyle = [styles.option, styles.optionWrong];
                    textStyle = [styles.optionText, styles.optionTextActive];
                  }
                } else if (selectedOption !== null && isCorrectOption && !isAnswerCorrect) {
                  // Show the correct answer in green on wrong attempt
                  optionStyle = [styles.option, styles.optionCorrect];
                }

                return (
                  <Pressable
                    key={option}
                    style={({ pressed }) => [
                      optionStyle,
                      pressed && selectedOption === null && styles.optionPressed,
                    ]}
                    onPress={() => answerQuestion(option)}
                    disabled={selectedOption !== null}
                  >
                    <Text style={textStyle}>{option}</Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Bottom Progress Track with Kid moving towards Finish Flag 🏁 */}
            <View style={styles.progressContainer}>
              <View style={styles.trackLine}>
                <View
                  style={[
                    styles.trackFill,
                    { width: `${Math.max(6, progressRatio * 100)}%` },
                  ]}
                />
              </View>

              {/* Stepping Checkpoints */}
              <View style={styles.checkpointsRow}>
                {Array.from({ length: 6 }).map((_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.checkpointDot,
                      score >= (i + 1) * 2 && styles.checkpointDotPassed,
                    ]}
                  />
                ))}
                <Text style={styles.flagIcon}>🏁</Text>
              </View>

              {/* Running avatar on track */}
              <View
                style={[
                  styles.avatarMarker,
                  { left: `${Math.min(88, Math.max(0, progressRatio * 88))}%` },
                ]}
              >
                <Text style={styles.avatarIcon}>🏃‍♂️</Text>
              </View>
            </View>
          </View>
        )}

        {gameStatus !== "playing" && !endingDone && (
          <SnakeEnding testID="daily-skip-ending" won={hasWon} onDone={() => setEndingDone(true)} />
        )}

        {/* Win Screen Overlay */}
        {gameStatus === "won" && showResult && (
          <View style={styles.resultContainer}>
            <View style={styles.resultCardWin}>
              <View style={styles.resultIconOrbWin}>
                <Text style={styles.resultEmoji}>🏆</Text>
              </View>

              <Text style={styles.resultBadgeWin}>VICTORY!</Text>
              <Text style={styles.resultTitle}>Challenge Complete!</Text>
              <Text style={styles.resultDesc}>
                Great speed! You beat today&apos;s challenge.
              </Text>

              <View style={styles.resultScoreBox}>
                <Text style={styles.resultScoreValue}>{score}</Text>
                <Text style={styles.resultScoreLabel}>CORRECT ANSWERS</Text>
              </View>

              <View style={styles.rewardPill}>
                <Ionicons name="star" size={18} color="#F59E0B" />
                <Text style={styles.rewardText}>{rewardClaimed ? "Today's tokens already earned" : "+5 Tokens Earned!"}</Text>
              </View>

              <Pressable
                style={({ pressed }) => [styles.continueBtnWin, pressed && { opacity: 0.85 }]}
                onPress={claimWin}
              >
                <Text style={styles.continueBtnText}>Continue to Home →</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Loss Screen Overlay */}
        {gameStatus === "lost" && showResult && (
          <View style={styles.resultContainer}>
            <View style={styles.resultCardLoss}>
              <View style={styles.resultIconOrbLoss}>
                <Text style={styles.resultEmoji}>⏱️</Text>
              </View>

              <Text style={styles.resultBadgeLoss}>SO CLOSE!</Text>
              <Text style={styles.resultTitle}>Not This Time</Text>
              <Text style={styles.resultDesc}>
                {wrongCount >= MAX_WRONG_ALLOWED
                  ? "You got 4 questions wrong. Give it another go!"
                  : "Time ran out before you reached the target."}
              </Text>

              <View style={styles.resultScoreBox}>
                <Text style={styles.resultScoreValue}>{score}</Text>
                <Text style={styles.resultScoreLabel}>QUESTIONS SOLVED</Text>
              </View>

              <View style={styles.retryRow}>
                <Pressable
                  style={({ pressed }) => [styles.retryBtn, pressed && { opacity: 0.85 }]}
                  onPress={() => {
                    setScore(0);
                    setWrongCount(0);
                    setCombo(0);
                    setSecondsLeft(DURATION_SECONDS);
                    setGameStatus("playing");
                    setEndingDone(false);
                    setSelectedOption(null);
                    setIsAnswerCorrect(null);
                    setQuestion(createQuestion());
                  }}
                >
                  <Ionicons name="refresh" size={18} color="#FFFFFF" />
                  <Text style={styles.retryBtnText}>Try Again</Text>
                </Pressable>

                <Pressable
                  style={({ pressed }) => [styles.backHomeBtn, pressed && { opacity: 0.85 }]}
                  onPress={onBack}
                >
                  <Text style={styles.backHomeBtnText}>Back</Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#070B16",
    position: "relative",
  },
  container: {
    flex: 1,
    zIndex: 10,
    paddingHorizontal: 18,
    justifyContent: "space-between",
  },

  // Header Bar
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 10,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(18, 24, 48, 0.82)",
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
  },
  backText: {
    fontSize: 14,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  headerTitleContainer: {
    paddingVertical: 7,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: "rgba(32, 22, 16, 0.85)",
    borderWidth: 1.5,
    borderColor: "rgba(245, 158, 11, 0.45)",
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: "#FEF3C7",
    letterSpacing: 0.5,
  },
  timer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: "rgba(28, 20, 10, 0.88)",
    borderWidth: 1.5,
    borderColor: "#F59E0B",
  },
  timerText: {
    color: "#FDE68A",
    fontSize: 15,
    fontWeight: "900",
  },

  content: {
    flex: 1,
    justifyContent: "space-around",
    paddingVertical: 10,
    zIndex: 10,
  },

  // Instruction Banner
  instructionBanner: {
    alignItems: "center",
    backgroundColor: "rgba(15, 22, 42, 0.72)",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.5,
    color: "#94A3B8",
  },
  instruction: {
    marginTop: 2,
    color: "#E2E8F0",
    fontSize: 13,
    fontWeight: "700",
  },

  // Stats Row
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 6,
  },
  scoreCard: {
    backgroundColor: "rgba(35, 26, 18, 0.85)",
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "rgba(245, 158, 11, 0.5)",
    alignItems: "center",
  },
  scoreLabel: {
    fontSize: 10,
    fontWeight: "900",
    color: "#FCD34D",
    letterSpacing: 1,
  },
  score: {
    fontSize: 22,
    fontWeight: "900",
    color: "#FFFFFF",
  },
  livesCard: {
    backgroundColor: "rgba(15, 23, 42, 0.85)",
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "rgba(59, 130, 246, 0.35)",
    alignItems: "center",
  },
  livesLabel: {
    fontSize: 10,
    fontWeight: "900",
    color: "#94A3B8",
    letterSpacing: 0.8,
  },
  heartsRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 4,
  },
  heartDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  heartDotActive: {
    backgroundColor: "rgba(16, 185, 129, 0.2)",
    borderWidth: 1,
    borderColor: "#10B981",
  },
  heartDotLost: {
    backgroundColor: "rgba(239, 68, 68, 0.25)",
    borderWidth: 1,
    borderColor: "#EF4444",
  },

  // Stone Question Card
  questionCard: {
    width: "100%",
    paddingVertical: 24,
    paddingHorizontal: 18,
    borderRadius: 24,
    backgroundColor: "rgba(22, 28, 48, 0.92)",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "rgba(56, 189, 248, 0.7)",
    shadowColor: "#38BDF8",
    shadowOpacity: 0.4,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  question: {
    fontSize: 34,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: 1,
    textShadowColor: "rgba(0, 0, 0, 0.8)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },

  // Stone Options (2x2 Grid)
  options: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12,
  },
  option: {
    width: "48%",
    minHeight: 64,
    borderRadius: 18,
    backgroundColor: "rgba(26, 34, 56, 0.92)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(96, 165, 250, 0.4)",
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  optionPressed: {
    transform: [{ scale: 0.96 }],
  },
  optionCorrect: {
    backgroundColor: "rgba(6, 95, 70, 0.94)",
    borderColor: "#10B981",
    shadowColor: "#10B981",
    shadowOpacity: 0.6,
  },
  optionWrong: {
    backgroundColor: "rgba(153, 27, 27, 0.94)",
    borderColor: "#EF4444",
    shadowColor: "#EF4444",
    shadowOpacity: 0.6,
  },
  optionText: {
    fontSize: 26,
    fontWeight: "900",
    color: "#F8FAFC",
  },
  optionTextActive: {
    color: "#FFFFFF",
  },

  // Milestone Progress Bar
  progressContainer: {
    width: "100%",
    height: 36,
    justifyContent: "center",
    position: "relative",
    marginTop: 4,
  },
  trackLine: {
    height: 8,
    backgroundColor: "rgba(30, 41, 59, 0.85)",
    borderRadius: 99,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  trackFill: {
    height: "100%",
    backgroundColor: "#38BDF8",
    borderRadius: 99,
  },
  checkpointsRow: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
  },
  checkpointDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "rgba(71, 85, 105, 0.9)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  checkpointDotPassed: {
    backgroundColor: "#38BDF8",
    borderColor: "#FFFFFF",
  },
  flagIcon: {
    fontSize: 16,
  },
  avatarMarker: {
    position: "absolute",
    top: -2,
    zIndex: 20,
  },
  avatarIcon: {
    fontSize: 22,
  },

  // Win / Loss Overlays
  resultContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(5, 8, 18, 0.82)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    zIndex: 100,
  },
  resultCardWin: {
    width: "100%",
    maxWidth: 380,
    borderRadius: 28,
    backgroundColor: "rgba(16, 24, 48, 0.95)",
    borderWidth: 2,
    borderColor: "#F59E0B",
    padding: 24,
    alignItems: "center",
    shadowColor: "#F59E0B",
    shadowOpacity: 0.4,
    shadowRadius: 24,
    elevation: 12,
  },
  resultCardLoss: {
    width: "100%",
    maxWidth: 380,
    borderRadius: 28,
    backgroundColor: "rgba(24, 16, 24, 0.95)",
    borderWidth: 2,
    borderColor: "#EF4444",
    padding: 24,
    alignItems: "center",
    shadowColor: "#EF4444",
    shadowOpacity: 0.4,
    shadowRadius: 24,
    elevation: 12,
  },
  resultIconOrbWin: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "rgba(245, 158, 11, 0.2)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#F59E0B",
  },
  resultIconOrbLoss: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "rgba(239, 68, 68, 0.2)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#EF4444",
  },
  resultEmoji: {
    fontSize: 32,
  },
  resultBadgeWin: {
    marginTop: 12,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 2,
    color: "#FBBF24",
  },
  resultBadgeLoss: {
    marginTop: 12,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 2,
    color: "#F87171",
  },
  resultTitle: {
    marginTop: 4,
    fontSize: 24,
    fontWeight: "900",
    color: "#FFFFFF",
    textAlign: "center",
  },
  resultDesc: {
    marginTop: 6,
    fontSize: 13,
    color: "#94A3B8",
    textAlign: "center",
    lineHeight: 18,
  },
  resultScoreBox: {
    marginTop: 18,
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 18,
    backgroundColor: "rgba(10, 14, 28, 0.8)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    alignItems: "center",
  },
  resultScoreValue: {
    fontSize: 38,
    fontWeight: "900",
    color: "#FFFFFF",
  },
  resultScoreLabel: {
    fontSize: 10,
    fontWeight: "900",
    color: "#64748B",
    letterSpacing: 1.2,
    marginTop: 2,
  },
  rewardPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 14,
    backgroundColor: "rgba(245, 158, 11, 0.15)",
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#F59E0B",
  },
  rewardText: {
    color: "#FCD34D",
    fontSize: 13,
    fontWeight: "900",
  },
  continueBtnWin: {
    marginTop: 20,
    width: "100%",
    paddingVertical: 14,
    borderRadius: 18,
    backgroundColor: "#F59E0B",
    alignItems: "center",
    justifyContent: "center",
  },
  continueBtnText: {
    color: "#1E1B4B",
    fontSize: 15,
    fontWeight: "900",
  },
  retryRow: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
    marginTop: 20,
  },
  retryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 13,
    borderRadius: 18,
    backgroundColor: "#EF4444",
  },
  retryBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
  },
  backHomeBtn: {
    paddingVertical: 13,
    paddingHorizontal: 20,
    borderRadius: 18,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  backHomeBtnText: {
    color: "#E2E8F0",
    fontSize: 14,
    fontWeight: "800",
  },
});