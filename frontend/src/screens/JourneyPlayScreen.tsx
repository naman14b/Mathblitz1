/**
 * FunGanit Kingdom - Journey Play Screen
 * Features 3-Lives mechanic, competitive timers, and "Watch Ad to Revive (+30s & +1 Life)" second chance recovery.
 */

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Modal,
  ActivityIndicator,
} from "react-native";
import { Image as ExpoImage } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "@/src/utils/haptics";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { JourneyLevelDef, JourneyQuestion, LevelResultData, JourneyAnswerRecord } from "../game/journey/types";
import { getPlayerId } from "@/src/game/playerId";
import { getLevelDef, getWorldForLevel } from "../game/journey/worlds";
import { JourneyQuestionEngine } from "../game/journey/questionEngine";
import { submitLocalLevelResult } from "../game/journey/storage";
import { JourneyLevelCompleteModal } from "./JourneyLevelCompleteModal";
import { ComboCelebration } from "@/src/components/ComboCelebration";
import { GameBackGuard } from "@/src/components/GameBackGuard";
import { recordQuestEvent } from "@/src/game/questStore";
import { playSound } from "@/src/game/sounds";
import { LocalProfile, QuestionAttempt } from "@/src/game/types";
import { getLevelImage } from "@/src/game/levelAssets";
import { REWARDED_ADS_AVAILABLE, showRewardedAd } from "@/src/services/ads";
import { elapsedMs, recordForCoach } from "@/src/game/coachRecording";

interface JourneyPlayScreenProps {
  levelId: number;
  profile: LocalProfile;
  onUpdateProfile: (updater: (prev: LocalProfile) => LocalProfile) => void;
  onBackToMap: () => void;
  onNavigateToLevel: (nextLevelId: number) => void;
}

export function JourneyPlayScreen({
  levelId,
  profile,
  onUpdateProfile,
  onBackToMap,
  onNavigateToLevel,
}: JourneyPlayScreenProps) {
  const insets = useSafeAreaInsets();
  const levelDef = getLevelDef(levelId);
  const world = getWorldForLevel(levelId);
  const isBoss = levelDef.levelType === "boss";
  const levelThemeImage = getLevelImage(levelDef.id);

  const [questions, setQuestions] = useState<JourneyQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [answerRecords, setAnswerRecords] = useState<JourneyAnswerRecord[]>([]);
  const [isAnswered, setIsAnswered] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [lives, setLives] = useState(3);
  const [timeRemaining, setTimeRemaining] = useState(levelDef.timeLimitSeconds);
  const [timeTaken, setTimeTaken] = useState(0);
  const [isGameOver, setIsGameOver] = useState(false);
  const [resultData, setResultData] = useState<LevelResultData | null>(null);
  const [bossDialogue, setBossDialogue] = useState(
    isBoss && levelDef.boss ? levelDef.boss.introDialogue : ""
  );

  // Revive & Ad Watch state
  const [showReviveModal, setShowReviveModal] = useState(false);
  const [reviveReason, setReviveReason] = useState<"timeout" | "lives">("timeout");
  const [isLoadingAd, setIsLoadingAd] = useState(false);
  const [hasUsedRevive, setHasUsedRevive] = useState(false);

  // Synchronized refs to eliminate race conditions and stale closures
  const correctCountRef = useRef(0);
  const scoreRef = useRef(0);
  const timeTakenRef = useRef(0);
  const comboRef = useRef(0);
  const livesRef = useRef(3);
  const isGameOverRef = useRef(false);
  const hasUsedReviveRef = useRef(false);

  // Answers for the Coach, saved when the level ends
  const attemptsRef = useRef<QuestionAttempt[]>([]);
  const questionStartedRef = useRef(0);
  useEffect(() => {
    questionStartedRef.current = Date.now();
  }, [currentIndex, questions]);

  // Boss health tracker
  const [bossHealth, setBossHealth] = useState(levelDef.questionCount);

  const timerRef = useRef<any>(null);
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
      if (timerRef.current) clearInterval(timerRef.current);
      timeoutsRef.current.forEach(clearTimeout);
      timeoutsRef.current = [];
    };
  }, []);

  const handleRestartLevel = useCallback(() => {
    const generated = JourneyQuestionEngine.generateQuestionsForLevel(levelId);
    setQuestions(generated);
    setCurrentIndex(0);
    setCorrectCount(0);
    setScore(0);
    setCombo(0);
    setLives(3);
    setTimeRemaining(levelDef.timeLimitSeconds);
    setTimeTaken(0);
    setIsGameOver(false);
    setResultData(null);
    setSelectedChoiceId(null);
    setAnswerRecords([]);
    setIsAnswered(false);
    setBossHealth(generated.length);
    setShowReviveModal(false);
    setIsLoadingAd(false);
    setHasUsedRevive(false);

    attemptsRef.current = [];
    correctCountRef.current = 0;
    scoreRef.current = 0;
    timeTakenRef.current = 0;
    comboRef.current = 0;
    livesRef.current = 3;
    isGameOverRef.current = false;
    hasUsedReviveRef.current = false;
  }, [levelId, levelDef.timeLimitSeconds]);

  // Initialize questions on level change
  useEffect(() => {
    handleRestartLevel();
  }, [levelId, handleRestartLevel]);

  const handleFinishLevel = useCallback(
    async (finalCorrect?: number, finalScore?: number, finalTime?: number) => {
      if (isGameOverRef.current) return;
      isGameOverRef.current = true;
      setIsGameOver(true);
      setShowReviveModal(false);
      setIsLoadingAd(false);
      if (timerRef.current) clearInterval(timerRef.current);
      recordForCoach(profile, attemptsRef.current, "kingdom");
      attemptsRef.current = [];

      const resolvedCorrect = typeof finalCorrect === "number" ? finalCorrect : correctCountRef.current;
      const resolvedScore = typeof finalScore === "number" ? finalScore : scoreRef.current;
      const resolvedTime = typeof finalTime === "number" ? finalTime : timeTakenRef.current;

      try {
        const playerId = getPlayerId();
        const { resultData: res, xpDelta, tokensDelta } = await submitLocalLevelResult(playerId, {
          levelId,
          score: resolvedScore,
          correctAnswers: resolvedCorrect,
          totalQuestions: questions.length,
          timeTakenSeconds: resolvedTime,
        });

        setResultData(res);
        if (res.completed) void recordQuestEvent({ type: "kingdom" });

        // Apply tokens and XP delta to profile
        if (xpDelta > 0 || tokensDelta > 0) {
          onUpdateProfile((prev) => ({
            ...prev,
            totalXp: (Number.isFinite(prev.totalXp) ? prev.totalXp : 0) + (Number.isFinite(xpDelta) ? xpDelta : 0),
            tokens: (Number.isFinite(prev.tokens) ? prev.tokens : 0) + (Number.isFinite(tokensDelta) ? tokensDelta : 0),
          }));
        }
      } catch (err) {
        console.error("[JourneyPlayScreen] Error in handleFinishLevel:", err);
        setResultData({
          levelId,
          worldId: world.id,
          completed: true,
          score: resolvedScore,
          stars: 1,
          correctAnswers: resolvedCorrect,
          totalQuestions: questions.length || 5,
          timeTakenSeconds: resolvedTime,
          accuracy: questions.length > 0 ? resolvedCorrect / questions.length : 1,
          isReplay: false,
          isNewBestScore: false,
          isNewBestTime: false,
          isFirstCompletion: false,
          unlockedNextLevel: true,
          unlockedNextWorld: false,
          xpEarned: 50,
          tokensEarned: 5,
        });
      }
    },
    [profile, levelId, world.id, questions.length, onUpdateProfile]
  );

  // Trigger Revive Modal or Level End
  const handleTriggerDefeatOrRevive = useCallback(
    (reason: "timeout" | "lives") => {
      if (timerRef.current) clearInterval(timerRef.current);

      if (!hasUsedReviveRef.current && REWARDED_ADS_AVAILABLE) {
        setReviveReason(reason);
        setShowReviveModal(true);
      } else {
        handleFinishLevel();
      }
    },
    [handleFinishLevel]
  );

  // Main countdown timer
  useEffect(() => {
    if (isGameOver || showReviveModal || isLoadingAd || questions.length === 0) return;

    timerRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          handleTriggerDefeatOrRevive("timeout");
          return 0;
        }
        return prev - 1;
      });
      setTimeTaken((prev) => {
        const next = prev + 1;
        timeTakenRef.current = next;
        return next;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isGameOver, showReviveModal, isLoadingAd, questions.length, handleTriggerDefeatOrRevive]);

  // Handle Watch Ad to Continue with +30 Seconds
  const handleStartWatchAd = async () => {
    if (isLoadingAd || hasUsedReviveRef.current) return;
    setIsLoadingAd(true);

    try {
      let rewardEarned = false;
      const success = await showRewardedAd(() => {
        rewardEarned = true;
      });

      if (success && rewardEarned) {
        // Anti-abuse: Allowed only ONCE per level attempt
        hasUsedReviveRef.current = true;
        setHasUsedRevive(true);
        setShowReviveModal(false);

        // Exactly 30 additional seconds
        setTimeRemaining((prev) => prev + 30);

        // If level failed from running out of lives, grant 1 life buffer back so player can continue
        if (livesRef.current <= 0) {
          livesRef.current = 1;
          setLives(1);
        }

        setIsAnswered(false);
        setSelectedChoiceId(null);
        playSound("levelup");
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      } else {
        // If player closes, skips, fails to load, fails to show, or no EARNED_REWARD:
        // Give NO extra time, do NOT resume the level, leave failure state intact.
      }
    } catch (err) {
      console.log("[Kingdom] Rewarded ad continue exception:", err);
    } finally {
      setIsLoadingAd(false);
    }
  };

  const currentQ = questions[currentIndex];

  const handleSelectChoice = (choiceId: string, choiceValue: string | number) => {
    if (isAnswered || isGameOver || showReviveModal || isLoadingAd || !currentQ) return;

    setSelectedChoiceId(choiceId);
    setIsAnswered(true);

    const isCorrect = String(choiceValue) === String(currentQ.correctAnswer);
    const chosenChoice = currentQ.choices.find((c) => c.id === choiceId);
    setAnswerRecords((prev) => [
      ...prev,
      {
        questionId: currentQ.id,
        prompt: currentQ.prompt,
        choices: currentQ.choices,
        correctAnswer: currentQ.correctAnswer,
        explanation: currentQ.explanation,
        selectedChoiceId: choiceId,
        selectedValue: choiceValue,
        selectedLabel: chosenChoice?.label ?? String(choiceValue),
        isCorrect,
      },
    ]);

    attemptsRef.current.push({
      prompt: currentQ.prompt,
      player_answer: chosenChoice?.label ?? String(choiceValue),
      correct_answer: currentQ.choices.find((c) => String(c.value) === String(currentQ.correctAnswer))?.label ?? String(currentQ.correctAnswer),
      is_correct: isCorrect,
      topic: currentQ.concept,
      subtopic: currentQ.subtopic,
      difficulty: currentQ.cognitiveLoadScore,
      response_time_ms: elapsedMs(questionStartedRef.current),
      game_mode: "kingdom",
      timestamp: new Date().toISOString(),
    });

    let nextCorrect = correctCountRef.current;
    let nextScore = scoreRef.current;
    let nextCombo = comboRef.current;

    if (isCorrect) {
      playSound("correct");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      nextCorrect += 1;
      nextCombo += 1;
      const pointsEarned = 100 + nextCombo * 20;
      nextScore += pointsEarned;

      correctCountRef.current = nextCorrect;
      comboRef.current = nextCombo;
      scoreRef.current = nextScore;

      setCorrectCount(nextCorrect);
      setCombo(nextCombo);
      setScore(nextScore);

      if (isBoss) {
        setBossHealth((bh) => Math.max(0, bh - 1));
        setBossDialogue("Arrgh! That calculation was sharp!");
      }

      // Move to next question after delay
      scheduleTimeout(() => {
        if (currentIndex + 1 < questions.length) {
          setCurrentIndex((i) => i + 1);
          setSelectedChoiceId(null);
          setIsAnswered(false);
        } else {
          handleFinishLevel(nextCorrect, nextScore, timeTakenRef.current);
        }
      }, 700);
    } else {
      playSound("wrong");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      nextCombo = 0;
      comboRef.current = 0;
      setCombo(0);

      const nextLives = Math.max(0, livesRef.current - 1);
      livesRef.current = nextLives;
      setLives(nextLives);

      if (isBoss) {
        setBossDialogue("Ha! The Guardian's math remains unyielding!");
      }

      if (nextLives <= 0) {
        scheduleTimeout(() => {
          handleTriggerDefeatOrRevive("lives");
        }, 600);
      } else {
        // Move to next question after short delay
        scheduleTimeout(() => {
          if (currentIndex + 1 < questions.length) {
            setCurrentIndex((i) => i + 1);
            setSelectedChoiceId(null);
            setIsAnswered(false);
          } else {
            handleFinishLevel(nextCorrect, nextScore, timeTakenRef.current);
          }
        }, 700);
      }
    }
  };

  if (!currentQ && !isGameOver) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <Text style={styles.loadingText}>Loading Kingdom Level...</Text>
      </View>
    );
  }

  const progressPercent = questions.length > 0 ? ((currentIndex + 1) / questions.length) * 100 : 0;
  const timePercent = (timeRemaining / levelDef.timeLimitSeconds) * 100;

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <GameBackGuard onLeave={onBackToMap} onBackWhenOver={isGameOver || showReviveModal ? onBackToMap : undefined} />
      <ComboCelebration combo={combo} />
      {/* Level Theme Artwork Background */}
      <ExpoImage
        source={levelThemeImage}
        style={styles.backgroundImage}
        contentFit="cover"
        cachePolicy="memory-disk"
      />
      <View style={styles.darkBackdropOverlay} />

      {/* Top Header */}
      <View style={styles.header}>
        <Pressable onPress={onBackToMap} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#F8FAFC" />
        </Pressable>

        <View style={styles.levelInfo}>
          <Text style={styles.realmLabel}>{world.name.toUpperCase()}</Text>
          <Text style={styles.levelTitleText}>Level {levelDef.id}: {levelDef.title}</Text>
        </View>

        {/* Lives & Score Group */}
        <View style={styles.headerRightGroup}>
          {/* 3 Lives Hearts */}
          <View style={styles.livesBadge}>
            {[1, 2, 3].map((heartIndex) => (
              <Text
                key={heartIndex}
                style={[
                  styles.heartIcon,
                  heartIndex > lives && styles.heartLost,
                ]}
              >
                {heartIndex <= lives ? "❤️" : "🖤"}
              </Text>
            ))}
          </View>

          <View style={styles.scoreBadge}>
            <Text style={styles.scoreLabel}>SCORE</Text>
            <Text style={styles.scoreValue}>{score}</Text>
          </View>
        </View>
      </View>

      {/* Timer Bar */}
      <View style={styles.timerTrack}>
        <View
          style={[
            styles.timerFill,
            {
              width: `${Math.min(100, Math.max(0, timePercent))}%`,
              backgroundColor: timeRemaining < 10 ? "#EF4444" : "#F59E0B",
            },
          ]}
        />
      </View>

      {/* Boss Encounter Header Card (if boss level) */}
      {isBoss && levelDef.boss && (
        <View style={styles.bossCard}>
          <View style={styles.bossAvatarBubble}>
            <Text style={styles.bossAvatarText}>{levelDef.boss.avatar}</Text>
          </View>
          <View style={styles.bossInfoCol}>
            <View style={styles.bossNameRow}>
              <Text style={styles.bossName}>{levelDef.boss.name}</Text>
              <Text style={styles.bossHealthText}>Resolve: {bossHealth}/{questions.length}</Text>
            </View>
            <Text style={styles.bossDialogueText} numberOfLines={2}>
              &ldquo;{bossDialogue}&rdquo;
            </Text>
          </View>
        </View>
      )}

      {/* Progress & Combo */}
      <View style={styles.subHeaderRow}>
        <Text style={styles.questionIndexText}>
          Question {currentIndex + 1} of {questions.length}
        </Text>
        {combo > 1 && (
          <View style={styles.comboPill}>
            <Text style={styles.comboText}>🔥 {combo}x COMBO</Text>
          </View>
        )}
      </View>

      {/* Question Card */}
      <View style={styles.questionCard}>
        <Text style={styles.questionPrompt}>{currentQ?.prompt}</Text>
        {currentQ?.explanation && isAnswered && (
          <Text style={styles.hintText}>{currentQ.explanation}</Text>
        )}
      </View>

      {/* Choices Grid */}
      <View style={styles.choicesGrid}>
        {currentQ?.choices.map((choice) => {
          const isSelected = selectedChoiceId === choice.id;
          const isCorrectChoice = String(choice.value) === String(currentQ.correctAnswer);

          let btnBg = "rgba(30, 41, 59, 0.92)";
          let btnBorder = "rgba(71, 85, 105, 0.6)";

          if (isAnswered) {
            if (isCorrectChoice) {
              btnBg = "rgba(16, 185, 129, 0.95)";
              btnBorder = "#34D399";
            } else if (isSelected) {
              btnBg = "rgba(239, 68, 68, 0.95)";
              btnBorder = "#F87171";
            }
          } else if (isSelected) {
            btnBg = "#3B82F6";
            btnBorder = "#60A5FA";
          }

          return (
            <Pressable
              key={choice.id}
              disabled={isAnswered}
              onPress={() => handleSelectChoice(choice.id, choice.value)}
              style={({ pressed }) => [
                styles.choiceBtn,
                {
                  backgroundColor: btnBg,
                  borderColor: btnBorder,
                  transform: [{ scale: pressed && !isAnswered ? 0.97 : 1 }],
                },
              ]}
            >
              <Text style={styles.choiceText}>{choice.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* Bottom Progress Tracker */}
      <View style={styles.bottomBar}>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
        </View>
      </View>

      {/* Second Chance Revive Modal (+30s) */}
      <Modal
        visible={showReviveModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isLoadingAd) handleFinishLevel();
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.reviveCard}>
            <Text style={styles.reviveEmoji}>
              {reviveReason === "timeout" ? "⏳" : "💔"}
            </Text>
            <Text style={styles.reviveTitle}>
              {reviveReason === "timeout" ? "OUT OF TIME!" : "NO LIVES REMAINING!"}
            </Text>
            <Text style={styles.reviveSubtitle}>
              Need another chance?{"\n"}Watch an ad to get +30 seconds
            </Text>

            <View style={styles.rewardBanner}>
              <Text style={styles.rewardBannerText}>🎁 REWARD: +30 SECONDS</Text>
            </View>

            <Pressable
              onPress={handleStartWatchAd}
              disabled={isLoadingAd}
              style={({ pressed }) => [
                styles.watchAdBtn,
                isLoadingAd && { opacity: 0.6 },
                pressed && { opacity: 0.85 },
              ]}
            >
              {isLoadingAd ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="play-circle" size={22} color="#FFFFFF" />
                  <Text style={styles.watchAdBtnText}>Watch Ad +30s</Text>
                </>
              )}
            </Pressable>

            <Pressable
              onPress={() => {
                setShowReviveModal(false);
                handleFinishLevel();
              }}
              disabled={isLoadingAd}
              style={styles.giveUpBtn}
            >
              <Text style={styles.giveUpBtnText}>Give Up</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Victory / Defeat Modal with Defensive Boundary */}
      {isGameOver && resultData !== null && (
        <JourneyLevelCompleteModalBoundary
          levelId={levelId}
          onNextLevel={() => onNavigateToLevel(levelId + 1)}
          onReplay={handleRestartLevel}
          onBackToMap={onBackToMap}
        >
          <JourneyLevelCompleteModal
            visible={isGameOver && resultData !== null}
            result={resultData}
            questions={questions}
            answerRecords={answerRecords}
            onNextLevel={() => onNavigateToLevel(levelId + 1)}
            onReplay={handleRestartLevel}
            onBackToMap={onBackToMap}
          />
        </JourneyLevelCompleteModalBoundary>
      )}
    </View>
  );
}

interface ModalBoundaryProps {
  children: React.ReactNode;
  levelId: number;
  onNextLevel: () => void;
  onReplay: () => void;
  onBackToMap: () => void;
}

interface ModalBoundaryState {
  hasError: boolean;
}

class JourneyLevelCompleteModalBoundary extends React.Component<ModalBoundaryProps, ModalBoundaryState> {
  state: ModalBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ModalBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error("[JourneyLevelCompleteModalBoundary] Render error caught:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <Modal visible transparent animationType="fade" onRequestClose={this.props.onBackToMap}>
          <View style={fallbackModalStyles.backdrop}>
            <View style={fallbackModalStyles.card}>
              <Text style={fallbackModalStyles.emoji}>🏆</Text>
              <Text style={fallbackModalStyles.title}>LEVEL COMPLETE!</Text>
              <Text style={fallbackModalStyles.subtitle}>Level {this.props.levelId}</Text>
              <View style={fallbackModalStyles.actions}>
                <Pressable onPress={this.props.onBackToMap} style={fallbackModalStyles.secondaryBtn}>
                  <Text style={fallbackModalStyles.secondaryBtnText}>Map</Text>
                </Pressable>
                <Pressable onPress={this.props.onReplay} style={fallbackModalStyles.secondaryBtn}>
                  <Text style={fallbackModalStyles.secondaryBtnText}>Play Again</Text>
                </Pressable>
                <Pressable onPress={this.props.onNextLevel} style={fallbackModalStyles.primaryBtn}>
                  <Text style={fallbackModalStyles.primaryBtnText}>Next Level</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      );
    }
    return this.props.children;
  }
}

const fallbackModalStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: "#1E293B",
    borderColor: "#334155",
    borderWidth: 2,
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  emoji: {
    fontSize: 48,
  },
  title: {
    color: "#F8FAFC",
    fontSize: 20,
    fontWeight: "800",
  },
  subtitle: {
    color: "#94A3B8",
    fontSize: 14,
    fontWeight: "600",
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
    width: "100%",
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: "#334155",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  secondaryBtnText: {
    color: "#F8FAFC",
    fontSize: 13,
    fontWeight: "700",
  },
  primaryBtn: {
    flex: 1.4,
    backgroundColor: "#F59E0B",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#022C22",
    justifyContent: "space-between",
  },
  backgroundImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
    opacity: 0.92,
  },
  darkBackdropOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(15, 23, 42, 0.58)",
  },
  loadingText: {
    color: "#94A3B8",
    fontSize: 16,
    textAlign: "center",
    marginTop: 40,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    zIndex: 2,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(15, 23, 42, 0.8)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  levelInfo: {
    alignItems: "center",
  },
  realmLabel: {
    color: "#F59E0B",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.5,
  },
  levelTitleText: {
    color: "#F8FAFC",
    fontSize: 15,
    fontWeight: "800",
  },
  headerRightGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  livesBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(15, 23, 42, 0.8)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.3)",
    gap: 2,
  },
  heartIcon: {
    fontSize: 12,
  },
  heartLost: {
    opacity: 0.3,
  },
  scoreBadge: {
    backgroundColor: "rgba(15, 23, 42, 0.8)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  scoreLabel: {
    color: "#94A3B8",
    fontSize: 9,
    fontWeight: "800",
  },
  scoreValue: {
    color: "#FBBF24",
    fontSize: 14,
    fontWeight: "900",
  },
  timerTrack: {
    height: 5,
    backgroundColor: "rgba(30, 41, 59, 0.8)",
    width: "100%",
  },
  timerFill: {
    height: "100%",
    borderRadius: 2.5,
  },
  bossCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(30, 41, 59, 0.9)",
    marginHorizontal: 16,
    marginTop: 8,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#F59E0B",
  },
  bossAvatarBubble: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#0F172A",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  bossAvatarText: {
    fontSize: 26,
  },
  bossInfoCol: {
    flex: 1,
  },
  bossNameRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  bossName: {
    color: "#F59E0B",
    fontSize: 14,
    fontWeight: "900",
  },
  bossHealthText: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "700",
  },
  bossDialogueText: {
    color: "#E2E8F0",
    fontSize: 12,
    fontStyle: "italic",
    marginTop: 3,
  },
  subHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    marginTop: 10,
    zIndex: 2,
  },
  questionIndexText: {
    color: "#94A3B8",
    fontSize: 13,
    fontWeight: "700",
  },
  comboPill: {
    backgroundColor: "rgba(245, 158, 11, 0.2)",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#F59E0B",
  },
  comboText: {
    color: "#FBBF24",
    fontSize: 12,
    fontWeight: "900",
  },
  questionCard: {
    backgroundColor: "rgba(15, 23, 42, 0.92)",
    marginHorizontal: 16,
    paddingVertical: 28,
    paddingHorizontal: 20,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 2,
  },
  questionPrompt: {
    color: "#F8FAFC",
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
    lineHeight: 30,
  },
  hintText: {
    color: "#34D399",
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
    marginTop: 10,
  },
  choicesGrid: {
    paddingHorizontal: 16,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12,
    zIndex: 2,
  },
  choiceBtn: {
    width: "48%",
    paddingVertical: 18,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
  choiceText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
  },
  bottomBar: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    zIndex: 2,
  },
  progressTrack: {
    height: 8,
    backgroundColor: "rgba(30, 41, 59, 0.9)",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#10B981",
    borderRadius: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  reviveCard: {
    backgroundColor: "#0F172A",
    borderColor: "#F59E0B",
    borderWidth: 2,
    borderRadius: 24,
    padding: 24,
    width: "100%",
    maxWidth: 360,
    alignItems: "center",
    shadowColor: "#F59E0B",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 16,
  },
  reviveEmoji: {
    fontSize: 48,
    marginBottom: 8,
  },
  reviveTitle: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 1,
    textAlign: "center",
  },
  reviveSubtitle: {
    color: "#94A3B8",
    fontSize: 13,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 18,
  },
  rewardBanner: {
    backgroundColor: "rgba(16, 185, 129, 0.15)",
    borderColor: "#10B981",
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 16,
    marginBottom: 20,
  },
  rewardBannerText: {
    color: "#34D399",
    fontSize: 12,
    fontWeight: "800",
    textAlign: "center",
  },
  watchAdBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#10B981",
    width: "100%",
    paddingVertical: 14,
    borderRadius: 16,
    shadowColor: "#10B981",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  watchAdBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  giveUpBtn: {
    paddingVertical: 12,
    marginTop: 8,
  },
  giveUpBtnText: {
    color: "#64748B",
    fontSize: 14,
    fontWeight: "700",
  },
});
