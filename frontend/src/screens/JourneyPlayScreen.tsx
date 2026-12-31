/**
 * FunGanit Kingdom - one level: hearts, clock, helpers and the round's result.
 * What the player does in the level is in the boards, in game/journey/play.
 */

import React, { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "@/src/utils/haptics";
import { ComboCelebration } from "@/src/components/ComboCelebration";
import { GameBackGuard } from "@/src/components/GameBackGuard";
import { elapsedMs, recordForCoach } from "@/src/game/coachRecording";
import { useCollection } from "@/src/game/collectionStore";
import { getPlayerId } from "@/src/game/playerId";
import { recordQuestEvent } from "@/src/game/questStore";
import { playSound } from "@/src/game/sounds";
import { LocalProfile, QuestionAttempt } from "@/src/game/types";
import { REWARDED_ADS_AVAILABLE, showInterstitialAd, showRewardedAd } from "@/src/services/ads";
import { CARD_EDGE, GOLD, INK, PLAY, PLAY_EDGE, RED, SOFT_INK } from "../game/journey/components/kingdomStyle";
import { SceneBackground } from "../game/journey/components/SceneBackground";
import { HelperId } from "../game/journey/kingdomRules";
import { MODE_INFO, playsToGoal, scoreRound } from "../game/journey/levelModes";
import { CatchBoard } from "../game/journey/play/CatchBoard";
import { HelperBar } from "../game/journey/play/HelperBar";
import { MatchBoard } from "../game/journey/play/MatchBoard";
import { PopBoard } from "../game/journey/play/PopBoard";
import { QuizBoard } from "../game/journey/play/QuizBoard";
import { questionsFor } from "../game/journey/levelQuestions";
import { submitLocalLevelResult } from "../game/journey/storage";
import { JourneyAnswerRecord, JourneyQuestion, LevelResultData } from "../game/journey/types";
import { getLevelDef, getWorldForLevel } from "../game/journey/worlds";
import { JourneyLevelCompleteModal } from "./JourneyLevelCompleteModal";

const HEARTS = 3;
const REVIVE_SECONDS = 30;
const FREEZE_SECONDS = 8;

interface JourneyPlayScreenProps {
  levelId: number;
  profile: LocalProfile;
  onUpdateProfile: (updater: (prev: LocalProfile) => LocalProfile) => void;
  onBackToMap: () => void;
  onNavigateToLevel: (nextLevelId: number) => void;
}

/** Plays a level. Each try is a new Round, so that nothing is left over from the last one. */
export function JourneyPlayScreen(props: JourneyPlayScreenProps) {
  const [attempt, setAttempt] = useState(1);
  return <Round key={`${props.levelId}-${attempt}`} {...props} onReplay={() => setAttempt((n) => n + 1)} />;
}

type Play = { right: number; mistakes: number; hearts: number; score: number; combo: number };
type PlayAction = { type: "answer"; isRight: boolean } | { type: "heart" };

function play(state: Play, action: PlayAction): Play {
  if (action.type === "heart") return { ...state, hearts: Math.min(HEARTS, state.hearts + 1) };
  if (!action.isRight) return { ...state, mistakes: state.mistakes + 1, hearts: Math.max(0, state.hearts - 1), combo: 0 };
  const combo = state.combo + 1;
  return { ...state, right: state.right + 1, combo, score: state.score + 100 + combo * 20 };
}

type Clock = { left: number; taken: number; frozen: number };
type ClockAction = "tick" | "freeze" | "revive";

function runClock(clock: Clock, action: ClockAction): Clock {
  if (action === "freeze") return { ...clock, frozen: FREEZE_SECONDS };
  if (action === "revive") return { ...clock, left: clock.left + REVIVE_SECONDS };
  if (clock.frozen > 0) return { ...clock, frozen: clock.frozen - 1 };
  return { ...clock, left: Math.max(0, clock.left - 1), taken: clock.taken + 1 };
}

function Round({ levelId, profile, onUpdateProfile, onBackToMap, onNavigateToLevel, onReplay }: JourneyPlayScreenProps & { onReplay: () => void }) {
  const insets = useSafeAreaInsets();
  const level = getLevelDef(levelId);
  const mode = level.mode ?? "quiz";
  const world = getWorldForLevel(levelId);
  const { pet } = useCollection();
  const [petXpBefore] = useState(pet.xp);

  const [questions] = useState(() => questionsFor(level));
  const goal = questions.length > 0 ? questions.length : level.questionCount;
  const [round, dispatch] = useReducer(play, { right: 0, mistakes: 0, hearts: HEARTS, score: 0, combo: 0 });
  const [clock, tick] = useReducer(runClock, { left: level.timeLimitSeconds, taken: 0, frozen: 0 });
  const [stage, setStage] = useState<"playing" | "revive" | "over">("playing");
  const [reviveReason, setReviveReason] = useState<"time" | "hearts">("time");
  const [hasRevived, setHasRevived] = useState(false);
  const [isLoadingAd, setIsLoadingAd] = useState(false);
  const [isBuying, setIsBuying] = useState(false);
  const [hints, setHints] = useState(0);
  const [hintedAt, setHintedAt] = useState(-1);
  const [records, setRecords] = useState<JourneyAnswerRecord[]>([]);
  const [asked, setAsked] = useState<JourneyQuestion[]>([]);
  const [result, setResult] = useState<LevelResultData | null>(null);

  // Answers for the Coach, saved when the level ends
  const attemptsRef = useRef<QuestionAttempt[]>([]);
  const lastAnswerRef = useRef(0);
  useEffect(() => {
    lastAnswerRef.current = Date.now();
  }, []);

  const answered = round.right + round.mistakes;
  const isWon = playsToGoal(mode) && round.right >= goal;
  const isDone = isWon || (!playsToGoal(mode) && answered >= goal);
  const isLost = !isDone && (round.hearts === 0 || clock.left === 0);
  const isRunning = stage === "playing" && !isDone && !isLost && !isBuying;

  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => tick("tick"), 1000);
    return () => clearInterval(timer);
  }, [isRunning]);

  const isFinishingRef = useRef(false);
  const taken = clock.taken;
  const finish = useCallback(async () => {
    if (isFinishingRef.current) return;
    isFinishingRef.current = true;
    setStage("over");
    recordForCoach(profile, attemptsRef.current, "kingdom");
    attemptsRef.current = [];

    const { correct, total } = scoreRound(mode, goal, round.right, round.mistakes);
    try {
      const { resultData, xpDelta, tokensDelta } = await submitLocalLevelResult(getPlayerId(), {
        levelId,
        score: round.score,
        correctAnswers: correct,
        totalQuestions: total,
        timeTakenSeconds: taken,
      });
      if (resultData.completed) void recordQuestEvent({ type: "kingdom" });
      if (xpDelta > 0 || tokensDelta > 0) {
        onUpdateProfile((prev) => ({
          ...prev,
          totalXp: (Number.isFinite(prev.totalXp) ? prev.totalXp : 0) + (Number.isFinite(xpDelta) ? xpDelta : 0),
          tokens: (Number.isFinite(prev.tokens) ? prev.tokens : 0) + (Number.isFinite(tokensDelta) ? tokensDelta : 0),
        }));
      }
      await showInterstitialAd();
      setResult(resultData);
    } catch (err) {
      console.error("[JourneyPlayScreen] Could not save the result:", err);
      onBackToMap();
    }
  }, [profile, mode, goal, round, taken, levelId, onUpdateProfile, onBackToMap, setStage, setResult]);

  // The round ends a moment after the last answer, so that its effect can be seen
  const endRef = useRef<() => void>(() => {});
  useEffect(() => {
    endRef.current = () => {
      if (isLost && !hasRevived && REWARDED_ADS_AVAILABLE) {
        setReviveReason(round.hearts === 0 ? "hearts" : "time");
        setStage("revive");
      } else {
        void finish();
      }
    };
  });
  useEffect(() => {
    if (stage !== "playing" || !(isDone || isLost)) return;
    const timer = setTimeout(() => endRef.current(), isWon ? 1150 : 900);
    return () => clearTimeout(timer);
  }, [stage, isDone, isLost, isWon]);

  const handleAnswer = (question: JourneyQuestion, choiceId: string) => {
    if (!isRunning) return;
    const choice = question.choices.find((item) => item.id === choiceId);
    const isRight = choice !== undefined && String(choice.value) === String(question.correctAnswer);
    const rightLabel = question.choices.find((item) => String(item.value) === String(question.correctAnswer))?.label ?? String(question.correctAnswer);

    dispatch({ type: "answer", isRight });
    playSound(!isRight ? "wrong" : mode === "pop" ? "pop" : "correct");
    if (isRight) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});

    if (questions.length === 0) setAsked((all) => [...all, question]);
    // A ball that nobody caught stays "Not answered" in the review
    if (choice) {
      setRecords((all) => [
        ...all,
        {
          questionId: question.id,
          prompt: question.prompt,
          choices: question.choices,
          correctAnswer: question.correctAnswer,
          explanation: question.explanation,
          selectedChoiceId: choice.id,
          selectedValue: choice.value,
          selectedLabel: choice.label,
          isCorrect: isRight,
        },
      ]);
    }
    attemptsRef.current.push({
      prompt: question.prompt,
      player_answer: choice?.label ?? "",
      correct_answer: rightLabel,
      is_correct: isRight,
      topic: question.concept,
      subtopic: question.subtopic,
      difficulty: question.cognitiveLoadScore,
      response_time_ms: elapsedMs(lastAnswerRef.current),
      game_mode: "kingdom",
      timestamp: new Date().toISOString(),
    });
    lastAnswerRef.current = Date.now();
  };

  const useHelper = (id: HelperId) => {
    playSound("tick");
    if (id === "freeze") tick("freeze");
    if (id === "heart") dispatch({ type: "heart" });
    if (id === "hint") {
      setHints((n) => n + 1);
      setHintedAt(answered);
    }
  };

  const watchAd = async () => {
    if (isLoadingAd || hasRevived) return;
    setIsLoadingAd(true);
    try {
      let rewardEarned = false;
      const success = await showRewardedAd(() => {
        rewardEarned = true;
      });
      // Without a finished ad there is no second chance
      if (success && rewardEarned) {
        setHasRevived(true);
        tick("revive");
        if (round.hearts === 0) dispatch({ type: "heart" });
        setStage("playing");
        playSound("levelup");
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    } catch (err) {
      console.log("[Kingdom] Rewarded ad continue exception:", err);
    } finally {
      setIsLoadingAd(false);
    }
  };

  const board = { level, paused: !isRunning, hints, onAnswer: handleAnswer };
  const progress = playsToGoal(mode) ? round.right : answered;
  const isShort = clock.left <= 10 && clock.frozen === 0;

  return (
    <View style={[styles.container, { paddingTop: insets.top + 6, paddingBottom: Math.max(insets.bottom, 12) }]}>
      <GameBackGuard onLeave={onBackToMap} onBackWhenOver={stage === "playing" ? undefined : onBackToMap} />
      <SceneBackground worldNumber={world.worldNumber} moving={false} dim={0.4} />
      <ComboCelebration combo={round.combo} />

      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to the map" onPress={onBackToMap} style={styles.back}>
          <Ionicons name="arrow-back" size={22} color={INK} />
        </Pressable>
        <View style={styles.status}>
          <View style={styles.statusRow}>
            <Text style={styles.level} numberOfLines={1}>
              {MODE_INFO[mode].icon} Level {level.id}
            </Text>
            <Text style={styles.hearts} accessibilityLabel={`${round.hearts} hearts left`}>
              {[1, 2, 3].map((n) => (n <= round.hearts ? "❤️" : "🤍")).join("")}
            </Text>
            <Text testID="kingdom-clock" style={[styles.clock, isShort && styles.clockShort]}>
              {clock.frozen > 0 ? `❄️ ${clock.frozen}` : `⏱ ${clock.left}`}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.min(100, (progress / goal) * 100)}%` }]} />
            </View>
            <Text testID="kingdom-progress" style={styles.count}>
              {Math.min(progress, goal)}/{goal}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.board}>
        {mode === "pop" ? (
          <PopBoard {...board} isWon={isWon} />
        ) : mode === "match" ? (
          <MatchBoard {...board} />
        ) : mode === "catch" ? (
          <CatchBoard {...board} questions={questions} isFrozen={clock.frozen > 0} />
        ) : (
          <QuizBoard {...board} questions={questions} right={round.right} mistakes={round.mistakes} />
        )}
      </View>

      <HelperBar
        tokens={profile.tokens}
        useless={{ freeze: !isRunning || clock.frozen > 0, hint: !isRunning || hintedAt === answered, heart: !isRunning || round.hearts === HEARTS }}
        isAsking={isBuying}
        onAsking={setIsBuying}
        onUse={useHelper}
        onSpend={(tokens) => onUpdateProfile((prev) => ({ ...prev, tokens: Math.max(0, prev.tokens - tokens) }))}
      />
      {clock.frozen > 0 && <View pointerEvents="none" style={styles.ice} />}

      {/* Second chance: one rewarded ad per try */}
      <Modal visible={stage === "revive"} transparent animationType="fade" onRequestClose={() => !isLoadingAd && void finish()}>
        <View style={styles.modalBack}>
          <View style={styles.revive}>
            <Text style={styles.reviveIcon}>{reviveReason === "time" ? "⏳" : "💔"}</Text>
            <Text style={styles.reviveTitle}>{reviveReason === "time" ? "Out of time!" : "No hearts left!"}</Text>
            <Text style={styles.reviveText}>
              Watch an ad to go on with {REVIVE_SECONDS} more seconds{reviveReason === "hearts" ? " and one heart" : ""}.
            </Text>
            <Pressable accessibilityRole="button" onPress={watchAd} disabled={isLoadingAd} style={({ pressed }) => [styles.watch, (pressed || isLoadingAd) && { opacity: 0.7 }]}>
              {isLoadingAd ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Text style={styles.watchText}>▶ Watch ad: +{REVIVE_SECONDS} s</Text>}
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => void finish()} disabled={isLoadingAd} style={styles.giveUp}>
              <Text style={styles.giveUpText}>No, thanks</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {stage === "over" && result !== null && (
        <JourneyLevelCompleteModalBoundary levelId={levelId} onNextLevel={() => onNavigateToLevel(levelId + 1)} onReplay={onReplay} onBackToMap={onBackToMap}>
          <JourneyLevelCompleteModal
            visible
            result={result}
            petXpBefore={petXpBefore}
            questions={questions.length > 0 ? questions : asked}
            answerRecords={records}
            onNextLevel={() => onNavigateToLevel(levelId + 1)}
            onReplay={onReplay}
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
  container: { flex: 1, backgroundColor: "#1B1A4B" },
  header: { flexDirection: "row", alignItems: "center", gap: 9, paddingHorizontal: 12, paddingBottom: 10 },
  back: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#FFFFFF", borderBottomWidth: 3, borderBottomColor: CARD_EDGE, alignItems: "center", justifyContent: "center" },
  status: { flex: 1, backgroundColor: "#FFFFFF", borderRadius: 20, paddingHorizontal: 13, paddingVertical: 7, gap: 5 },
  statusRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  level: { flexShrink: 1, color: INK, fontSize: 15, fontWeight: "900" },
  hearts: { fontSize: 14, letterSpacing: 1 },
  clock: { minWidth: 48, color: INK, fontSize: 15, fontWeight: "900", textAlign: "right" },
  clockShort: { color: RED },
  track: { flex: 1, height: 10, borderRadius: 5, backgroundColor: "#DDE3F2", overflow: "hidden" },
  fill: { height: "100%", borderRadius: 5, backgroundColor: GOLD },
  count: { color: SOFT_INK, fontSize: 13, fontWeight: "900" },
  board: { flex: 1, gap: 8 },
  ice: { ...StyleSheet.absoluteFill, borderWidth: 9, borderColor: "rgba(190, 232, 255, 0.85)", backgroundColor: "rgba(150, 215, 255, 0.16)" },
  modalBack: { flex: 1, backgroundColor: "rgba(18, 16, 58, 0.75)", alignItems: "center", justifyContent: "center", padding: 24 },
  revive: { width: "100%", maxWidth: 340, backgroundColor: "#FFFFFF", borderRadius: 28, padding: 22, alignItems: "center", gap: 9 },
  reviveIcon: { fontSize: 52, lineHeight: 66 },
  reviveTitle: { color: INK, fontSize: 23, fontWeight: "900" },
  reviveText: { color: SOFT_INK, fontSize: 15, lineHeight: 21, fontWeight: "600", textAlign: "center" },
  watch: { alignSelf: "stretch", backgroundColor: PLAY, borderBottomWidth: 5, borderBottomColor: PLAY_EDGE, borderRadius: 18, paddingVertical: 15, alignItems: "center", marginTop: 6 },
  watchText: { color: "#FFFFFF", fontSize: 17, fontWeight: "900" },
  giveUp: { paddingVertical: 11, paddingHorizontal: 20 },
  giveUpText: { color: SOFT_INK, fontSize: 15, fontWeight: "800" },
});
