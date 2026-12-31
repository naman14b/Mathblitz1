import { useEffect } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { SharedValue, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PetArt } from "@/src/components/PetArt";
import { useCollection } from "@/src/game/collectionStore";
import { petLevel, PETS, petStage } from "@/src/game/pet";
import { playSound } from "@/src/game/sounds";
import { Confetti, Sparks } from "../components/effects";
import { INK, ON_SCENE, PLAY, PLAY_EDGE, SOFT_INK } from "../components/kingdomStyle";
import { SceneBackground } from "../components/SceneBackground";
import { starChest, STARS_PER_CHEST } from "../kingdomRules";
import { useKingdom } from "../kingdomStore";
import { MODE_INFO, playsToGoal } from "../levelModes";
import { getCachedJourneyState } from "../storage";
import { LevelResultData } from "../types";
import { getLevelDef, getWorldForLevel } from "../worlds";

type WinSummaryProps = {
  result: LevelResultData;
  petXpBefore: number;
  onNextLevel: () => void;
  onReplay: () => void;
  onBackToMap: () => void;
  onReview: () => void;
};

/** The end of a level: stars, rewards, how close the next chest is, and the next level. */
export function WinSummary({ result, petXpBefore, onNextLevel, onReplay, onBackToMap, onReview }: WinSummaryProps) {
  const insets = useSafeAreaInsets();
  const { completed, stars, levelId } = result;
  const level = getLevelDef(levelId);
  const world = getWorldForLevel(levelId);
  const next = getLevelDef(levelId + 1);
  const isBoss = level.mode === "boss";

  useEffect(() => {
    playSound(completed ? "levelup" : "gameover");
  }, [completed]);

  const mode = level.mode ?? "quiz";
  const tip = playsToGoal(mode)
    ? `You got ${result.correctAnswers} of ${level.questionCount}. Helpers can save a hard round!`
    : `You got ${result.correctAnswers} right. You need ${Math.ceil(level.questionCount * 0.75)} of ${level.questionCount}.`;

  return (
    <View style={styles.fill} testID="kingdom-result">
      <SceneBackground worldNumber={world.worldNumber} moving={false} dim={0.58} />
      <ScrollView contentContainerStyle={[styles.page, { paddingTop: insets.top + 18, paddingBottom: insets.bottom + 18 }]} showsVerticalScrollIndicator={false}>
        {completed ? <Stars stars={stars} /> : <Text style={styles.heart}>💔</Text>}
        <Text style={styles.title}>{!completed ? "So close!" : isBoss ? `${world.name} is yours!` : `Level ${levelId} complete!`}</Text>
        {!completed && <Text style={styles.tip}>{tip}</Text>}
        {completed && (
          <View style={styles.card}>
            <ChestRow />
            <View style={styles.rewards}>
              {result.tokensEarned > 0 && <Text style={styles.reward}>🪙 +{result.tokensEarned}</Text>}
              <Text style={styles.reward}>✨ +{result.xpEarned} XP</Text>
              <Text style={styles.reward}>⏱ {result.timeTakenSeconds}s</Text>
            </View>
            <PetRow xpBefore={petXpBefore} />
            {result.unlockedNextWorld && <Text style={styles.realm}>☁️ A new realm is open: {getWorldForLevel(levelId + 1).name}!</Text>}
          </View>
        )}

        {completed ? (
          <Pressable testID="kingdom-next" accessibilityRole="button" onPress={onNextLevel} style={({ pressed }) => [styles.main, pressed && styles.pressed]}>
            <Text style={styles.mainSmall}>NEXT: LEVEL {next.id}</Text>
            <Text style={styles.mainText}>
              {MODE_INFO[next.mode ?? "quiz"].icon} {MODE_INFO[next.mode ?? "quiz"].name}
            </Text>
          </Pressable>
        ) : (
          <Pressable testID="kingdom-retry" accessibilityRole="button" onPress={onReplay} style={({ pressed }) => [styles.main, pressed && styles.pressed]}>
            <Text style={styles.mainText}>Try again</Text>
          </Pressable>
        )}
        <View style={styles.links}>
          <Link icon="map" label="Map" onPress={onBackToMap} />
          {completed && <Link icon="refresh" label="Play again" onPress={onReplay} />}
          <Link icon="clipboard" label="Answers" onPress={onReview} />
        </View>
      </ScrollView>
      {completed && <Confetti />}
    </View>
  );
}

function Stars({ stars }: { stars: number }) {
  return (
    <View style={styles.stars} accessibilityLabel={`${stars} of 3 stars`}>
      {[1, 2, 3].map((n) => (
        <WinStar key={n} index={n} isWon={n <= stars} />
      ))}
    </View>
  );
}

function WinStar({ index, isWon }: { index: number; isWon: boolean }) {
  const scale = useSharedValue(0);
  const size = index === 2 ? 118 : 84;
  const delay = 150 + index * 260;
  useEffect(() => {
    scale.set(withDelay(isWon ? delay : 0, isWon ? withSpring(1, { damping: 8, stiffness: 160 }) : withTiming(1, { duration: 1 })));
  }, [delay, isWon, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: isWon ? 0.2 + scale.get() * 0.8 : 1 }, { rotate: isWon ? `${(1 - scale.get()) * -70}deg` : "0deg" }], opacity: Math.min(1, scale.get() * 2) }));
  return (
    <View style={{ width: size, height: size, marginBottom: index === 2 ? 22 : 0 }}>
      <Ionicons name="star" size={size} color="rgba(255, 255, 255, 0.22)" style={styles.starBack} />
      {isWon && (
        <Animated.View style={style}>
          <Ionicons name="star" size={size} color="#C27C00" style={styles.starEdge} />
          <Ionicons name="star" size={size} color="#FFC928" />
        </Animated.View>
      )}
      {isWon && <Sparks x={size / 2} y={size / 2} delay={delay + 60} count={14} reach={size * 0.85} />}
    </View>
  );
}

const usePercent = (value: SharedValue<number>) => useAnimatedStyle(() => ({ width: `${value.get() * 100}%` }));

function ChestRow() {
  const kingdom = useKingdom();
  const { have, ready } = starChest(kingdom, getCachedJourneyState()?.totalStars ?? 0);
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.set(withDelay(900, withTiming(have / STARS_PER_CHEST, { duration: 700 })));
  }, [fill, have]);
  const width = usePercent(fill);
  const missing = STARS_PER_CHEST - have;
  return (
    <View style={styles.chest}>
      <Text style={styles.chestIcon}>🎁</Text>
      <View style={styles.grow}>
        <Text style={styles.chestText}>{ready ? "Your chest is ready! Open it on the map." : `${missing} more star${missing === 1 ? "" : "s"} to open your chest`}</Text>
        <View style={styles.track}>
          <Animated.View style={[styles.trackFill, width]} />
        </View>
      </View>
    </View>
  );
}

function PetRow({ xpBefore }: { xpBefore: number }) {
  const { pet } = useCollection();
  const now = petLevel(pet.xp);
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.set(withDelay(1200, withTiming(now.into / now.needed, { duration: 700 })));
  }, [fill, now.into, now.needed]);
  const width = usePercent(fill);
  if (!pet.kind) return null;
  const name = PETS.find(({ kind }) => kind === pet.kind)?.name.split(" ")[0];
  const hasGrown = now.level > petLevel(xpBefore).level;
  return (
    <View style={styles.pet}>
      <PetArt kind={pet.kind} stage={petStage(now.level)} wearing={pet.wearing} size={62} />
      <View style={styles.grow}>
        <Text style={styles.petText}>{hasGrown ? `${name} grew to level ${now.level}!` : `${name} is growing · Level ${now.level}`}</Text>
        <View style={styles.track}>
          <Animated.View style={[styles.trackFill, styles.petFill, width]} />
        </View>
      </View>
    </View>
  );
}

function Link({ icon, label, onPress }: { icon: "map" | "refresh" | "clipboard"; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
      <Ionicons name={icon} size={18} color="#FFFFFF" />
      <Text style={styles.linkText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, backgroundColor: "#1B1A4B" },
  page: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 14, paddingHorizontal: 20 },
  grow: { flex: 1 },
  stars: { flexDirection: "row", alignItems: "flex-end", justifyContent: "center" },
  starBack: { position: "absolute" },
  starEdge: { position: "absolute", top: 6 },
  heart: { fontSize: 84, lineHeight: 104 },
  title: { ...ON_SCENE, fontSize: 31, fontWeight: "900", textAlign: "center" },
  tip: { ...ON_SCENE, fontSize: 16, lineHeight: 23, fontWeight: "700", textAlign: "center", marginBottom: 10 },
  card: { width: "100%", maxWidth: 420, backgroundColor: "#FFFFFF", borderRadius: 28, padding: 16, gap: 13 },
  chest: { flexDirection: "row", alignItems: "center", gap: 12 },
  chestIcon: { fontSize: 44, lineHeight: 56 },
  chestText: { color: INK, fontSize: 15, fontWeight: "900", marginBottom: 6 },
  track: { height: 13, borderRadius: 7, backgroundColor: "#DDE3F2", overflow: "hidden" },
  trackFill: { height: "100%", borderRadius: 7, backgroundColor: "#FF9A1F" },
  petFill: { backgroundColor: "#22B573" },
  rewards: { flexDirection: "row", justifyContent: "center", flexWrap: "wrap", gap: 9 },
  reward: { backgroundColor: "#FFF1EA", borderRadius: 14, overflow: "hidden", paddingHorizontal: 13, paddingVertical: 9, color: INK, fontSize: 15, fontWeight: "900" },
  pet: { flexDirection: "row", alignItems: "center", gap: 10 },
  petText: { color: INK, fontSize: 14, fontWeight: "800", marginBottom: 6 },
  realm: { color: SOFT_INK, fontSize: 14, fontWeight: "800", textAlign: "center" },
  main: { width: "100%", maxWidth: 420, backgroundColor: PLAY, borderBottomWidth: 6, borderBottomColor: PLAY_EDGE, borderRadius: 24, paddingVertical: 15, alignItems: "center" },
  pressed: { transform: [{ translateY: 3 }], opacity: 0.94 },
  mainSmall: { color: "#FFFFFF", fontSize: 12, fontWeight: "900", letterSpacing: 0.8 },
  mainText: { color: "#FFFFFF", fontSize: 21, fontWeight: "900" },
  links: { flexDirection: "row", justifyContent: "center", gap: 8 },
  link: { flexDirection: "row", alignItems: "center", gap: 6, padding: 11 },
  linkText: { ...ON_SCENE, fontSize: 15, fontWeight: "800" },
});
