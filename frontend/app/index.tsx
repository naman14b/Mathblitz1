import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, AppState, Platform, Text, View, useColorScheme, useWindowDimensions } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AgeSelection } from "@/src/screens/AgeSelection";
import { NameEntry } from "@/src/screens/NameEntry";
import DailyChallenge from "@/src/screens/DailyChallenge";
import { SudokuHub } from "@/src/game/sudoku/SudokuHub";
import { SudokuGame } from "@/src/game/sudoku/SudokuGame";
import { MathsPuzzlesHub } from "@/src/game/mathspuzzles/MathsPuzzlesHub";
import { MathsPuzzleGame } from "@/src/game/mathspuzzles/MathsPuzzleGame";
import { isSudokuUnlocked } from "@/src/game/storage";
import { MATHS_CATALOGUE } from "@/src/game/mathspuzzles/catalogue";
import { SUDOKU_TIERS } from "@/src/game/sudoku/types";
import { ChallengeGame } from "@/src/screens/ChallengeGame";
import { isChallengePassed } from "@/src/game/challenges";
import { FRIEND_QUESTIONS } from "@/src/game/friendChallenge";
import { useInvite } from "@/src/game/friendInvite";
import { Game } from "@/src/screens/Game";
import { Home } from "@/src/screens/Home";
import { HowToPlay } from "@/src/screens/HowToPlay";
import type { SudokuDifficulty } from "@/src/game/sudoku/types";
import { Results } from "@/src/screens/Results";
import { Settings } from "@/src/screens/Settings";
import { Achievements } from "@/src/screens/Achievements";
import { ThemeStore } from "@/src/screens/ThemeStore";
import { Leaderboards } from "@/src/screens/Leaderboards";
import { ChallengeTier } from "@/src/api/types";
import { leaderboardApi } from "@/src/api/admin";
import { getPlayerId } from "@/src/game/playerId";
import { loadProfile, resetProfile, saveProfile } from "@/src/game/storage";
import { clearKingdom, loadKingdom } from "@/src/game/journey/kingdomStore";
import { getLevelDef } from "@/src/game/journey/worlds";
import { loadJourneyState, resetJourneyState, submitSpeedGateResult, syncPendingJourneySubmissions } from "@/src/game/journey/storage";
import { AchievementContext } from "@/src/game/achievements";
import { getPuzzleStars, markPlayedToday, withNewBadges } from "@/src/game/progress";
import { doubleDailyGift, openDailyGift } from "@/src/game/dailyGift";
import { requestReminderPermission, syncReminders } from "@/src/services/reminders";
import { MathBossScreen } from "@/src/screens/MathBoss";
import { FriendChallenge } from "@/src/screens/FriendChallenge";
import { PetScreen } from "@/src/screens/PetScreen";
import { ParentReport } from "@/src/screens/ParentReport";
import { REPORT_ID } from "@/src/game/shopRules";
import { Shop } from "@/src/screens/Shop";
import { useShop, useShopConnection } from "@/src/services/shopStore";
import { StickerAlbum } from "@/src/screens/StickerAlbum";
import { clearCollection, loadCollection, recordPlay, winWeekend } from "@/src/game/collectionStore";
import { AICoachScreen } from "@/src/screens/AICoachScreen";
import { JourneyMapScreen } from "@/src/screens/JourneyMapScreen";
import { JourneyPlayScreen } from "@/src/screens/JourneyPlayScreen";
import { BottomNavBar, NavTab } from "@/src/components/BottomNavBar";
import { AgeGroupId, AchievementId, ACHIEVEMENTS, AppSettings, AvatarId, AVATARS, DEFAULT_PROFILE, GameResult, LocalProfile, PremiumBadgeId, PREMIUM_BADGES, ThemeId, ThemeMode, THEMES } from "@/src/game/types";
import { ThemeContext, getThemeColors, isNightTime, makeStyles, useTheme } from "@/src/theme";
import { SurrealBackground } from "@/src/components/SurrealBackground";
import { initAdMob, updateAdMobAudienceForAge } from "@/src/services/adMobService";
import { preloadSounds, setSoundEnabled } from "@/src/game/sounds";
import { setVibrationEnabled } from "@/src/utils/haptics";
import { HubTab } from "@/src/components/HubTab";
import { clearQuests, recordQuestEvent } from "@/src/game/questStore";
import { applyStreakFreeze, applyStreakRescue, clearStreakFreeze, loadStreakFreeze } from "@/src/game/streakFreezeStore";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { localDateString } from "@/src/utils/dates";
import { showAlert } from "@/src/utils/alert";
import { useBackHandler } from "@/src/utils/useBackHandler";

type Screen =
  | "splash"
  | "name"
  | "age"
  | "home"
  | "game"
  | "results"
  | "settings"
  | "challenge"
  | "daily-challenge"
  | "howto"
  | "sudoku-hub"
  | "sudoku-game"
  | "puzzles-hub"
  | "puzzle-game"
  | "leaderboards"
  | "achievements"
  | "theme-store"
  | "math-boss"
  | "weekend-boss"
  | "friend-challenge"
  | "pet"
  | "stickers"
  | "shop"
  | "parent-report"
  | "ai-coach"
  | "journey-map"
  | "journey-play";

const CHALLENGE_TOKEN_REWARD: Record<ChallengeTier, number> = { "3-day": 20, "7-day": 30 };
function Splash() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useStyles();

  return (
    <View
      style={[
        styles.splash,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <View style={styles.splashHero}>
        <View style={styles.splashOrb}>
          <Ionicons name="flash" size={54} color={colors.onBrandPrimary} />
        </View>
        <Text style={styles.splashTitle}>FunGanit</Text>
        <Text style={styles.splashSub}>
          60 Seconds. Solve. Think. Win.
        </Text>
      </View>

      <View style={styles.splashPresenter}>
        <View style={styles.splashDivider} />
        <Text style={styles.splashPresentedBy}>PRESENTED BY</Text>
        <Text style={styles.splashBrand}>Bansal Tutorials</Text>
        <ActivityIndicator
          color={colors.brandPrimary}
          size="small"
          style={styles.loader}
        />
      </View>
    </View>
  );
}
const useStyles = makeStyles((colors) => ({
  splash: {
    flex: 1,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 64,
  },
  splashHero: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    gap: 6,
  },
  splashOrb: {
    width: 110,
    height: 110,
    borderRadius: 34,
    backgroundColor: colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  splashTitle: {
    color: colors.onSurface,
    fontSize: 44,
    fontWeight: "900",
    letterSpacing: -1.4,
    marginTop: 22,
  },
  splashSub: {
    color: colors.muted,
    fontSize: 15,
    fontWeight: "700",
    marginTop: 4,
  },
  splashPresenter: {
    alignItems: "center",
    gap: 6,
    width: "78%",
  },
  splashDivider: {
    height: 1,
    width: "100%",
    backgroundColor: colors.divider,
  },
  splashPresentedBy: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 3,
    marginTop: 16,
  },
  splashBrand: {
    color: colors.brandPrimary,
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  loader: {
    marginTop: 18,
  },
}));

// Where Android's back button goes. Screens that aren't listed handle it themselves
// (games, the Coach and name entry) or let it close the app (splash and home).
const BACK_TARGETS: Partial<Record<Screen, Screen>> = {
  settings: "home",
  howto: "home",
  "theme-store": "home",
  "journey-map": "home",
  "sudoku-hub": "home",
  "puzzles-hub": "home",
  leaderboards: "home",
  achievements: "home",
  pet: "home",
  stickers: "home",
  shop: "home",
  "parent-report": "home",
};

const GAME_SCREENS = new Set<Screen>([
  "game",
  "challenge",
  "daily-challenge",
  "sudoku-game",
  "puzzle-game",
  "math-boss",
  "weekend-boss",
  "journey-map",
  "journey-play",
]);

// A friend's link waits until these are done
const INVITE_WAITS = new Set<Screen>(["splash", "name", "age", "results"]);

// Opening one of these counts as playing today, which keeps the streak going
const STREAK_SCREENS = new Set<Screen>([
  "game",
  "challenge",
  "daily-challenge",
  "sudoku-game",
  "puzzle-game",
  "journey-play",
  "weekend-boss",
]);

// Screens that show the wallpaper itself. The others put text straight on it, so it is softened there.
const WALLPAPER_SCREENS = new Set<Screen>(["home", "journey-map", "journey-play"]);

// Dark in day mode too, so the phone's status bar needs light icons
const DARK_SCREENS = new Set<Screen>(["daily-challenge", "journey-map", "journey-play"]);

function PhoneScreenWrapper({
  children,
  isNight,
  paused = false,
  dimmed = false,
  darkScreen = false,
}: {
  children: React.ReactNode;
  isNight: boolean;
  paused?: boolean;
  dimmed?: boolean;
  darkScreen?: boolean;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const isWidescreen = Platform.OS === "web" && windowWidth > 640;

  return (
    <View
      style={{
        flex: 1,
        width: "100%",
        height: "100%",
        backgroundColor: isNight ? "#04060F" : "#4FA5F8",
        overflow: "hidden",
      }}
    >
      <StatusBar style={isNight || darkScreen ? "light" : "dark"} />
      <SurrealBackground paused={paused} dimmed={dimmed} />
      <View
        style={{
          flex: 1,
          width: "100%",
          maxWidth: isWidescreen ? 540 : "100%",
          alignSelf: "center",
          position: "relative",
          zIndex: 1,
        }}
      >
        {children}
      </View>
    </View>
  );
}

const ScreenContainer = PhoneScreenWrapper;

export default function Index() {
  // Wrap the whole app in ThemeContext so every screen reacts to theme changes
  const [screen, setScreenState] = useState<Screen>("splash");
  const [profile, setProfile] = useState<LocalProfile>(DEFAULT_PROFILE);
  const setScreen = useCallback((next: Screen) => {
    setScreenState(next);
    if (!STREAK_SCREENS.has(next)) return;
    setProfile((current) => {
      const played = markPlayedToday(current);
      if (played !== current) void saveProfile(played);
      return played;
    });
  }, []);
  const invite = useInvite();
  const [openedInvite, setOpenedInvite] = useState(0);
  const inFriendChallenge = screen === "friend-challenge";
  if (invite.code && invite.id !== openedInvite && (inFriendChallenge || !(GAME_SCREENS.has(screen) || INVITE_WAITS.has(screen)))) {
    setOpenedInvite(invite.id);
    if (!inFriendChallenge) setScreenState("friend-challenge");
  }
  const [result, setResult] = useState<GameResult | null>(null);
  const [newBest, setNewBest] = useState(false);
  const [challengeTier, setChallengeTier] = useState<ChallengeTier | null>(null);
  const [challengeRapidFire, setChallengeRapidFire] = useState(false);
  const [selectedSudokuDifficulty, setSelectedSudokuDifficulty] =
    useState<SudokuDifficulty | null>(null);
  const [selectedSudokuLevel, setSelectedSudokuLevel] = useState<number | null>(null);
  const [selectedMathsPuzzle, setSelectedMathsPuzzle] = useState<number | null>(null);
  const [selectedCoachConcept, setSelectedCoachConcept] = useState<string | null>(null);
  const [selectedJourneyLevel, setSelectedJourneyLevel] = useState<number>(1);

  // Kingdom level that the current Blitz was started from, if any
  const [speedGateLevel, setSpeedGateLevel] = useState<number | null>(null);

  const [pendingBossNextScreen, setPendingBossNextScreen] = useState<Screen>("home");

  // Helper to increment totalWins and trigger Math Boss every 10 wins
  const processWinAndNavigate = async (baseProfile: LocalProfile, targetScreen: Screen, ctx: AchievementContext = {}) => {
    const newTotalWins = (baseProfile.totalWins || 0) + 1;
    const isBossTrigger = newTotalWins > 0 && newTotalWins % 10 === 0;

    const nextProfile = withNewBadges({ ...baseProfile, totalWins: newTotalWins }, ctx);

    setProfile(nextProfile);
    await saveProfile(nextProfile);

    if (isBossTrigger) {
      setPendingBossNextScreen(targetScreen);
      setScreen("math-boss");
    } else {
      setScreen(targetScreen);
    }
  };

  // Saves progress that doesn't count towards the next Math Boss
  const saveAndNavigate = async (baseProfile: LocalProfile, targetScreen: Screen, ctx: AchievementContext = {}) => {
    const next = withNewBadges(baseProfile, ctx);
    setProfile(next);
    await saveProfile(next);
    setScreen(targetScreen);
  };

  const handleMathBossComplete = async (won: boolean, tokensChange: number) => {
    const nextTokens = Math.max(0, profile.tokens + tokensChange);
    const nextLevel = (profile.mathBossLevel || 1) + 1;
    const nextDefeated = (profile.mathBossDefeated || 0) + (won ? 1 : 0);

    const next = {
      ...profile,
      tokens: nextTokens,
      mathBossLevel: nextLevel,
      mathBossDefeated: nextDefeated,
    };

    await saveAndNavigate(next, pendingBossNextScreen, { challengeCompleted: won });
  };

  // ── Weekend boss, friend challenge and pet ────────────────────────────────
  // Kept from the start of the fight, because midnight on Sunday can pass during it
  const [weekend, setWeekend] = useState<string | null>(null);

  const finishWeekendBoss = async (won: boolean) => {
    const tokens = won && weekend ? await winWeekend(weekend) : 0;
    if (won) void recordPlay("weekend");
    await saveAndNavigate({ ...profile, tokens: profile.tokens + tokens }, "home", { challengeCompleted: won });
  };

  const finishFriendChallenge = (correct: number, xp: number) => {
    if (correct > 0) void recordPlay("friend");
    setProfile((current) => {
      const next = withNewBadges(
        { ...markPlayedToday(current), totalXp: current.totalXp + xp },
        { challengeCompleted: isChallengePassed(correct, FRIEND_QUESTIONS) },
      );
      void saveProfile(next);
      return next;
    });
  };

  const spendTokens = (amount: number): boolean => {
    if (profile.tokens < amount) return false;
    setProfile((current) => {
      const next = { ...current, tokens: Math.max(0, current.tokens - amount) };
      void saveProfile(next);
      return next;
    });
    return true;
  };

  // The sound and vibration helpers follow these settings on every screen
  useEffect(() => {
    setSoundEnabled(profile.settings.sound);
    setVibrationEnabled(profile.settings.vibration);
  }, [profile.settings.sound, profile.settings.vibration]);

  const systemColorScheme = useColorScheme();
  const themeMode: ThemeMode = profile.settings?.themeMode ?? "auto";

  const isNight = useMemo(() => {
    if (themeMode === "night") return true;
    if (themeMode === "day") return false;
    // Auto: Follow phone light and dark mode first
    if (systemColorScheme === "dark") return true;
    if (systemColorScheme === "light") return false;
    // Fallback: Clock day/night (6am - 6pm day, 6pm - 6am night)
    return isNightTime();
  }, [themeMode, systemColorScheme]);

  const toggleThemeMode = useCallback(async () => {
    const nextMode: ThemeMode = isNight ? "day" : "night";
    const next = {
      ...profile,
      settings: {
        ...profile.settings,
        themeMode: nextMode,
      },
    };
    setProfile(next);
    await saveProfile(next);
  }, [isNight, profile]);

  const handleSetThemeMode = useCallback(async (mode: ThemeMode) => {
    const next = {
      ...profile,
      settings: {
        ...profile.settings,
        themeMode: mode,
      },
    };
    setProfile(next);
    await saveProfile(next);
  }, [profile]);

  // Theme context value — recomputed whenever activeTheme, isNight, or themeMode changes
  const themeContextValue = useMemo(() => ({
    themeId: profile.activeTheme ?? "classic",
    colors: getThemeColors(profile.activeTheme ?? "classic", isNight),
    themeMode,
    isNight,
    toggleThemeMode,
    setThemeMode: handleSetThemeMode,
  }), [profile.activeTheme, isNight, themeMode, toggleThemeMode, handleSetThemeMode]);

  useEffect(() => {
    let active = true;
    initAdMob().catch(() => { });
    preloadSounds();
    loadJourneyState().then(loadKingdom).catch(() => { });
    void loadCollection();
    let splashTimer: ReturnType<typeof setTimeout> | null = null;
    loadProfile().then((saved) => {
      if (!active) return;
      syncPendingJourneySubmissions().catch(() => { });
      // Older versions missed some badges, so catch up here
      setProfile(withNewBadges({
        ...DEFAULT_PROFILE,
        ...saved,
        settings: {
          ...DEFAULT_PROFILE.settings,
          ...(saved.settings || {}),
        },
        totalWins: saved.totalWins ?? 0,
        mathBossLevel: saved.mathBossLevel ?? 1,
        mathBossDefeated: saved.mathBossDefeated ?? 0,
        speedClaims: saved.speedClaims ?? {},
        challengeClaims: saved.challengeClaims ?? {},
        unlockedSudoku: saved.unlockedSudoku ?? {},
        completedSudoku: saved.completedSudoku ?? {},
        sudokuStars: saved.sudokuStars ?? {},
        sudokuBestTime: saved.sudokuBestTime ?? {},
        sudokuHintsUsed: saved.sudokuHintsUsed ?? {},
        unlockedMathsPuzzles: saved.unlockedMathsPuzzles ?? {},
        completedMathsPuzzles: saved.completedMathsPuzzles ?? {},
        mathsPuzzleStars: saved.mathsPuzzleStars ?? {},
        mathsPuzzleBestTime: saved.mathsPuzzleBestTime ?? {},
        streakMilestone: saved.streakMilestone ?? 3,
        avatar: saved.avatar,
      }, { dailyChallengeCompleted: saved.dailyChallengeCompleted }));
      if (saved.ageGroup) {
        updateAdMobAudienceForAge(saved.ageGroup).catch(() => { });
      }
      splashTimer = setTimeout(() => {
        if (!active) return;
        if (!saved.playerName) {
          setScreen("name");
        } else {
          setScreen(saved.hasOnboarded ? "home" : "age");
        }
      }, 600);

    });
    return () => {
      active = false;
      if (splashTimer) clearTimeout(splashTimer);
    };
  }, [setScreen]);

  // Cover a missed day as soon as the player is back, before anything counts today
  useEffect(() => {
    if (!profile.hasOnboarded) return;
    let active = true;
    const coverMissedDay = () => {
      if (!active) return;
      const next = applyStreakFreeze(profile);
      if (next === profile) return;
      setProfile(next);
      void saveProfile(next);
    };
    loadStreakFreeze().then(coverMissedDay);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") coverMissedDay();
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [profile]);

  const saveName = async (name: string, avatar: AvatarId) => {
    const next = { ...profile, playerName: name, avatar };
    setProfile(next);
    await saveProfile(next);
    setScreen(next.hasOnboarded ? "home" : "age");
  };

  const changeAvatar = async (avatar: AvatarId) => {
    const next = { ...profile, avatar };
    setProfile(next);
    await saveProfile(next);
  };

  const chooseAge = async (ageGroup: AgeGroupId) => {
    updateAdMobAudienceForAge(ageGroup).catch(() => { });
    const next = { ...profile, hasOnboarded: true, ageGroup };
    setProfile(next); await saveProfile(next); setScreen("home");
  };
  const startGame = (gateLevel: number | null = null) => {
    setSpeedGateLevel(gateLevel);
    setScreen("game");
  };
  // Sends a score to the leaderboard, and gives the Grand Champion badge if it made the top 3
  const submitScore = async (score: number, mode: "classic" | "daily") => {
    const { playerName, ageGroup, earnedAchievements } = profile;
    if (!playerName || !ageGroup) return;
    try {
      await leaderboardApi.submit(playerName, score, ageGroup, mode);
      if (score <= 0 || earnedAchievements["grand-champion"]) return;
      const rows = await leaderboardApi.fetch("daily", undefined, mode);
      const isTopThree = rows.some((row) => row.rank <= 3 && row.username === playerName.trim() && row.score === score);
      if (!isTopThree) return;
      setProfile((current) => {
        const next = withNewBadges(current, { leaderboardTopThree: true });
        void saveProfile(next);
        return next;
      });
    } catch {}
  };
  const finishGame = async (gameResult: Omit<GameResult, "personalBest">) => {
    const today = localDateString();
    const isBest = gameResult.score > profile.personalBest;
    void recordQuestEvent({ type: "blitz", correct: gameResult.correct });
    const best = Math.max(profile.personalBest, gameResult.score);
    const tokenGain = gameResult.tokensClaimed ? Math.max(0, gameResult.tokens) : 0;
    const speedClaims = { ...profile.speedClaims };
    if (gameResult.tokensClaimed && profile.ageGroup) speedClaims[profile.ageGroup] = today;
    let next = { ...profile, personalBest: best, totalXp: profile.totalXp + gameResult.xp, tokens: profile.tokens + tokenGain, speedClaims };
    let speedGate: GameResult["speedGate"];
    if (speedGateLevel !== null) {
      const gate = await submitSpeedGateResult(getPlayerId(), speedGateLevel, gameResult);
      if (gate.cleared) void recordQuestEvent({ type: "kingdom" });
      speedGate = { levelId: speedGateLevel, cleared: gate.cleared, correctNeeded: gate.correctNeeded };
      next = { ...next, totalXp: next.totalXp + gate.xpDelta, tokens: next.tokens + gate.tokensDelta };
    }
    const complete = { ...gameResult, personalBest: best, speedGate };
    setResult(complete); setNewBest(isBest);
    // Submit to leaderboard
    if (profile.playerName && profile.ageGroup) {
      void submitScore(gameResult.score, "classic");
    }
    // A round without a right answer doesn't count towards the next Math Boss
    const won = gameResult.correct > 0;
    await (won ? processWinAndNavigate : saveAndNavigate)(next, "results", { gameResult });
  };
  const finishChallenge = async (summary: { tier: ChallengeTier; correct: number; total: number; xp: number }) => {
    if (summary.correct > 0) void recordPlay("challenge");
    const today = localDateString();
    const alreadyClaimed = profile.challengeClaims?.[summary.tier] === today;
    const passed = isChallengePassed(summary.correct, summary.total);
    const shouldGrant = !alreadyClaimed && passed;
    const tokenReward = shouldGrant ? CHALLENGE_TOKEN_REWARD[summary.tier] : 0;
    const challengeClaims = { ...profile.challengeClaims };
    if (shouldGrant) challengeClaims[summary.tier] = today;
    const next = { ...profile, totalXp: profile.totalXp + summary.xp, tokens: profile.tokens + tokenReward, challengeClaims };
    setResult({ score: summary.correct, correct: summary.correct, answered: summary.total, accuracy: summary.total ? Math.round((summary.correct / summary.total) * 100) : 0, bestCombo: summary.correct, xp: summary.xp, personalBest: profile.personalBest, tokens: tokenReward, tokensClaimed: shouldGrant, challenge: { tier: summary.tier, rapidFire: challengeRapidFire, passed } });
    setNewBest(false); setChallengeTier(null);
    await (passed ? processWinAndNavigate : saveAndNavigate)(next, "results", { challengeCompleted: passed });
  };
  const openDailyChallenge = () => {
    setScreen("daily-challenge");
  };

  const finishDailyChallenge = async (score: number) => {
    void recordQuestEvent({ type: "daily" });
    const today = localDateString();

    const alreadyCompleted =
      profile.dailyChallengeDate === today &&
      profile.dailyChallengeCompleted;

    const next = {
      ...profile,
      dailyChallengeDate: today,
      dailyChallengeScore: score,
      dailyChallengeCompleted: true,
      tokens: alreadyCompleted ? profile.tokens : profile.tokens + 5,
    };

    // Submit daily score to leaderboard
    if (!alreadyCompleted && profile.playerName && profile.ageGroup) {
      void submitScore(score, "daily");
    }
    await processWinAndNavigate(next, "home", { dailyChallengeCompleted: true });
  };

  const isDailyRewardClaimed =
    profile.dailyChallengeDate === localDateString() && profile.dailyChallengeCompleted;

  // Adds to the latest profile, because an ad can play for a while before this runs
  const grantBonusTokens = (amount: number) => {
    setProfile((current) => {
      const next = withNewBadges({ ...current, tokens: current.tokens + amount });
      void saveProfile(next);
      return next;
    });
  };

  // The shop waits for this to be saved before it tells Google that the player got the tokens
  const grantPaidTokens = useCallback(
    (amount: number) =>
      new Promise<void>((resolve, reject) => {
        setProfile((current) => {
          const next = withNewBadges({ ...current, tokens: current.tokens + amount });
          saveProfile(next).then(() => resolve(), reject);
          return next;
        });
      }),
    [],
  );
  useShopConnection(profile.hasOnboarded, grantPaidTokens);

  const openLeaderboards = () => setScreen("leaderboards");
  const updateSettings = async (settings: AppSettings) => { const next = { ...profile, settings }; setProfile(next); await saveProfile(next); };
  const reset = async () => { await Promise.all([resetProfile(), resetJourneyState(), syncReminders(null, false), clearQuests(), clearStreakFreeze(), clearCollection(), clearKingdom()]); setProfile(DEFAULT_PROFILE); setResult(null); setScreen("name"); };
  const openChallenge = (tier: ChallengeTier, rapid: boolean = false) => { setChallengeTier(tier); setChallengeRapidFire(rapid); setScreen("challenge"); };

  // ── Badge & Achievement handlers (Max 2 badges equipped at a time) ─────────
  const toggleEquipBadge = async (id: string): Promise<boolean> => {
    const current = profile.equippedBadges ?? [];
    let nextBadges: string[];
    if (current.includes(id)) {
      nextBadges = current.filter((b) => b !== id);
    } else {
      if (current.length >= 2) {
        showAlert(
          "Badge Limit Reached",
          "You can only equip up to 2 badges at a time. Please unequip one badge first to equip this badge."
        );
        return false;
      }
      nextBadges = [...current, id];
    }
    const next = {
      ...profile,
      equippedBadges: nextBadges,
      equippedAchievementBadge: (nextBadges.find((b) => ACHIEVEMENTS.some((a) => a.id === b)) as any) ?? null,
      equippedPremiumBadge: (nextBadges.find((b) => PREMIUM_BADGES.some((p) => p.id === b)) as any) ?? null,
    };
    setProfile(next);
    await saveProfile(next);
    return true;
  };

  const equipAchievementBadge = async (id: AchievementId | null) => {
    if (id) {
      await toggleEquipBadge(id);
    }
  };

  const equipPremiumBadge = async (id: PremiumBadgeId | null) => {
    if (id) {
      await toggleEquipBadge(id);
    }
  };

  const purchasePremiumBadge = async (id: PremiumBadgeId, utr?: string) => {
    const already = profile.purchasedPremiumBadges ?? [];
    const payments = profile.verifiedPayments ?? [];
    const next = {
      ...profile,
      purchasedPremiumBadges: already.includes(id) ? already : [...already, id],
      verifiedPayments: utr ? [...payments, { itemId: id, utr, date: new Date().toISOString() }] : payments,
    };
    setProfile(next);
    await saveProfile(next);
  };

  // ── Theme handlers (Payment verification before unlock) ───────────────────
  const activateTheme = async (id: ThemeId) => {
    const next = { ...profile, activeTheme: id };
    setProfile(next);
    await saveProfile(next);
  };

  const unlockTheme = async (id: ThemeId) => {
    const price = THEMES.find((theme) => theme.id === id)?.price;
    if (price === undefined || profile.purchasedThemes.includes(id) || profile.tokens < price) return;
    const next = {
      ...profile,
      tokens: profile.tokens - price,
      purchasedThemes: [...profile.purchasedThemes, id],
      activeTheme: id,
    };
    setProfile(next);
    await saveProfile(next);
  };

  const openGift = () => {
    setProfile((current) => {
      const opened = openDailyGift(current);
      if (opened === current) return current;
      const next = withNewBadges(opened);
      void saveProfile(next);
      return next;
    });
  };

  const doubleGift = () => {
    setProfile((current) => {
      const doubled = doubleDailyGift(current);
      if (doubled === current) return current;
      const next = withNewBadges(doubled);
      void saveProfile(next);
      return next;
    });
  };

  const rescueStreak = () => {
    const rescued = applyStreakRescue(profile);
    if (rescued === profile) return;
    const next = withNewBadges(rescued);
    setProfile(next);
    void saveProfile(next);
  };

  // ── Daily reminder ────────────────────────────────────────────────────────
  const reminderHour = profile.settings.reminderHour ?? null;
  const setReminder = async (hour: number | null): Promise<boolean> => {
    if (hour !== null && !(await requestReminderPermission())) {
      showAlert("Notifications are off", "To get a daily reminder, allow notifications for FunGanit in your phone's settings.");
      return false;
    }
    setProfile((current) => {
      const next = { ...current, settings: { ...current.settings, reminderHour: hour } };
      void saveProfile(next);
      return next;
    });
    return true;
  };

  // Plans the coming week again whenever the player returns, plays or changes the time
  useEffect(() => {
    if (!profile.hasOnboarded) return;
    const sync = () => void syncReminders(reminderHour, profile.lastPlayedDate === localDateString());
    sync();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") sync();
    });
    return () => subscription.remove();
  }, [profile.hasOnboarded, profile.lastPlayedDate, reminderHour]);

  useBackHandler(() => {
    let target = BACK_TARGETS[screen];
    if (screen === "results") target = result?.speedGate ? "journey-map" : "home";
    if (screen === "age" && profile.hasOnboarded) target = "home";
    if (!target) return false;
    setScreen(target);
    return true;
  });

  if (screen === "splash") {
    return (
      <ThemeContext.Provider value={themeContextValue}>
        <PhoneScreenWrapper isNight={isNight}>
          <Splash />
        </PhoneScreenWrapper>
      </ThemeContext.Provider>
    );
  }
  if (screen === "name") {
    return (
      <ThemeContext.Provider value={themeContextValue}>
        <PhoneScreenWrapper isNight={isNight} dimmed>
          <NameEntry onSave={saveName} />
        </PhoneScreenWrapper>
      </ThemeContext.Provider>
    );
  }
  if (screen === "age") {
    return (
      <ThemeContext.Provider value={themeContextValue}>
        <PhoneScreenWrapper isNight={isNight} dimmed>
          <AgeSelection onSelect={chooseAge} />
        </PhoneScreenWrapper>
      </ThemeContext.Provider>
    );
  }
  // All themed screens are wrapped in ThemeContext.Provider (AppShell mounts PhoneScreenWrapper once)
  return (
    <ThemeContext.Provider value={themeContextValue}>
      <AppShell
        screen={screen}
        profile={profile}
        result={result}
        newBest={newBest}
        challengeTier={challengeTier}
        selectedSudokuDifficulty={selectedSudokuDifficulty}
        selectedSudokuLevel={selectedSudokuLevel}
        selectedMathsPuzzle={selectedMathsPuzzle}
        selectedCoachConcept={selectedCoachConcept}
        setSelectedCoachConcept={setSelectedCoachConcept}
        setScreen={setScreen}
        setProfile={setProfile}
        setResult={setResult}
        setNewBest={setNewBest}
        setChallengeTier={setChallengeTier}
        setSelectedSudokuDifficulty={setSelectedSudokuDifficulty}
        setSelectedSudokuLevel={setSelectedSudokuLevel}
        setSelectedMathsPuzzle={setSelectedMathsPuzzle}
        selectedJourneyLevel={selectedJourneyLevel}
        setSelectedJourneyLevel={setSelectedJourneyLevel}
        startGame={startGame}
        finishGame={finishGame}
        finishChallenge={finishChallenge}
        finishDailyChallenge={finishDailyChallenge}
        isDailyRewardClaimed={isDailyRewardClaimed}
        grantBonusTokens={grantBonusTokens}
        openDailyChallenge={openDailyChallenge}
        openLeaderboards={openLeaderboards}
        updateSettings={updateSettings}
        reset={reset}
        openChallenge={openChallenge}
        challengeRapidFire={challengeRapidFire}
        setChallengeRapidFire={setChallengeRapidFire}
        equipAchievementBadge={equipAchievementBadge}
        equipPremiumBadge={equipPremiumBadge}
        toggleEquipBadge={toggleEquipBadge}
        purchasePremiumBadge={purchasePremiumBadge}
        activateTheme={activateTheme}
        unlockTheme={unlockTheme}
        openGift={openGift}
        doubleGift={doubleGift}
        rescueStreak={rescueStreak}
        setReminder={setReminder}
        saveName={saveName}
        changeAvatar={changeAvatar}
        chooseAge={chooseAge}
        processWinAndNavigate={processWinAndNavigate}
        saveAndNavigate={saveAndNavigate}
        onMathBossComplete={handleMathBossComplete}
        onMathBossLeave={() => setScreen(pendingBossNextScreen)}
        weekend={weekend}
        openWeekendBoss={(key) => {
          setWeekend(key);
          setScreen("weekend-boss");
        }}
        finishWeekendBoss={finishWeekendBoss}
        finishFriendChallenge={finishFriendChallenge}
        spendTokens={spendTokens}
      />
    </ThemeContext.Provider>
  );
}

type AppShellProps = {
  screen: Screen;
  profile: LocalProfile;
  result: GameResult | null;
  newBest: boolean;
  challengeTier: ChallengeTier | null;
  challengeRapidFire: boolean;
  selectedSudokuDifficulty: SudokuDifficulty | null;
  selectedSudokuLevel: number | null;
  selectedMathsPuzzle: number | null;
  selectedCoachConcept: string | null;
  selectedJourneyLevel: number;
  setSelectedCoachConcept: (c: string | null) => void;
  setSelectedJourneyLevel: (l: number) => void;
  setScreen: (s: Screen) => void;
  setProfile: (p: LocalProfile) => void;
  setResult: (r: GameResult | null) => void;
  setNewBest: (b: boolean) => void;
  setChallengeTier: (t: ChallengeTier | null) => void;
  setSelectedSudokuDifficulty: (d: SudokuDifficulty | null) => void;
  setSelectedSudokuLevel: (l: number | null) => void;
  setSelectedMathsPuzzle: (n: number | null) => void;
  startGame: (gateLevel?: number | null) => void;
  finishGame: (r: Omit<GameResult, "personalBest">) => Promise<void>;
  finishChallenge: (s: { tier: ChallengeTier; correct: number; total: number; xp: number }) => Promise<void>;
  finishDailyChallenge: (score: number) => Promise<void>;
  isDailyRewardClaimed: boolean;
  grantBonusTokens: (amount: number) => void;
  openDailyChallenge: () => void;
  openLeaderboards: () => void;
  updateSettings: (s: AppSettings) => Promise<void>;
  reset: () => Promise<void>;
  openChallenge: (t: ChallengeTier, rapid?: boolean) => void;
  setChallengeRapidFire: (r: boolean) => void;
  equipAchievementBadge: (id: AchievementId | null) => Promise<void>;
  equipPremiumBadge: (id: PremiumBadgeId | null) => Promise<void>;
  toggleEquipBadge: (id: string) => Promise<boolean>;
  purchasePremiumBadge: (id: PremiumBadgeId, utr?: string) => Promise<void>;
  activateTheme: (id: ThemeId) => Promise<void>;
  unlockTheme: (id: ThemeId) => Promise<void>;
  openGift: () => void;
  doubleGift: () => void;
  rescueStreak: () => void;
  setReminder: (hour: number | null) => Promise<boolean>;
  saveName: (name: string, avatar: AvatarId) => Promise<void>;
  changeAvatar: (avatar: AvatarId) => Promise<void>;
  chooseAge: (age: AgeGroupId) => Promise<void>;
  processWinAndNavigate: (p: LocalProfile, targetScreen: Screen) => Promise<void>;
  saveAndNavigate: (p: LocalProfile, targetScreen: Screen) => Promise<void>;
  onMathBossComplete: (won: boolean, tokensChange: number) => Promise<void>;
  onMathBossLeave: () => void;
  weekend: string | null;
  openWeekendBoss: (weekend: string) => void;
  finishWeekendBoss: (won: boolean) => void;
  finishFriendChallenge: (correct: number, xp: number) => void;
  spendTokens: (amount: number) => boolean;
};

function AppShell({
  screen, profile, result, newBest, challengeTier, challengeRapidFire,
  selectedSudokuDifficulty, selectedSudokuLevel, selectedMathsPuzzle,
  selectedCoachConcept, setSelectedCoachConcept,
  selectedJourneyLevel, setSelectedJourneyLevel,
  setScreen, setProfile, setResult, setNewBest, setChallengeTier,
  setSelectedSudokuDifficulty, setSelectedSudokuLevel, setSelectedMathsPuzzle,
  startGame, finishGame, finishChallenge, finishDailyChallenge, openDailyChallenge, openLeaderboards,
  isDailyRewardClaimed, grantBonusTokens,
  updateSettings, reset, openChallenge,
  equipAchievementBadge, equipPremiumBadge, toggleEquipBadge, purchasePremiumBadge, activateTheme, unlockTheme, openGift, doubleGift, rescueStreak, setReminder,
  processWinAndNavigate, saveAndNavigate, onMathBossComplete, onMathBossLeave,
  weekend, openWeekendBoss, finishWeekendBoss, finishFriendChallenge, spendTokens, changeAvatar, setChallengeRapidFire,
}: AppShellProps) {
  const { isNight } = useTheme();
  const shop = useShop();
  const canShop = Object.keys(shop.prices).length > 0;
  // While a friend game is played or a code is typed
  const [friendFullScreen, setFriendFullScreen] = useState(false);
  const showNavBar =
    screen === "home" ||
    screen === "journey-map" ||
    screen === "ai-coach" ||
    screen === "sudoku-hub" ||
    screen === "puzzles-hub" ||
    (screen === "friend-challenge" && !friendFullScreen) ||
    screen === "leaderboards" ||
    screen === "achievements" ||
    screen === "theme-store";

  const activeTab: NavTab =
    screen === "journey-map" || screen === "journey-play"
      ? "journey"
      : screen === "ai-coach"
        ? "ai-coach"
        : screen === "sudoku-hub"
          ? "sudoku-hub"
          : screen === "puzzles-hub"
            ? "puzzles-hub"
            : screen === "friend-challenge"
              ? "friend-challenge"
              : screen === "leaderboards"
                ? "leaderboards"
                : screen === "achievements" || screen === "theme-store"
                  ? "achievements"
                  : "home";

  const [pendingUnlock, setPendingUnlock] = useState<{ name: string; cost: number; unlock: () => Promise<void> } | null>(null);
  const [visitedTabs, setVisitedTabs] = useState<Record<string, boolean>>({ home: true });

  useEffect(() => {
    if (
      screen === "home" ||
      screen === "journey-map" ||
      screen === "sudoku-hub" ||
      screen === "puzzles-hub" ||
      screen === "friend-challenge" ||
      screen === "achievements" ||
      screen === "ai-coach" ||
      screen === "leaderboards"
    ) {
      setVisitedTabs((prev) => (prev[screen] ? prev : { ...prev, [screen]: true }));
    }
  }, [screen]);

  const isHubScreen =
    screen === "home" ||
    screen === "journey-map" ||
    screen === "sudoku-hub" ||
    screen === "puzzles-hub" ||
    screen === "friend-challenge" ||
    screen === "achievements" ||
    screen === "ai-coach" ||
    screen === "leaderboards";

  const renderHubTabs = () => (
    <View style={[{ flex: 1 }, !isHubScreen && { display: "none" }]}>
      {visitedTabs["home"] && (
        <HubTab isActive={screen === "home"}>
          <Home
            profile={profile}
            onOpenGift={openGift}
            onSetReminder={setReminder}
            isActive={screen === "home"}
            onPlay={() => startGame()}
            onJourney={() => setScreen("journey-map")}
            onSettings={() => setScreen("settings")}
            onAge={() => setScreen("age")}
            onChallenge={openChallenge}
            onDailyChallenge={openDailyChallenge}
            onLeaderboards={openLeaderboards}
            onAchievements={() => setScreen("achievements")}
            onThemeStore={() => setScreen("theme-store")}
            onShop={canShop ? () => setScreen("shop") : undefined}
            onDoubleGift={doubleGift}
            onRescueStreak={rescueStreak}
            onHowToPlay={() => setScreen("howto")}
            onGrantTokens={grantBonusTokens}
            onWeekendBoss={openWeekendBoss}
            onPet={() => setScreen("pet")}
            onStickers={() => setScreen("stickers")}
            onSudoku={() => setScreen("sudoku-hub")}
            onMathsPuzzles={() => setScreen("puzzles-hub")}
            onAICoach={(conceptId?: string) => {
              setSelectedCoachConcept(conceptId || null);
              setScreen("ai-coach");
            }}
          />
        </HubTab>
      )}

      {visitedTabs["journey-map"] && (
        <HubTab isActive={screen === "journey-map"}>
          <JourneyMapScreen
            profile={profile}
            isActive={screen === "journey-map"}
            onPlayLevel={(lvl) => {
              setSelectedJourneyLevel(lvl);
              setScreen("journey-play");
            }}
            onSpeedGate={(levelId) => startGame(levelId)}
            onDailyChallenge={openDailyChallenge}
            onBackHome={() => setScreen("home")}
            onEarnTokens={grantBonusTokens}
          />
        </HubTab>
      )}

      {visitedTabs["sudoku-hub"] && (
        <HubTab isActive={screen === "sudoku-hub"}>
          <SudokuHub
            profile={profile}
            onBack={() => setScreen("home")}
            onPlay={(difficulty, level) => {
              const tier = SUDOKU_TIERS.find(
                (item) => item.difficulty === difficulty,
              );

              if (!tier) return;

              const id = `sudoku-${difficulty}-${level}`;
              const unlocked = level === 1 || isSudokuUnlocked(profile, id);

              const play = () => {
                setSelectedSudokuDifficulty(difficulty);
                setSelectedSudokuLevel(level);
                setScreen("sudoku-game");
              };

              if (unlocked) {
                play();
                return;
              }
              if (profile.tokens < tier.unlockCost) return;

              setPendingUnlock({
                name: `${tier.title} Sudoku ${level}`,
                cost: tier.unlockCost,
                unlock: async () => {
                  const next = {
                    ...profile,
                    tokens: profile.tokens - tier.unlockCost,
                    unlockedSudoku: {
                      ...profile.unlockedSudoku,
                      [id]: true,
                    },
                  };
                  setProfile(next);
                  await saveProfile(next);
                  play();
                },
              });
            }}
          />
        </HubTab>
      )}

      {visitedTabs["puzzles-hub"] && (
        <HubTab isActive={screen === "puzzles-hub"}>
          <MathsPuzzlesHub
            profile={profile}
            onBack={() => setScreen("home")}
            onPlay={(level, unlockCost) => {
              const unlocked = level === 1 || profile.unlockedMathsPuzzles?.[level];

              const play = () => {
                setSelectedMathsPuzzle(level);
                setScreen("puzzle-game");
              };

              if (unlocked) {
                play();
                return;
              }
              if (profile.tokens < unlockCost) return;

              setPendingUnlock({
                name: `Maths Puzzle ${level}`,
                cost: unlockCost,
                unlock: async () => {
                  const next = {
                    ...profile,
                    tokens: profile.tokens - unlockCost,
                    unlockedMathsPuzzles: {
                      ...profile.unlockedMathsPuzzles,
                      [level]: true,
                    },
                  };
                  setProfile(next);
                  await saveProfile(next);
                  play();
                },
              });
            }}
          />
        </HubTab>
      )}

      {visitedTabs["friend-challenge"] && (
        <HubTab isActive={screen === "friend-challenge"}>
          <FriendChallenge
            profile={profile}
            isActive={screen === "friend-challenge"}
            onBack={() => setScreen("home")}
            onFinished={finishFriendChallenge}
            onFullScreenChange={setFriendFullScreen}
          />
        </HubTab>
      )}

      {visitedTabs["achievements"] && (
        <HubTab isActive={screen === "achievements"}>
          <Achievements
            profile={profile}
            isActive={screen === "achievements"}
            onBack={() => setScreen("home")}
            onEquipAchievementBadge={equipAchievementBadge}
            onEquipPremiumBadge={equipPremiumBadge}
            onToggleEquipBadge={toggleEquipBadge}
            onPurchasePremiumBadge={purchasePremiumBadge}
          />
        </HubTab>
      )}

      {visitedTabs["ai-coach"] && (
        <HubTab isActive={screen === "ai-coach"}>
          <AICoachScreen
            profile={profile}
            initialConceptId={selectedCoachConcept}
            isActive={screen === "ai-coach"}
            onBack={() => {
              setSelectedCoachConcept(null);
              setScreen("home");
            }}
          />
        </HubTab>
      )}

      {visitedTabs["leaderboards"] && (
        <HubTab isActive={screen === "leaderboards"}>
          <Leaderboards profile={profile} isActive={screen === "leaderboards"} onBack={() => setScreen("home")} />
        </HubTab>
      )}
    </View>
  );

  const renderModalOrGame = () => {
    if (screen === "journey-play") {
      return (
        <JourneyPlayScreen
          key={selectedJourneyLevel || 1}
          levelId={selectedJourneyLevel || 1}
          profile={profile}
          onUpdateProfile={async (updater) => {
            const next = updater(profile);
            const sanitized: LocalProfile = {
              ...next,
              totalXp: Number.isFinite(next.totalXp) ? next.totalXp : profile.totalXp || 0,
              tokens: Number.isFinite(next.tokens) ? next.tokens : profile.tokens || 0,
            };
            const withBadges = withNewBadges(sanitized);
            setProfile(withBadges);
            await saveProfile(withBadges);
          }}
          onBackToMap={() => setScreen("journey-map")}
          onNavigateToLevel={(nextLvl) => {
            if (getLevelDef(nextLvl).levelType === "speed_gate") return startGame(nextLvl);
            setSelectedJourneyLevel(nextLvl);
            setScreen("journey-play");
          }}
        />
      );
    }

    if (screen === "game" && profile.ageGroup) {
      return (
        <Game
          age={profile.ageGroup}
          profile={profile}
          onFinish={finishGame}
          onBack={() => setScreen("home")}
        />
      );
    }

    if (screen === "challenge" && challengeTier) {
      return (
        <ChallengeGame
          tier={challengeTier}
          rapidFire={challengeRapidFire}
          profile={profile}
          onFinish={finishChallenge}
          onBack={() => {
            setChallengeTier(null);
            setChallengeRapidFire(false);
            setScreen("home");
          }}
        />
      );
    }

    if (screen === "daily-challenge") {
      return (
        <DailyChallenge
          profile={profile}
          onComplete={finishDailyChallenge}
          rewardClaimed={isDailyRewardClaimed}
          onBack={() => setScreen("home")}
        />
      );
    }

    if (
      screen === "sudoku-game" &&
      selectedSudokuDifficulty &&
      selectedSudokuLevel &&
      profile.ageGroup
    ) {
      return (
        <SudokuGame
          profile={profile}
          difficulty={selectedSudokuDifficulty}
          gameNumber={selectedSudokuLevel}
          onBack={() => setScreen("sudoku-hub")}
          onComplete={(puzzleId, mistakes, elapsedSeconds, hintsUsed, playAgain) => {
            void recordQuestEvent({ type: "sudoku" });
            const stars = getPuzzleStars(mistakes, hintsUsed);
            const target: Screen = playAgain ? "sudoku-game" : "sudoku-hub";
            const currentBestTime = profile.sudokuBestTime?.[puzzleId];
            const newBestTime = (!currentBestTime || elapsedSeconds < currentBestTime) ? elapsedSeconds : currentBestTime;

            if (profile.completedSudoku[puzzleId]) {
              const currentStars = profile.sudokuStars?.[puzzleId] || 0;
              const nextStars = Math.max(currentStars, stars);
              const next = {
                ...profile,
                sudokuStars: { ...profile.sudokuStars, [puzzleId]: nextStars },
                sudokuBestTime: { ...profile.sudokuBestTime, [puzzleId]: newBestTime },
              };
              void saveAndNavigate(next, target);
              return;
            }

            const next = {
              ...profile,
              tokens: profile.tokens + 5,
              completedSudoku: {
                ...profile.completedSudoku,
                [puzzleId]: true,
              },
              sudokuStars: {
                ...profile.sudokuStars,
                [puzzleId]: stars,
              },
              sudokuBestTime: {
                ...profile.sudokuBestTime,
                [puzzleId]: newBestTime,
              },
            };

            void processWinAndNavigate(next, target);
          }}
        />
      );
    }

    if (screen === "puzzle-game" && selectedMathsPuzzle) {
      const puzzle = MATHS_CATALOGUE.find(p => p.level === selectedMathsPuzzle);
      if (puzzle) {
        return (
          <MathsPuzzleGame
            profile={profile}
            puzzle={puzzle}
            onBack={() => setScreen("puzzles-hub")}
            onComplete={(level, mistakes, elapsedSeconds, hintsUsed, playAgain) => {
              void recordQuestEvent({ type: "puzzle" });
              const stars = getPuzzleStars(mistakes, hintsUsed);
              const target: Screen = playAgain ? "puzzle-game" : "puzzles-hub";
              const rawPrevTime = profile.mathsPuzzleBestTime?.[level] ?? (profile.mathsPuzzleBestTime as any)?.[String(level)];
              const prevBestTime = typeof rawPrevTime === "number" ? rawPrevTime : (rawPrevTime ? Number(rawPrevTime) : 0);
              const validElapsed = typeof elapsedSeconds === "number" && elapsedSeconds > 0 ? elapsedSeconds : 1;
              const newBestTime = (!prevBestTime || validElapsed < prevBestTime) ? validElapsed : prevBestTime;

              const isAlreadyCompleted = Boolean(profile.completedMathsPuzzles?.[level] || (profile.completedMathsPuzzles as any)?.[String(level)]);

              if (isAlreadyCompleted) {
                const currentStars = Number(profile.mathsPuzzleStars?.[level] ?? (profile.mathsPuzzleStars as any)?.[String(level)] ?? 0);
                const nextStars = Math.max(currentStars, stars);
                const next = {
                  ...profile,
                  completedMathsPuzzles: {
                    ...profile.completedMathsPuzzles,
                    [level]: true,
                    [String(level)]: true,
                  },
                  mathsPuzzleStars: {
                    ...profile.mathsPuzzleStars,
                    [level]: nextStars,
                    [String(level)]: nextStars,
                  },
                  mathsPuzzleBestTime: {
                    ...profile.mathsPuzzleBestTime,
                    [level]: newBestTime,
                    [String(level)]: newBestTime,
                  },
                };
                void saveAndNavigate(next, target);
                return;
              }

              const next = {
                ...profile,
                tokens: profile.tokens + 5,
                completedMathsPuzzles: {
                  ...profile.completedMathsPuzzles,
                  [level]: true,
                  [String(level)]: true,
                },
                mathsPuzzleStars: {
                  ...profile.mathsPuzzleStars,
                  [level]: stars,
                  [String(level)]: stars,
                },
                mathsPuzzleBestTime: {
                  ...profile.mathsPuzzleBestTime,
                  [level]: newBestTime,
                  [String(level)]: newBestTime,
                },
              };

              void processWinAndNavigate(next, target);
            }}
          />
        );
      }
    }

    if (screen === "math-boss") {
      return (
        <MathBossScreen
          profile={profile}
          onComplete={onMathBossComplete}
          onLeave={onMathBossLeave}
        />
      );
    }

    if (screen === "weekend-boss" && weekend) {
      return (
        <MathBossScreen
          weekend={weekend}
          profile={profile}
          onComplete={finishWeekendBoss}
          onLeave={() => setScreen("home")}
        />
      );
    }

    if (screen === "pet") {
      return <PetScreen tokens={profile.tokens} onBack={() => setScreen("home")} onSpendTokens={spendTokens} />;
    }

    if (screen === "stickers") {
      return <StickerAlbum onBack={() => setScreen("home")} onGrantTokens={grantBonusTokens} />;
    }

    if (screen === "shop") {
      return <Shop tokens={profile.tokens} onBack={() => setScreen("home")} onOpenReport={() => setScreen("parent-report")} />;
    }

    if (screen === "parent-report") {
      return <ParentReport name={profile.playerName || "Your child"} onBack={() => setScreen("home")} />;
    }

    if (screen === "results" && result) {
      return (
        <Results
          result={result}
          isNewBest={newBest}
          tokenBalance={profile.tokens}
          onAgain={() =>
            result.challenge
              ? openChallenge(result.challenge.tier, result.challenge.rapidFire)
              : startGame(result.speedGate?.levelId ?? null)
          }
          onGrantBonusTokens={grantBonusTokens}
          onHome={() => setScreen(result.speedGate ? "journey-map" : "home")}
        />
      );
    }

    if (screen === "settings") {
      return (
        <Settings
          profile={profile}
          onSave={updateSettings}
          onSetReminder={setReminder}
          onBack={() => setScreen("home")}
          onAge={() => setScreen("age")}
          onReset={reset}
          onChangeAvatar={changeAvatar}
          onShop={canShop ? () => setScreen("shop") : undefined}
          onReport={shop.owned.includes(REPORT_ID) ? () => setScreen("parent-report") : undefined}
        />
      );
    }

    if (screen === "howto") {
      return <HowToPlay onBack={() => setScreen("home")} />;
    }

    if (screen === "theme-store") {
      return (
        <ThemeStore
          profile={profile}
          onBack={() => setScreen("home")}
          onActivateTheme={activateTheme}
          onUnlockTheme={unlockTheme}
        />
      );
    }

    return null;
  };

  return (
    <PhoneScreenWrapper
      isNight={isNight}
      paused={GAME_SCREENS.has(screen) || (screen === "friend-challenge" && friendFullScreen)}
      dimmed={!WALLPAPER_SCREENS.has(screen)}
      darkScreen={DARK_SCREENS.has(screen)}
    >
      {renderHubTabs()}
      {!isHubScreen && renderModalOrGame()}
      <ConfirmDialog
        visible={pendingUnlock !== null}
        title={`Unlock ${pendingUnlock?.name ?? "this level"}?`}
        message={`This costs ${pendingUnlock?.cost ?? 0} tokens. You have ${profile.tokens}.`}
        confirmLabel={`Unlock for ${pendingUnlock?.cost ?? 0} tokens`}
        cancelLabel="Not now"
        onConfirm={() => {
          setPendingUnlock(null);
          pendingUnlock?.unlock();
        }}
        onCancel={() => setPendingUnlock(null)}
      />
      {showNavBar && (
        <BottomNavBar
          currentTab={activeTab}
          onSelectTab={(tab) => {
            if (tab === "ai-coach") {
              setSelectedCoachConcept(null);
              setScreen("ai-coach");
            } else if (tab === "journey") {
              setScreen("journey-map");
            } else {
              setScreen(tab);
            }
          }}
          vibrationEnabled={profile?.settings?.vibration ?? true}
        />
      )}
    </PhoneScreenWrapper>
  );
}
