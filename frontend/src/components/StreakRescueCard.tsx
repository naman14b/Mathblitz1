import { Text, View } from "react-native";
import { SoftButton } from "@/src/components/ui";
import { playSound } from "@/src/game/sounds";
import { useLostStreak } from "@/src/game/streakFreezeStore";
import { REWARDED_ADS_AVAILABLE } from "@/src/services/ads";
import { useRewardAd } from "@/src/services/useRewardAd";
import { makeStyles, useTheme } from "@/src/theme";

/** Offers a lost streak back for an ad, on the day the player returns. */
export function StreakRescueCard({ onRescue }: { onRescue: () => void }) {
  const { isNight } = useTheme();
  const styles = useStyles();
  const lostStreak = useLostStreak();
  const ad = useRewardAd();

  if (!REWARDED_ADS_AVAILABLE || lostStreak === null) return null;

  return (
    <View testID="streak-rescue" style={[styles.card, isNight ? styles.cardNight : styles.cardDay]}>
      <View style={styles.row}>
        <Text style={styles.emoji}>💔</Text>
        <View style={styles.copy}>
          <Text style={styles.title}>Your {lostStreak}-day streak ended</Text>
          <Text style={styles.sub}>Bring it back today with a short ad. You can do this once a week.</Text>
        </View>
      </View>
      <SoftButton
        testID="streak-rescue-watch"
        icon="play-circle-outline"
        onPress={() =>
          void ad.watch(() => {
            playSound("levelup");
            onRescue();
          })
        }
      >
        {ad.isLoading ? "Loading ad..." : "Watch an ad to save it"}
      </SoftButton>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { borderRadius: 22, borderWidth: 1.5, padding: 14, gap: 12, marginBottom: 14 },
  cardNight: { backgroundColor: "rgba(12, 17, 38, 0.82)", borderColor: "rgba(59, 130, 246, 0.28)" },
  cardDay: { backgroundColor: "rgba(255, 255, 255, 0.90)", borderColor: "rgba(0, 0, 0, 0.06)" },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  emoji: { fontSize: 24 },
  copy: { flex: 1, gap: 2 },
  title: { color: colors.onSurface, fontSize: 15, fontWeight: "900" },
  sub: { color: colors.muted, fontSize: 12, fontWeight: "700" },
}));
