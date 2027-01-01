import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  withSpring,
  Easing,
  cancelAnimation,
} from "react-native-reanimated";
import React, { memo, useEffect, useState } from "react";
import { AGE_GROUPS, AVATARS, LocalProfile, ACHIEVEMENTS, PREMIUM_BADGES, STREAK_MILESTONES, CoachingInsight } from "@/src/game/types";
import { BrandMark, IconButton, ScreenTitle, SoftButton, StatTile } from "@/src/components/ui";
import { makeStyles, useTheme } from "@/src/theme";
import { getCurrentStreak, getStreakMilestone } from "@/src/game/progress";
import { AdBanner } from "@/src/components/AdBanner";
import { DailyGiftCard } from "@/src/components/DailyGiftCard";
import { StreakRescueCard } from "@/src/components/StreakRescueCard";
import { DailyQuestsCard } from "@/src/components/DailyQuestsCard";
import { PetAndStickersRow, WeekendBossCard } from "@/src/components/HomeExtras";
import { weekendBadgeById } from "@/src/game/weekendEvent";
import { ProactiveCoachCard } from "@/src/components/ProactiveCoachCard";
import { localDateString } from "@/src/utils/dates";
import { getPlayerId } from "@/src/game/playerId";
import { aiCoachApi } from "@/src/api/aiCoach";

type HomeProps = {
  profile: LocalProfile;
  onOpenGift: () => void;
  onSetReminder: (hour: number) => Promise<boolean>;
  isActive?: boolean;
  onPlay: () => void;
  onJourney?: () => void;
  onSudoku: () => void;
  onMathsPuzzles: () => void;
  onAICoach: (conceptId?: string) => void;
  onSettings: () => void;
  onAge: () => void;
  onChallenge: (tier: any, rapid?: boolean) => void;
  onDailyChallenge: () => void;
  onLeaderboards: () => void;
  onAchievements: () => void;
  onThemeStore: () => void;
  /** Missing when nothing can be bought, such as on the website. */
  onShop?: () => void;
  onDoubleGift: () => void;
  onRescueStreak: () => void;
  onHowToPlay: () => void;
  onGrantTokens: (amount: number) => void;
  onWeekendBoss: (weekend: string) => void;
  onPet: () => void;
  onStickers: () => void;
};


// Interactive card component that rises 3px on press
function AnimatedPressableCard({
  children,
  onPress,
  style,
  testID,
}: {
  children: React.ReactNode;
  onPress: () => void;
  style?: any;
  testID?: string;
}) {
  const translateY = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const handlePressIn = () => {
    translateY.value = withTiming(-3, { duration: 120 });
  };

  const handlePressOut = () => {
    translateY.value = withSpring(0, { damping: 15 });
  };

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
    >
      <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>
    </Pressable>
  );
}

// Subtle background particles behind the Hero Card
function HeroParticles({ isActive = true }: { isActive?: boolean }) {
  const p1Y = useSharedValue(0);
  const p2Y = useSharedValue(0);

  useEffect(() => {
    if (!isActive) {
      cancelAnimation(p1Y);
      cancelAnimation(p2Y);
      return;
    }
    p1Y.value = withRepeat(
      withSequence(
        withTiming(-8, { duration: 2000, easing: Easing.inOut(Easing.sin) }),
        withTiming(8, { duration: 2000, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );

    p2Y.value = withRepeat(
      withSequence(
        withTiming(10, { duration: 2500, easing: Easing.inOut(Easing.sin) }),
        withTiming(-10, { duration: 2500, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );

    return () => {
      cancelAnimation(p1Y);
      cancelAnimation(p2Y);
    };
  }, [isActive, p1Y, p2Y]);

  const p1Style = useAnimatedStyle(() => ({ transform: [{ translateY: p1Y.value }] }));
  const p2Style = useAnimatedStyle(() => ({ transform: [{ translateY: p2Y.value }] }));

  return (
    <View style={stylesLocal.heroParticleContainer} pointerEvents="none">
      <Animated.Text style={[stylesLocal.heroParticleText, { top: 12, left: 140 }, p1Style]}>
        +
      </Animated.Text>
      <Animated.Text style={[stylesLocal.heroParticleText, { bottom: 16, left: 90 }, p2Style]}>
        ÷
      </Animated.Text>
      <Animated.Text style={[stylesLocal.heroParticleText, { top: 40, right: 100 }, p1Style]}>
        ×
      </Animated.Text>
    </View>
  );
}

// Localized animated counter tile - updates only itself on each frame without re-rendering Home
const AnimatedStatTile = memo(function AnimatedStatTile({
  icon,
  targetValue,
  label,
  color,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  targetValue: number;
  label: string;
  color?: string;
}) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    let animFrame: number | null = null;
    let current = 0;
    const target = Math.max(0, targetValue || 0);

    if (target === 0) {
      setDisplayValue(0);
      return;
    }

    const step = () => {
      if (current < target) {
        current += Math.max(1, Math.ceil((target - current) / 6));
        setDisplayValue(current);
        animFrame = requestAnimationFrame(step);
      } else {
        setDisplayValue(target);
      }
    };

    step();

    return () => {
      if (animFrame) cancelAnimationFrame(animFrame);
    };
  }, [targetValue]);

  return (
    <StatTile
      icon={icon}
      value={String(displayValue)}
      label={label}
      color={color}
    />
  );
});

export function Home({
  profile,
  isActive = true,
  onOpenGift,
  onSetReminder,
  onPlay,
  onJourney,
  onSettings,
  onAge,
  onChallenge,
  onDailyChallenge,
  onLeaderboards,
  onThemeStore,
  onShop,
  onDoubleGift,
  onRescueStreak,
  onHowToPlay,
  onAICoach,
  onSudoku,
  onMathsPuzzles,
  onGrantTokens,
  onWeekendBoss,
  onPet,
  onStickers,
}: HomeProps) {
  const insets = useSafeAreaInsets();
  const { colors, isNight, toggleThemeMode } = useTheme();
  const styles = useStyles();

  const today = localDateString();
  const age = AGE_GROUPS.find((item) => item.id === profile.ageGroup);
  const streak = getCurrentStreak(profile);
  const daysTo3 = Math.max(0, 3 - streak);
  const daysTo7 = Math.max(0, 7 - streak);
  const unlocked3 = streak >= 3;
  const unlocked7 = streak >= 7;
  const is3ClaimedToday = profile.challengeClaims?.["3-day"] === today;
  const is7ClaimedToday = profile.challengeClaims?.["7-day"] === today;
  const dailyDone = profile.dailyChallengeDate === today && profile.dailyChallengeCompleted;
  const instagramUrl = "https://www.instagram.com/bansal_tutorials25?stkn=MWNxaWJlOXVpMzNhMQ==";

  // --- Streak Milestone Progression ---
  const currentMilestone = getStreakMilestone(streak);
  const daysToMilestone = Math.max(0, currentMilestone - streak);
  const milestoneProgress = Math.min(1, streak / currentMilestone);
  const milestoneReached = streak >= currentMilestone;
  const isMaxMilestone = currentMilestone >= STREAK_MILESTONES[STREAK_MILESTONES.length - 1];

  // Milestone label  
  const milestoneLabel = milestoneReached && isMaxMilestone
    ? "🏆 Max streak champion!"
    : milestoneReached
    ? `🎉 ${currentMilestone}-day milestone reached!`
    : `${daysToMilestone} day${daysToMilestone === 1 ? "" : "s"} to ${currentMilestone}-day goal`;

  // Up to 2 equipped badges visible next to name, as icons only. Their names belong on the Badges page.
  const equippedBadgeIds = (profile.equippedBadges && profile.equippedBadges.length > 0)
    ? profile.equippedBadges.slice(0, 2)
    : ([profile.equippedAchievementBadge, profile.equippedPremiumBadge].filter(Boolean) as string[]);

  const activePremiumFrame = equippedBadgeIds
    .map((id) => PREMIUM_BADGES.find((p) => p.id === id))
    .find(Boolean);

  // Streak flame pulse animation
  const flameScale = useSharedValue(1);
  useEffect(() => {
    if (!isActive) return;
    flameScale.value = withRepeat(
      withSequence(
        withTiming(1.18, { duration: 900, easing: Easing.inOut(Easing.quad) }),
        withTiming(1.0, { duration: 900, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      true
    );
    return () => {
      cancelAnimation(flameScale);
      flameScale.value = 1;
    };
  }, [isActive, flameScale]);

  const flameAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: flameScale.value }],
  }));

  // Hero 60 SEC timer pulse animation
  const timerScale = useSharedValue(1);
  useEffect(() => {
    if (!isActive) return;
    timerScale.value = withRepeat(
      withSequence(
        withTiming(1.08, { duration: 1100, easing: Easing.inOut(Easing.sin) }),
        withTiming(1.0, { duration: 1100, easing: Easing.sin })
      ),
      -1,
      true
    );
    return () => {
      cancelAnimation(timerScale);
      timerScale.value = 1;
    };
  }, [isActive, timerScale]);

  const timerAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: timerScale.value }],
  }));

  // Token icon tiny bounce when tokens change
  const tokenScale = useSharedValue(1);
  useEffect(() => {
    tokenScale.value = withSequence(
      withSpring(1.3, { damping: 4, stiffness: 200 }),
      withSpring(1.0, { damping: 8, stiffness: 150 })
    );
  }, [profile.tokens]);

  const tokenAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: tokenScale.value }],
  }));

  const [coachInsight, setCoachInsight] = useState<CoachingInsight | null>(null);

  useEffect(() => {
    // Check for proactive coaching recommendations
    aiCoachApi.getProactiveInsight(getPlayerId()).then((ins) => {
      if (ins?.has_insight) setCoachInsight(ins);
    }).catch(() => {});
  }, [profile.playerName]);

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 10,
          paddingBottom: insets.bottom + 80,
          paddingHorizontal: 16,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header Bar */}
        <View style={styles.topbar}>
          <View />
          <View style={styles.actions}>
            <IconButton
              name={isNight ? "moon" : "sunny"}
              label={isNight ? "Switch to Day Mode" : "Switch to Night Mode"}
              color={isNight ? "#FBBF24" : "#F59E0B"}
              onPress={() => toggleThemeMode?.()}
            />
            <IconButton name="settings-outline" label="Open settings" onPress={onSettings} />
          </View>
        </View>

        {/* Space revealing character artwork (Astronaut / Boy) */}
        <View style={{ height: 130 }} pointerEvents="none" />

        {/* Greetings Header with Equipped Badges (Up to 2) */}
        <View style={[styles.greetingCard, isNight ? styles.greetingCardNight : styles.greetingCardDay]}>
          <View style={styles.playerCardRow}>
            <View
              style={[
                styles.playerAvatarContainer,
                isNight ? styles.playerAvatarContainerNight : styles.playerAvatarContainerDay,
                activePremiumFrame && {
                  borderColor: activePremiumFrame.borderColor,
                  borderWidth: 3.5,
                  backgroundColor: activePremiumFrame.gradient?.[0] || "#1E1B4B",
                },
              ]}
            >
              <Text style={styles.playerAvatarEmoji}>
                {(profile.avatar && AVATARS.find((a) => a.id === profile.avatar)?.emoji) ||
                  equippedBadgeIds.map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.emoji).find(Boolean) || "👤"}
              </Text>
            </View>

            <View style={{ flex: 1 }}>
              <View style={styles.nameRow}>
                <Text style={styles.greetingTitle}>
                  Hello, {profile.playerName || "Player"}!
                </Text>
                {equippedBadgeIds.map((id) => {
                  const ach = ACHIEVEMENTS.find((a) => a.id === id) ?? weekendBadgeById(id);
                  if (ach) {
                    return (
                      <View key={id} accessible accessibilityLabel={`${ach.title} badge`} style={styles.equippedBadgePill}>
                        <Text style={styles.equippedBadgeText}>{ach.emoji}</Text>
                      </View>
                    );
                  }
                  const prem = PREMIUM_BADGES.find((p) => p.id === id);
                  if (prem) {
                    return (
                      <View key={id} accessible accessibilityLabel={`${prem.name} frame`} style={[styles.equippedFramePill, { backgroundColor: prem.borderColor }]}>
                        <Text style={styles.equippedFrameText}>✨</Text>
                      </View>
                    );
                  }
                  return null;
                })}
              </View>
              <Text style={styles.greetingSubtitle}>
                {age?.label ?? "Your pace"} · {age?.topics ?? "Choose your level in settings"}
              </Text>
            </View>
          </View>
        </View>

        {/* Proactive AI Coach Recommendation Card */}
        {coachInsight && coachInsight.has_insight ? (
          <ProactiveCoachCard
            insight={coachInsight}
            onFixWeakness={(cid) => onAICoach(cid)}
            onDismiss={() => setCoachInsight({ has_insight: false })}
          />
        ) : null}

        <DailyGiftCard profile={profile} isActive={isActive} onOpenGift={onOpenGift} onDoubleGift={onDoubleGift} onSetReminder={onSetReminder} />

        <StreakRescueCard onRescue={onRescueStreak} />

        {/* Streak System Card with 3-Day & 7-Day Interactive Challenges */}
        <View style={[styles.streakCard, isNight ? styles.streakCardNight : styles.streakCardDay]}>

          <View style={styles.streakHeader}>
            <Animated.View style={[styles.streakIcon, flameAnimatedStyle]}>
              <Ionicons name="flame" size={24} color={colors.warning} />
            </Animated.View>
            <View style={styles.streakCopy}>
              <Text style={styles.streakTitle}>
                {streak > 0 ? `${streak}-day streak` : "Start your streak"}
              </Text>
              <Text testID="home-streak-countdown" style={styles.streakSub}>
                {milestoneReached && isMaxMilestone
                  ? "Ultimate streak champion!"
                  : milestoneReached
                  ? `${currentMilestone}-day milestone reached! Keep going!`
                  : currentMilestone <= 7
                  ? (unlocked7
                    ? "Blitz master unlocked!"
                    : unlocked3
                    ? `3-day unlocked · ${daysTo7} day${daysTo7 === 1 ? "" : "s"} to Blitz master`
                    : `${daysTo3} day${daysTo3 === 1 ? "" : "s"} to Quickfire · ${daysTo7} to Blitz master`)
                  : `Next goal: ${currentMilestone}-day streak (${daysToMilestone}d remaining)`}
              </Text>
            </View>
            <Text style={styles.streakCount}>{streak}/{currentMilestone}</Text>
          </View>

          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.max(8, milestoneProgress * 100)}%` }]}>
              <Text style={styles.rocketOnTrack}>🚀</Text>
            </View>
          </View>

          {/* Milestone label */}
          <View style={styles.streakFoot}>
            <Text style={styles.streakFootText}>
              {milestoneLabel}
            </Text>
            <Text style={styles.streakFootText}>
              {streak}/{currentMilestone}
            </Text>
          </View>

          {/* Streak Challenges Section */}
          <View style={styles.streakChallengesBox}>
            <View style={[styles.headingPill, isNight ? styles.headingPillNightAmber : styles.headingPillDayAmber]}>
              <Ionicons name="flash" size={12} color={isNight ? "#FCD34D" : "#D97706"} />
              <Text style={[styles.headingPillText, { color: isNight ? "#FDE68A" : "#B45309" }]}>
                STREAK CHALLENGES
              </Text>
            </View>

            {/* 3-Day Streak Challenge Card */}
            <View style={[styles.streakChallengeCard, isNight ? styles.streakChallengeCardNight : styles.streakChallengeCardDay]}>
              <View style={[styles.streakChallengeBadge, isNight ? styles.streakBadgeNight : styles.streakBadgeDayAmber]}>
                <Text style={styles.streakChallengeBadgeText}>⚡</Text>
              </View>
              <View style={styles.streakChallengeInfo}>
                <Text style={styles.streakChallengeName}>3-Day Quickfire</Text>
                <Text style={styles.streakChallengeDesc}>
                  {unlocked3 ? "Test your speed · +20 tokens" : `Need 3-day streak (${daysTo3}d remaining)`}
                </Text>
              </View>
              {is3ClaimedToday ? (
                <View style={styles.challengeClaimedPill}>
                  <Text style={styles.challengeClaimedText}>✓ Done</Text>
                </View>
              ) : unlocked3 ? (
                <View style={{ flexDirection: "row", gap: 5 }}>
                  <Pressable
                    testID="play-streak-3"
                    onPress={() => onChallenge("3-day")}
                    style={({ pressed }) => [styles.challengePlayBtn, { opacity: pressed ? 0.75 : 1 }]}
                  >
                    <Text style={styles.challengePlayBtnText}>Play →</Text>
                  </Pressable>
                  <Pressable
                    testID="play-streak-3-rapid"
                    onPress={() => onChallenge("3-day", true)}
                    style={({ pressed }) => [styles.rapidPlayBtn, { opacity: pressed ? 0.75 : 1 }]}
                  >
                    <Text style={styles.rapidPlayBtnText}>🔥 Rapid</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={[styles.challengeLockedPill, isNight ? styles.challengeLockedPillNight : styles.challengeLockedPillDay]}>
                  <Text style={isNight ? styles.challengeLockedTextNight : styles.challengeLockedTextDay}>🔒 {daysTo3}d</Text>
                  <Ionicons name="chevron-forward" size={13} color={isNight ? "#94A3B8" : "#64748B"} />
                </View>
              )}
            </View>

            {/* 7-Day Blitz Master Challenge Card */}
            <View style={[styles.streakChallengeCard, isNight ? styles.streakChallengeCardNight : styles.streakChallengeCardDay]}>
              <View style={[styles.streakChallengeBadge, isNight ? styles.streakBadgeNight : styles.streakBadgeDayViolet]}>
                <Text style={styles.streakChallengeBadgeText}>👑</Text>
              </View>
              <View style={styles.streakChallengeInfo}>
                <Text style={styles.streakChallengeName}>7-Day Blitz Master</Text>
                <Text style={styles.streakChallengeDesc}>
                  {unlocked7 ? "Ultimate test · +30 tokens" : `Need 7-day streak (${daysTo7}d remaining)`}
                </Text>
              </View>
              {is7ClaimedToday ? (
                <View style={styles.challengeClaimedPill}>
                  <Text style={styles.challengeClaimedText}>✓ Done</Text>
                </View>
              ) : unlocked7 ? (
                <View style={{ flexDirection: "row", gap: 5 }}>
                  <Pressable
                    testID="play-streak-7"
                    onPress={() => onChallenge("7-day")}
                    style={({ pressed }) => [styles.challengePlayBtn, { opacity: pressed ? 0.75 : 1 }]}
                  >
                    <Text style={styles.challengePlayBtnText}>Play →</Text>
                  </Pressable>
                  <Pressable
                    testID="play-streak-7-rapid"
                    onPress={() => onChallenge("7-day", true)}
                    style={({ pressed }) => [styles.rapidPlayBtn, { opacity: pressed ? 0.75 : 1 }]}
                  >
                    <Text style={styles.rapidPlayBtnText}>🔥 Rapid</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={[styles.challengeLockedPill, isNight ? styles.challengeLockedPillNight : styles.challengeLockedPillDay]}>
                  <Text style={isNight ? styles.challengeLockedTextNight : styles.challengeLockedTextDay}>🔒 {daysTo7}d</Text>
                  <Ionicons name="chevron-forward" size={13} color={isNight ? "#94A3B8" : "#64748B"} />
                </View>
              )}
            </View>
          </View>

          {/* Tokens & How to Play Chip */}
          <View testID="home-token-badge" style={styles.tokenBar}>
            <Animated.View style={[styles.tokenIcon, isNight ? styles.tokenIconNight : styles.tokenIconDay, tokenAnimatedStyle]}>
              <Ionicons name="star" size={15} color="#FFFFFF" />
            </Animated.View>
            <View style={styles.tokenCopy}>
              <Text style={styles.tokenValue}>{profile.tokens}</Text>
              <Text style={styles.tokenLabel}>{onShop ? "tokens" : "tokens earned"}</Text>
            </View>
            {onShop && (
              <Pressable
                testID="home-shop"
                accessibilityRole="button"
                accessibilityLabel="Shop"
                onPress={onShop}
                hitSlop={6}
                style={({ pressed }) => [
                  styles.howToChip,
                  isNight ? styles.howToChipNight : styles.howToChipDay,
                  { opacity: pressed ? 0.75 : 1 },
                ]}
              >
                <Ionicons name="bag-handle" size={15} color={isNight ? "#A5B4FC" : "#D97706"} />
                <Text style={[styles.howToChipText, isNight ? styles.howToChipTextNight : styles.howToChipTextDay]}>Shop</Text>
              </Pressable>
            )}
            <Pressable
              testID="home-how-to-play"
              onPress={onHowToPlay}
              style={({ pressed }) => [
                styles.howToChip,
                isNight ? styles.howToChipNight : styles.howToChipDay,
                { opacity: pressed ? 0.75 : 1 },
              ]}
            >
              <Ionicons name="help-circle" size={15} color={isNight ? "#A5B4FC" : "#D97706"} />
              <Text style={[styles.howToChipText, isNight ? styles.howToChipTextNight : styles.howToChipTextDay]}>
                How to play
              </Text>
              <Ionicons name="chevron-forward" size={13} color={isNight ? "#A5B4FC" : "#D97706"} />
            </Pressable>
          </View>
        </View>

        <DailyQuestsCard
          age={profile.ageGroup}
          isActive={isActive}
          onGrantTokens={onGrantTokens}
          onGo={(target) => {
            if (target === "daily") onDailyChallenge();
            else if (target === "kingdom") onJourney?.();
            else if (target === "sudoku") onSudoku();
            else if (target === "puzzle") onMathsPuzzles();
            else onPlay();
          }}
        />

        <PetAndStickersRow onPet={onPet} onStickers={onStickers} />
        <WeekendBossCard isActive={isActive} onFight={onWeekendBoss} />

        {/* FunGanit Kingdom Adventure Card */}
        {onJourney && (
          <AnimatedPressableCard
            testID="home-kingdom-journey"
            onPress={onJourney}
            style={[
              styles.dailyCard,
              isNight ? styles.kingdomCardNight : styles.kingdomCardDay,
            ]}
          >
            <View style={styles.dailyHeaderRow}>
              <View style={[styles.headingPill, isNight ? styles.headingPillNightIndigo : styles.headingPillDayIndigo]}>
                <Ionicons name="map" size={13} color={isNight ? "#A5B4FC" : "#4F46E5"} />
                <Text style={[styles.headingPillText, { color: isNight ? "#C7D2FE" : "#4338CA" }]}>FUNGANIT KINGDOM</Text>
              </View>
              <View style={[styles.dailyRewardPill, { backgroundColor: isNight ? "rgba(245, 158, 11, 0.2)" : "#FEF3C7", borderColor: isNight ? "#F59E0B" : "#FDE68A", borderWidth: 1 }]}>
                <Text style={{ color: isNight ? "#FCD34D" : "#B45309", fontSize: 11, fontWeight: "800" }}>⭐ 5 Realms • 100 Levels</Text>
              </View>
            </View>

            <View style={styles.dailyBody}>
              <View style={[styles.calendarDateBadge, { backgroundColor: isNight ? "#4338CA" : "#E0E7FF", borderColor: "#818CF8" }]}>
                <Text style={{ fontSize: 24 }}>🏰</Text>
              </View>
              <View style={styles.dailyCopy}>
                <Text style={[styles.dailyTitle, { color: isNight ? "#FFFFFF" : "#1E1B4B" }]}>Character Adventure</Text>
                <Text style={[styles.dailySub, { color: isNight ? "#C7D2FE" : "#4338CA" }]}>
                  Travel across realms with your hero, conquer bosses, and earn stars!
                </Text>
              </View>
              <View style={styles.dailyTrophyBadge}>
                <Text style={{ fontSize: 26 }}>👑</Text>
              </View>
            </View>

            <View style={styles.dailyFooter}>
              <View style={[styles.dailyBtn, { backgroundColor: "#4F46E5" }]}>
                <Text style={[styles.dailyBtnText, { color: "#FFFFFF" }]}>Enter Kingdom Journey</Text>
                <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
              </View>
            </View>
          </AnimatedPressableCard>
        )}

        {/* Daily Challenge Card */}
        <AnimatedPressableCard
          testID="home-daily-challenge"
          onPress={onDailyChallenge}
          style={[styles.dailyCard, isNight ? styles.dailyCardNight : styles.dailyCardDay]}
        >
          <View style={styles.dailyHeaderRow}>
            <View style={[styles.headingPill, isNight ? styles.headingPillNightRed : styles.headingPillDayRed]}>
              <Ionicons name="calendar" size={13} color={isNight ? "#FCA5A5" : "#EA580C"} />
              <Text style={[styles.headingPillText, { color: isNight ? "#FECACA" : "#C2410C" }]}>
                DAILY CHALLENGE
              </Text>
            </View>
            <View style={[styles.dailyRewardPill, dailyDone && styles.dailyRewardPillDone]}>
              <Ionicons
                name={dailyDone ? "checkmark-circle" : "flash"}
                size={13}
                color={dailyDone ? "#10B981" : isNight ? "#FCD34D" : "#D97706"}
              />
              <Text style={[styles.dailyRewardText, dailyDone && { color: "#10B981" }, !dailyDone && !isNight && { color: "#B45309" }]}>
                {dailyDone ? `Done (${profile.dailyChallengeScore || 35} pts)` : "+5 Tokens"}
              </Text>
            </View>
          </View>

          <View style={styles.dailyBody}>
            {/* Realistic calendar date flip badge */}
            <View style={styles.calendarDateBadge}>
              <View style={styles.calendarMonthHeader}>
                <Text style={styles.calendarMonthText}>
                  {["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"][new Date().getMonth()]}
                </Text>
              </View>
              <View style={styles.calendarDayContainer}>
                <Text style={styles.calendarDayText}>
                  {new Date().getDate()}
                </Text>
              </View>
            </View>

            <View style={styles.dailyCopy}>
              <Text style={styles.dailyTitle}>Daily Math Sprint</Text>
              <Text style={styles.dailySub}>
                {dailyDone
                  ? `Completed today! Your score was ${profile.dailyChallengeScore || 35} pts. Tap to play again.`
                  : "Solve rapid arithmetic problems in 1 min. Keep your brain razor sharp!"}
              </Text>
            </View>

            {/* Daily Trophy badge */}
            <View style={styles.dailyTrophyBadge}>
              <Text style={{ fontSize: 28 }}>🏆</Text>
            </View>
          </View>

          <View style={styles.dailyFooter}>
            <View style={[styles.dailyBtn, dailyDone && styles.dailyBtnDone]}>
              <Text style={[styles.dailyBtnText, dailyDone && styles.dailyBtnTextDone]}>
                {dailyDone ? "Play Sprint Again" : "Play Daily Challenge"}
              </Text>
              <Ionicons
                name="arrow-forward"
                size={16}
                color={dailyDone ? colors.onSurface : colors.onBrandPrimary}
              />
            </View>
          </View>
        </AnimatedPressableCard>

        {/* Hero 60 SEC Challenge Card with Rising Hover Effect */}
        <AnimatedPressableCard testID="play-challenge" onPress={onPlay} style={[styles.hero, isNight ? styles.heroNight : styles.heroDay]}>
          <HeroParticles isActive={isActive} />
          <View style={styles.heroCopy}>
            <View style={styles.heroKickerPill}>
              <Ionicons name="time" size={12} color="#FEF08A" />
              <Text style={styles.heroKicker}>60-SECOND CHALLENGE</Text>
            </View>
            <Text style={styles.heroTitle}>How fast can you think?</Text>
            <Text style={styles.heroSub}>Answer as many as you can before time runs out.</Text>
            <View style={styles.heroCta}>
              <Text style={styles.heroCtaText}>Play now</Text>
              <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
            </View>
          </View>

          <Animated.View style={[styles.heroOrb, timerAnimatedStyle]}>
            <Text style={styles.heroOrbText}>60</Text>
            <Text style={styles.heroOrbLabel}>SEC</Text>
          </Animated.View>
        </AnimatedPressableCard>

        {/* Progress & Stats Section directly adjacent to 60-sec challenge */}
        <View style={styles.sectionHeading}>
          <View style={[styles.headingPill, isNight ? styles.headingPillNightBlue : styles.headingPillDayBlue]}>
            <Ionicons name="bar-chart" size={13} color={isNight ? "#93C5FD" : "#0284C7"} />
            <Text style={[styles.headingPillText, { color: isNight ? "#BAE6FD" : "#0369A1" }]}>
              YOUR PROGRESS
            </Text>
          </View>
          <SoftButton onPress={onAge} icon="options-outline">
            Change level
          </SoftButton>
        </View>
        <View style={styles.stats}>
          <AnimatedStatTile
            icon="trophy"
            targetValue={profile.personalBest || 0}
            label="Personal best"
            color={isNight ? "rgba(245, 158, 11, 0.15)" : "#FFFBEB"}
          />
          <AnimatedStatTile
            icon="sparkles"
            targetValue={profile.totalXp || 0}
            label="Total XP"
            color={isNight ? "rgba(124, 58, 237, 0.15)" : "#F5F3FF"}
          />
          <StatTile
            icon="flash"
            value={String(Math.max(profile.bestStreak, streak))}
            label="Best streak"
            color={isNight ? "rgba(16, 185, 129, 0.15)" : "#ECFDF5"}
          />
        </View>

        <View style={styles.moreRow}>
          <SoftButton testID="home-leaderboards" onPress={onLeaderboards} icon="podium-outline" style={styles.moreBtn}>
            Leaderboards
          </SoftButton>
          <SoftButton testID="home-themes" onPress={onThemeStore} icon="color-palette-outline" style={styles.moreBtn}>
            Themes
          </SoftButton>
        </View>

        <Text style={styles.tip}>
          <Ionicons name="bulb-outline" size={15} color={colors.brandPrimary} /> Fast answers earn a speed bonus.
        </Text>

        {/* Footer Presenter */}
        <View style={styles.presenter}>
          <Text style={styles.presenterText}>
            Presented by <Text style={styles.presenterStrong}>Bansal Tutorials</Text>
          </Text>
          <Pressable
            testID="instagram-link"
            accessibilityRole="link"
            accessibilityLabel="Open Bansal Tutorials on Instagram"
            onPress={() => Linking.openURL(instagramUrl)}
            style={({ pressed }) => [styles.instagram, { opacity: pressed ? 0.65 : 1 }]}
          >
            <Ionicons name="logo-instagram" size={17} color={colors.info} />
            <Text style={styles.instagramText}>@bansal_tutorials25</Text>
          </Pressable>
        </View>
        <AdBanner isActive={isActive} />
      </ScrollView>
    </View>
  );
}

const stylesLocal = {
  heroParticleContainer: {
    ...stylesLocalAbsolute,
  },
  heroParticleText: {
    position: "absolute" as const,
    color: "rgba(255, 255, 255, 0.25)",
    fontSize: 22,
    fontWeight: "900" as const,
  },
};

function stylesLocalAbsolute() {
  return { position: "absolute" as const, top: 0, left: 0, right: 0, bottom: 0 };
}

const useStyles = makeStyles((colors: any) => ({
  root: { flex: 1, backgroundColor: "transparent" },
  topbar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  actions: { flexDirection: "row", gap: 8 },
  greetingCard: {
    borderRadius: 20,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1.5,
  },
  greetingCardNight: {
    backgroundColor: "rgba(12, 18, 42, 0.78)",
    borderColor: "rgba(59, 130, 246, 0.32)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
  },
  greetingCardDay: {
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderColor: "rgba(0, 0, 0, 0.06)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
  },
  playerCardRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  playerAvatarContainer: {
    width: 52,
    height: 52,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  playerAvatarContainerDay: {
    backgroundColor: "#EFF6FF",
    borderWidth: 2,
    borderColor: "#BFDBFE",
    shadowColor: "#3B82F6",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
  },
  playerAvatarContainerNight: {
    backgroundColor: "rgba(30, 41, 59, 0.8)",
    borderWidth: 2,
    borderColor: "rgba(99, 102, 241, 0.4)",
  },
  playerAvatarEmoji: { fontSize: 26 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  greetingTitle: { color: colors.onSurface, fontSize: 22, fontWeight: "900" },
  greetingSubtitle: { color: colors.muted, fontSize: 12, fontWeight: "600", marginTop: 2 },
  equippedBadgePill: {
    backgroundColor: colors.brandSecondary + "33",
    borderWidth: 1,
    borderColor: colors.brandSecondary,
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  equippedBadgeText: { color: colors.onSurface, fontSize: 15, fontWeight: "800" },
  equippedFramePill: {
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  equippedFrameText: { color: "#FFFFFF", fontSize: 15, fontWeight: "900" },
  streakCard: {
    borderRadius: 22,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1.5,
  },
  streakCardNight: {
    backgroundColor: "rgba(12, 17, 38, 0.82)",
    borderColor: "rgba(59, 130, 246, 0.28)",
  },
  streakCardDay: {
    backgroundColor: "rgba(255, 255, 255, 0.90)",
    borderColor: "rgba(0, 0, 0, 0.06)",
  },
  streakHeader: { flexDirection: "row", alignItems: "center", gap: 11 },
  streakIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: "rgba(255, 183, 3, 0.15)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: colors.warning,
  },
  streakCopy: { flex: 1, gap: 3 },
  streakTitle: { color: colors.onSurface, fontSize: 16, fontWeight: "800" },
  streakSub: { color: colors.muted, fontSize: 12, fontWeight: "600" },
  streakCount: { color: colors.brandPrimary, fontSize: 17, fontWeight: "900" },
  progressTrack: {
    height: 9,
    borderRadius: 99,
    backgroundColor: colors.surfaceTertiary,
    marginTop: 17,
    overflow: "visible",
    position: "relative",
  },
  progressFill: {
    height: "100%",
    backgroundColor: colors.warning,
    borderRadius: 99,
    position: "relative",
  },
  rocketOnTrack: {
    position: "absolute",
    right: -10,
    top: -7,
    fontSize: 16,
  },
  streakFoot: { flexDirection: "row", justifyContent: "space-between", marginTop: 9 },
  streakFootText: { color: colors.muted, fontSize: 10, fontWeight: "700" },
  // Streak challenges inside streak card
  streakChallengesBox: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    gap: 8,
  },
  streakChallengesTitle: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1,
    marginBottom: 2,
  },
  streakChallengeCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    padding: 10,
    gap: 10,
    borderWidth: 1,
  },
  streakChallengeCardNight: {
    backgroundColor: "rgba(18, 24, 52, 0.78)",
    borderColor: "rgba(59, 130, 246, 0.22)",
  },
  streakChallengeCardDay: {
    backgroundColor: "rgba(255, 255, 255, 0.82)",
    borderColor: "rgba(0, 0, 0, 0.06)",
  },
  streakChallengeBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  streakBadgeNight: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
  },
  streakBadgeDayAmber: {
    backgroundColor: "#FEF3C7",
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  streakBadgeDayViolet: {
    backgroundColor: "#EDE9FE",
    borderWidth: 1,
    borderColor: "#DDD6FE",
  },
  streakChallengeBadgeText: {
    fontSize: 18,
  },
  streakChallengeInfo: {
    flex: 1,
    gap: 2,
  },
  streakChallengeName: {
    color: colors.onSurface,
    fontSize: 13,
    fontWeight: "900",
  },
  streakChallengeDesc: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "600",
  },
  challengePlayBtn: {
    backgroundColor: colors.brandPrimary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    minHeight: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  challengePlayBtnText: {
    color: colors.onBrandPrimary,
    fontSize: 12,
    fontWeight: "900",
  },
  rapidPlayBtn: {
    backgroundColor: colors.warning,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    minHeight: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  rapidPlayBtnText: {
    color: "#1A1A1A",
    fontSize: 11,
    fontWeight: "900",
  },
  challengeClaimedPill: {
    backgroundColor: colors.success + "22",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.success,
  },
  challengeClaimedText: {
    color: colors.success,
    fontSize: 11,
    fontWeight: "900",
  },
  challengeLockedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 99,
  },
  challengeLockedPillDay: {
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  challengeLockedPillNight: {
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
  },
  challengeLockedTextDay: {
    color: "#475569",
    fontSize: 11,
    fontWeight: "700",
  },
  challengeLockedTextNight: {
    color: "#CBD5E1",
    fontSize: 11,
    fontWeight: "700",
  },

  // Daily Challenge Card styling
  dailyCard: {
    borderRadius: 22,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1.5,
    gap: 10,
  },
  dailyCardNight: {
    backgroundColor: "rgba(12, 17, 38, 0.82)",
    borderColor: "rgba(59, 130, 246, 0.28)",
  },
  dailyCardDay: {
    backgroundColor: "rgba(255, 255, 255, 0.90)",
    borderColor: "rgba(0, 0, 0, 0.06)",
  },
  kingdomCardDay: {
    backgroundColor: "#EEF2FF",
    borderColor: "#818CF8",
    borderWidth: 2,
    shadowColor: "#6366F1",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  kingdomCardNight: {
    backgroundColor: "#1E1B4B",
    borderColor: "#6366F1",
    borderWidth: 2,
  },
  dailyHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dailyTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dailyTagText: {
    color: colors.brandPrimary,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1,
  },
  dailyRewardPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  dailyRewardPillDone: {
    backgroundColor: colors.success + "22",
  },
  dailyRewardText: {
    color: "#D97706",
    fontSize: 11,
    fontWeight: "900",
  },
  dailyBody: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  calendarDateBadge: {
    width: 44,
    height: 48,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.4)",
    backgroundColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  calendarMonthHeader: {
    backgroundColor: "#EF4444",
    paddingVertical: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  calendarMonthText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  calendarDayContainer: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  calendarDayText: {
    color: "#1E293B",
    fontSize: 16,
    fontWeight: "900",
  },
  dailyTrophyBadge: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  dailyIconBadge: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.brandPrimary + "18",
    alignItems: "center",
    justifyContent: "center",
  },
  dailyIconText: {
    fontSize: 24,
  },
  dailyCopy: {
    flex: 1,
    gap: 3,
  },
  dailyTitle: {
    color: colors.onSurface,
    fontSize: 17,
    fontWeight: "900",
  },
  dailySub: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16,
  },
  dailyFooter: {
    marginTop: 2,
  },
  dailyBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: colors.brandPrimary,
    paddingVertical: 11,
    borderRadius: 14,
  },
  dailyBtnDone: {
    backgroundColor: colors.surfaceTertiary,
  },
  dailyBtnText: {
    color: colors.onBrandPrimary,
    fontSize: 13,
    fontWeight: "900",
  },
  dailyBtnTextDone: {
    color: colors.onSurface,
  },
  moreRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  moreBtn: { flex: 1, paddingHorizontal: 10 },
  tokenBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  tokenIcon: {
    width: 32,
    height: 32,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  tokenIconDay: {
    backgroundColor: "#F59E0B",
    shadowColor: "#F59E0B",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
  },
  tokenIconNight: {
    backgroundColor: "#6366F1",
  },
  tokenCopy: { flex: 1 },
  tokenValue: { color: colors.onSurface, fontSize: 16, fontWeight: "900" },
  tokenLabel: { color: colors.muted, fontSize: 11, fontWeight: "700" },
  howToChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    minHeight: 32,
    borderRadius: 99,
  },
  howToChipDay: {
    backgroundColor: "#FEF3C7",
    borderWidth: 1.2,
    borderColor: "#FDE68A",
    shadowColor: "#F59E0B",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
  },
  howToChipNight: {
    backgroundColor: "rgba(99, 102, 241, 0.22)",
    borderWidth: 1.2,
    borderColor: "rgba(129, 140, 248, 0.4)",
  },
  howToChipText: { fontSize: 12, fontWeight: "900" },
  howToChipTextDay: { color: "#B45309" },
  howToChipTextNight: { color: "#E0E7FF" },
  hero: {
    minHeight: 184,
    borderRadius: 26,
    padding: 22,
    flexDirection: "row",
    overflow: "hidden",
    marginBottom: 16,
    elevation: 6,
  },
  heroDay: {
    backgroundColor: "#FF6B35",
    shadowColor: "#FF6B35",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
  },
  heroNight: {
    backgroundColor: "#4F46E5",
    shadowColor: "#4F46E5",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
  },
  heroCopy: { flex: 1, zIndex: 1, gap: 7 },
  heroKickerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(0, 0, 0, 0.18)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    alignSelf: "flex-start",
  },
  heroKicker: { color: "#FEF08A", fontSize: 11, fontWeight: "900", letterSpacing: 1.2 },
  heroTitle: { color: colors.onBrandPrimary, fontSize: 24, lineHeight: 29, fontWeight: "900", maxWidth: 215 },
  heroSub: { color: colors.brandTertiary, fontSize: 12, lineHeight: 17, maxWidth: 210 },
  heroCta: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  heroCtaText: { color: colors.onBrandPrimary, fontSize: 14, fontWeight: "900" },
  heroOrb: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: colors.brandSecondary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 11,
    marginRight: -24,
    shadowColor: colors.brandSecondary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
  },
  heroOrbText: { color: colors.onBrandSecondary, fontSize: 40, lineHeight: 42, fontWeight: "900" },
  heroOrbLabel: { color: colors.onBrandSecondary, fontSize: 12, fontWeight: "900", letterSpacing: 2 },
  headingPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    alignSelf: "flex-start",
  },
  headingPillText: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  headingPillDayAmber: {
    backgroundColor: "#FEF3C7",
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  headingPillNightAmber: {
    backgroundColor: "rgba(245, 158, 11, 0.2)",
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.4)",
  },
  headingPillDayIndigo: {
    backgroundColor: "#EEF2FF",
    borderWidth: 1,
    borderColor: "#C7D2FE",
  },
  headingPillNightIndigo: {
    backgroundColor: "rgba(99, 102, 241, 0.2)",
    borderWidth: 1,
    borderColor: "rgba(99, 102, 241, 0.4)",
  },
  headingPillDayRed: {
    backgroundColor: "#FFF1F2",
    borderWidth: 1,
    borderColor: "#FECDD3",
  },
  headingPillNightRed: {
    backgroundColor: "rgba(239, 68, 68, 0.2)",
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.4)",
  },
  headingPillDayBlue: {
    backgroundColor: "#F0F9FF",
    borderWidth: 1,
    borderColor: "#BAE6FD",
  },
  headingPillNightBlue: {
    backgroundColor: "rgba(56, 189, 248, 0.2)",
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.4)",
  },
  sectionHeading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 12,
  },
  sectionTitle: { color: colors.onSurface, fontSize: 19, fontWeight: "900" },
  stats: { flexDirection: "row", gap: 9 },
  tip: { color: colors.muted, fontSize: 12, fontWeight: "700", textAlign: "center", marginTop: 22 },
  presenter: {
    alignItems: "center",
    gap: 8,
    marginTop: 26,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  presenterText: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  presenterStrong: { color: colors.onSurface, fontWeight: "900" },
  instagram: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 12 },
  instagramText: { color: colors.info, fontSize: 12, fontWeight: "900" },
}));
