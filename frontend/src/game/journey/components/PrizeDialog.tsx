import { useEffect } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { playSound } from "@/src/game/sounds";
import { HELPERS, Prize } from "../kingdomRules";
import { Confetti, Sparks } from "./effects";
import { INK, PLAY, PLAY_EDGE, SOFT_INK } from "./kingdomStyle";

/** Shows what was in a gift or a star chest. */
export function PrizeDialog({ prize, title, onClose }: { prize: Prize; title: string; onClose: () => void }) {
  const shake = useSharedValue(0);
  const show = useSharedValue(0);
  useEffect(() => {
    playSound("levelup");
    const turn = (to: number) => withTiming(to, { duration: 70 });
    shake.set(withSequence(turn(-9), turn(9), turn(-9), turn(9), turn(0)));
    show.set(withDelay(330, withSpring(1, { damping: 11 })));
  }, [shake, show]);
  const box = useAnimatedStyle(() => ({ transform: [{ rotate: `${shake.get()}deg` }, { scale: 1 + show.get() * 0.12 }] }));
  const rewards = useAnimatedStyle(() => ({ opacity: Math.min(1, show.get()), transform: [{ scale: show.get() }] }));
  const helper = HELPERS[prize.helper];

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.back}>
        <Confetti />
        <View style={styles.card} testID="kingdom-prize">
          <Text style={styles.title}>{title}</Text>
          <Animated.Text style={[styles.box, box]}>🎁</Animated.Text>
          <Sparks x={150} y={120} count={18} reach={120} delay={330} />
          <Animated.View style={[styles.rewards, rewards]}>
            <View style={styles.reward}>
              <Text style={styles.rewardIcon}>🪙</Text>
              <Text style={styles.rewardText}>+{prize.tokens} tokens</Text>
            </View>
            <View style={styles.reward}>
              <Text style={styles.rewardIcon}>{helper.icon}</Text>
              <Text style={styles.rewardText}>+1 {helper.name}</Text>
            </View>
          </Animated.View>
          <Text style={styles.note}>
            {helper.name} {helper.does}.
          </Text>
          <Pressable testID="kingdom-prize-close" accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
            <Text style={styles.buttonText}>Collect</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  back: { flex: 1, backgroundColor: "rgba(18, 16, 58, 0.72)", alignItems: "center", justifyContent: "center", padding: 24 },
  card: { width: 300, backgroundColor: "#FFFFFF", borderRadius: 28, padding: 20, alignItems: "center", gap: 10 },
  title: { color: INK, fontSize: 21, fontWeight: "900", textAlign: "center" },
  box: { fontSize: 76, lineHeight: 96 },
  rewards: { alignSelf: "stretch", flexDirection: "row", gap: 10 },
  reward: { flex: 1, alignItems: "center", backgroundColor: "#FFF1EA", borderRadius: 16, paddingVertical: 10 },
  rewardIcon: { fontSize: 26 },
  rewardText: { color: INK, fontSize: 14, fontWeight: "900" },
  note: { color: SOFT_INK, fontSize: 13, fontWeight: "600", textAlign: "center" },
  button: { alignSelf: "stretch", backgroundColor: PLAY, borderBottomWidth: 5, borderBottomColor: PLAY_EDGE, borderRadius: 18, paddingVertical: 14, alignItems: "center" },
  pressed: { transform: [{ translateY: 2 }], opacity: 0.9 },
  buttonText: { color: "#FFFFFF", fontSize: 17, fontWeight: "900" },
});
