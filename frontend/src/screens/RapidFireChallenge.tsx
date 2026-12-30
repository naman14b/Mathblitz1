import { ComponentProps, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GameBackGuard } from "@/src/components/GameBackGuard";
import { SnakeChaseVideo } from "@/src/components/SnakeChaseVideo";
import { VideoTheme } from "@/src/components/VideoTheme";
import { isChallengePassed } from "@/src/game/challenges";
import { ChallengeGame } from "@/src/screens/ChallengeGame";

type Props = Omit<ComponentProps<typeof ChallengeGame>, "rapidFire">;
type Summary = Parameters<Props["onFinish"]>[0];

// Both ending clips fit inside this.
const ENDING_MS = 5200;

/**
 * Rapid Fire: the snake chases the child in a loop behind the questions. When the
 * round ends, the child is jailed (loss) or jumps to the other side (win) before
 * the results open. This is the only mode that uses the snake video.
 */
export function RapidFireChallenge({ onFinish, ...gameProps }: Props) {
  const insets = useSafeAreaInsets();
  const [summary, setSummary] = useState<Summary | null>(null);
  const reported = useRef(false);

  const showResults = () => {
    if (!summary || reported.current) return;
    reported.current = true;
    onFinish(summary);
  };
  const showResultsRef = useRef(showResults);
  useEffect(() => {
    showResultsRef.current = showResults;
  });

  useEffect(() => {
    if (!summary) return;
    const timer = setTimeout(() => showResultsRef.current(), ENDING_MS);
    return () => clearTimeout(timer);
  }, [summary]);

  const won = !!summary && isChallengePassed(summary.correct, summary.total);

  return (
    <View style={styles.root}>
      <SnakeChaseVideo state={!summary ? "chase" : won ? "win" : "jail"} />
      {!summary ? (
        <VideoTheme>
          <View style={styles.game}>
            <ChallengeGame {...gameProps} rapidFire onFinish={setSummary} />
          </View>
        </VideoTheme>
      ) : (
        <View style={[styles.ending, { paddingBottom: insets.bottom + 24 }]}>
          <GameBackGuard onLeave={gameProps.onBack} onBackWhenOver={showResults} />
          <View style={[styles.badge, won ? styles.badgeWin : styles.badgeLoss]}>
            <Text style={styles.badgeText}>
              {won ? "🏃‍♂️ You escaped to the other side!" : "⛓️ Captured! Trapped in jail..."}
            </Text>
          </View>
          <Pressable
            testID="rapid-skip-ending"
            accessibilityRole="button"
            onPress={showResults}
            style={({ pressed }) => [styles.skip, pressed && { opacity: 0.75 }]}
          >
            <Text style={styles.skipText}>Skip to Results →</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#070B16" },
  game: { flex: 1, zIndex: 10, backgroundColor: "rgba(8, 12, 24, 0.25)" },
  ending: { flex: 1, zIndex: 10, justifyContent: "flex-end", alignItems: "center", gap: 14 },
  badge: { paddingVertical: 10, paddingHorizontal: 20, borderRadius: 99, borderWidth: 1.5 },
  badgeWin: { backgroundColor: "rgba(6, 120, 85, 0.94)", borderColor: "#A7F3D0" },
  badgeLoss: { backgroundColor: "rgba(185, 28, 28, 0.94)", borderColor: "#FECACA" },
  badgeText: { color: "#FFFFFF", fontSize: 15, fontWeight: "900" },
  skip: {
    minHeight: 44,
    justifyContent: "center",
    backgroundColor: "rgba(15, 23, 42, 0.85)",
    paddingHorizontal: 22,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.25)",
  },
  skipText: { color: "#F1F5F9", fontWeight: "700", fontSize: 14 },
});
