import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { AppState, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { PrimaryButton, SoftButton } from "@/src/components/ui";
import { isChestReady, QUEST_CHEST_TOKENS, questsDone, questsOf, QuestTarget } from "@/src/game/quests";
import { openQuestChest, refreshQuests, useQuestDay } from "@/src/game/questStore";
import { playSound } from "@/src/game/sounds";
import { dismissFreezeMessage, useStreakFreeze } from "@/src/game/streakFreezeStore";
import type { AgeGroupId } from "@/src/game/types";
import { makeStyles, useTheme } from "@/src/theme";

type Props = {
  age: AgeGroupId | null;
  isActive: boolean;
  onGo: (target: QuestTarget) => void;
  onGrantTokens: (amount: number) => void;
};

/** One row on Home. The quests, the chest and the streak freeze open in a dialog. */
export function DailyQuestsCard({ age, isActive, onGo, onGrantTokens }: Props) {
  const { isNight } = useTheme();
  const styles = useStyles();
  const day = useQuestDay();
  const freeze = useStreakFreeze();
  const [open, setOpen] = useState(false);

  // Deals new quests when the day has changed since Home was last seen
  useEffect(() => {
    if (!isActive) return;
    void refreshQuests(age);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refreshQuests(age);
    });
    return () => subscription.remove();
  }, [isActive, age]);

  if (!day) return null;

  const quests = questsOf(day);
  const done = questsDone(day);
  const chestReady = isChestReady(day);
  const summary = day.chestOpened
    ? "All done! New quests tomorrow"
    : chestReady
    ? "Your chest is ready to open!"
    : `${done} of ${quests.length} done · chest +${QUEST_CHEST_TOKENS} tokens`;

  const openChest = async () => {
    const tokens = await openQuestChest();
    if (!tokens) return;
    playSound("levelup");
    onGrantTokens(tokens);
  };

  return (
    <>
      {freeze.unseenStreak !== null && (
        <View testID="streak-freeze-message" style={[styles.row, isNight ? styles.freezeNight : styles.freezeDay]}>
          <Text style={styles.emoji}>❄️</Text>
          <View style={styles.copy}>
            <Text style={styles.title}>Streak freeze used</Text>
            <Text style={styles.sub}>You missed a day, but your {freeze.unseenStreak}-day streak is safe.</Text>
          </View>
          <Pressable
            testID="streak-freeze-dismiss"
            accessibilityRole="button"
            accessibilityLabel="Close streak freeze message"
            onPress={dismissFreezeMessage}
            hitSlop={12}
          >
            <Ionicons name="close" size={20} color={isNight ? "#BAE6FD" : "#0369A1"} />
          </Pressable>
        </View>
      )}

      <Pressable
        testID="home-daily-quests"
        accessibilityRole="button"
        accessibilityLabel={`Daily quests. ${summary}`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.row, isNight ? styles.rowNight : styles.rowDay, pressed && { opacity: 0.8 }]}
      >
        <Text style={styles.emoji}>{day.chestOpened ? "✅" : "🎁"}</Text>
        <View style={styles.copy}>
          <Text style={styles.title}>Daily Quests</Text>
          <Text testID="home-daily-quests-summary" style={styles.sub}>{summary}</Text>
        </View>
        <View style={styles.dots}>
          {quests.map((quest, i) => (
            <View key={quest.id} style={[styles.dot, i < done && styles.dotDone]} />
          ))}
        </View>
        <Ionicons name="chevron-forward" size={18} color={isNight ? "#94A3B8" : "#64748B"} />
      </Pressable>

      <Modal visible={open && isActive} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.overlay}>
          <Pressable accessibilityLabel="Close daily quests" style={styles.backdrop} onPress={() => setOpen(false)} />
          <View style={[styles.dialog, isNight && styles.dialogNight]}>
            <ScrollView contentContainerStyle={styles.dialogContent}>
              <Text style={styles.dialogTitle}>Daily Quests</Text>
              {quests.map((quest) => {
                const progress = day.progress[quest.id] ?? 0;
                const complete = progress >= quest.goal;
                return (
                  <View key={quest.id} testID={`quest-${quest.id}`} style={styles.quest}>
                    <Text style={styles.emoji}>{quest.emoji}</Text>
                    <View style={styles.copy}>
                      <Text style={styles.title}>{quest.title}</Text>
                      <Text style={styles.sub}>{complete ? "Done" : `${progress} of ${quest.goal}`}</Text>
                    </View>
                    {complete ? (
                      <Ionicons name="checkmark-circle" size={26} color="#10B981" />
                    ) : (
                      <Pressable
                        testID={`quest-go-${quest.id}`}
                        accessibilityRole="button"
                        accessibilityLabel={`Go: ${quest.title}`}
                        onPress={() => {
                          setOpen(false);
                          onGo(quest.target);
                        }}
                        style={({ pressed }) => [styles.go, pressed && { opacity: 0.75 }]}
                      >
                        <Text style={styles.goText}>Go</Text>
                      </Pressable>
                    )}
                  </View>
                );
              })}

              <PrimaryButton testID="quest-chest" onPress={openChest} disabled={!chestReady}>
                {day.chestOpened
                  ? `Chest opened · +${QUEST_CHEST_TOKENS} tokens`
                  : chestReady
                  ? `Open chest · +${QUEST_CHEST_TOKENS} tokens`
                  : `Finish all ${quests.length} to open the chest`}
              </PrimaryButton>

              <View style={styles.freezeLine}>
                <Text style={styles.freezeEmoji}>❄️</Text>
                <Text testID="streak-freeze-status" style={[styles.sub, styles.copy]}>
                  {freeze.ready
                    ? "Streak freeze ready. It covers one missed day this week."
                    : "Streak freeze used this week. You get a new one on Monday."}
                </Text>
              </View>
              <SoftButton testID="quests-close" onPress={() => setOpen(false)}>Close</SoftButton>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 22, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 14 },
  rowNight: { backgroundColor: "rgba(12, 17, 38, 0.82)", borderColor: "rgba(59, 130, 246, 0.28)" },
  rowDay: { backgroundColor: "rgba(255, 255, 255, 0.90)", borderColor: "rgba(0, 0, 0, 0.06)" },
  freezeNight: { backgroundColor: "rgba(12, 45, 72, 0.92)", borderColor: "rgba(56, 189, 248, 0.4)" },
  freezeDay: { backgroundColor: "#F0F9FF", borderColor: "#BAE6FD" },
  emoji: { fontSize: 24 },
  copy: { flex: 1, gap: 2 },
  title: { color: colors.onSurface, fontSize: 15, fontWeight: "900" },
  sub: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  dots: { flexDirection: "row", gap: 4 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.border },
  dotDone: { backgroundColor: "#10B981" },
  overlay: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0, 0, 0, 0.6)" },
  dialog: { width: "100%", maxWidth: 380, maxHeight: "90%", backgroundColor: colors.surface, borderRadius: 24, overflow: "hidden" },
  // Night surfaces are see-through, which makes a dialog hard to read
  dialogNight: { backgroundColor: "#0B1120" },
  dialogContent: { padding: 20, gap: 12 },
  dialogTitle: { color: colors.onSurface, fontSize: 20, fontWeight: "900" },
  quest: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, padding: 12, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border },
  go: { minWidth: 52, minHeight: 44, borderRadius: 14, paddingHorizontal: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.brandPrimary },
  goText: { color: colors.onBrandPrimary, fontSize: 14, fontWeight: "900" },
  freezeLine: { flexDirection: "row", alignItems: "center", gap: 10 },
  freezeEmoji: { fontSize: 18 },
}));
