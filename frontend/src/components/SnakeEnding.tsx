import { useEffect, useRef } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

// Both ending clips fit inside this.
const ENDING_MS = 5200;

type Props = {
  won: boolean;
  /** Called once, when the clip is over or the player skips it. */
  onDone: () => void;
  testID?: string;
};

/** The caption and skip button shown while the escape or jail clip plays. */
export function SnakeEnding({ won, onDone, testID }: Props) {
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    onDone();
  };
  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  });

  useEffect(() => {
    const timer = setTimeout(() => finishRef.current(), ENDING_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={styles.ending}>
      <View style={[styles.badge, won ? styles.badgeWin : styles.badgeLoss]}>
        <Text style={styles.badgeText}>
          {won ? "🏃‍♂️ You escaped to the other side!" : "⛓️ Captured! Trapped in jail..."}
        </Text>
      </View>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        onPress={finish}
        style={({ pressed }) => [styles.skip, pressed && { opacity: 0.75 }]}
      >
        <Text style={styles.skipText}>Skip to Results →</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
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
