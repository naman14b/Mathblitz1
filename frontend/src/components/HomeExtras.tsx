import { Ionicons } from "@expo/vector-icons";
import { ReactNode, useEffect, useReducer, useState } from "react";
import { AppState, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { PetArt } from "@/src/components/PetArt";
import { PrimaryButton, SoftButton } from "@/src/components/ui";
import { useCollection } from "@/src/game/collectionStore";
import { petLevel, petStage } from "@/src/game/pet";
import { isPagePrizeReady, STICKER_COUNT, STICKER_PAGES } from "@/src/game/stickers";
import { shownWeekend, WEEKEND_BOSS_TOKENS, weekendBadge, weekendBoss } from "@/src/game/weekendEvent";
import { makeStyles, useTheme } from "@/src/theme";

/** A row on Home in the same style as Daily Gift and Daily Quests. */
function HomeRow({ testID, icon, title, summary, highlight, onPress, half }: {
  testID: string;
  icon: ReactNode;
  title: string;
  summary: string;
  highlight?: boolean;
  onPress: () => void;
  half?: boolean;
}) {
  const { isNight } = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${summary}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, isNight ? styles.rowNight : styles.rowDay, half && styles.half, highlight && styles.highlight, pressed && { opacity: 0.8 }]}
    >
      {icon}
      <View style={styles.copy}>
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        <Text testID={`${testID}-summary`} style={styles.sub} numberOfLines={2}>{summary}</Text>
      </View>
      {!half && <Ionicons name="chevron-forward" size={18} color={isNight ? "#94A3B8" : "#64748B"} />}
    </Pressable>
  );
}

export function WeekendBossCard({ isActive, onFight }: { isActive: boolean; onFight: (weekend: string) => void }) {
  const { isNight } = useTheme();
  const styles = useStyles();
  const { weekendsWon } = useCollection();
  const [open, setOpen] = useState(false);
  const [, checkDate] = useReducer((count: number) => count + 1, 0);

  // The weekend can start while the app is in the background
  useEffect(() => {
    if (!isActive) return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") checkDate();
    });
    return () => subscription.remove();
  }, [isActive]);

  const { key, daysUntil } = shownWeekend();
  const boss = weekendBoss(key);
  const badge = weekendBadge(key);
  const won = weekendsWon.includes(key);
  const ready = daysUntil === 0 && !won;
  const opens = daysUntil === 1 ? "Opens tomorrow" : `Opens on Saturday, in ${daysUntil} days`;
  const summary = won ? "Beaten! A new boss comes next Saturday" : ready ? `${boss.name} is here · win a badge` : `${boss.name} · ${opens}`;
  const close = () => setOpen(false);

  return (
    <>
      <HomeRow
        testID="home-weekend-boss"
        icon={<Text style={styles.emoji}>{won ? "✅" : boss.emoji}</Text>}
        title="Weekend Boss"
        summary={summary}
        highlight={ready}
        onPress={() => setOpen(true)}
      />
      <Modal visible={open && isActive} transparent animationType="fade" onRequestClose={close}>
        <View style={styles.overlay}>
          <Pressable accessibilityLabel="Close weekend boss" style={styles.backdrop} onPress={close} />
          <View style={[styles.dialog, isNight && styles.dialogNight]}>
            <ScrollView contentContainerStyle={styles.dialogContent}>
              <Text style={styles.bossEmoji}>{boss.emoji}</Text>
              <Text style={[styles.dialogTitle, styles.center]}>{boss.name}</Text>
              <Text style={[styles.sub, styles.center]}>{boss.title}</Text>
              <View style={styles.prize}>
                <Text style={styles.emoji}>{badge.emoji}</Text>
                <View style={styles.copy}>
                  <Text style={styles.title}>{badge.title} badge</Text>
                  <Text style={styles.sub}>Only this weekend · plus {WEEKEND_BOSS_TOKENS} tokens</Text>
                </View>
                {won && <Ionicons name="checkmark-circle" size={26} color="#10B981" />}
              </View>
              <Text style={[styles.sub, styles.center]}>Get 11 of 20 right in one minute. If you lose, you keep your tokens and can try again.</Text>
              <PrimaryButton
                testID="weekend-fight"
                disabled={!ready}
                onPress={() => {
                  close();
                  onFight(key);
                }}
              >
                {won ? "You beat this boss!" : ready ? "Fight the boss" : opens}
              </PrimaryButton>
              <SoftButton testID="weekend-close" onPress={close}>Close</SoftButton>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

export function PetAndStickersRow({ onPet, onStickers }: { onPet: () => void; onStickers: () => void }) {
  const styles = useStyles();
  const { pet, album } = useCollection();
  const { level } = petLevel(pet.xp);
  const grew = pet.kind !== null && level > pet.seenLevel;
  const prizeReady = STICKER_PAGES.some((page) => isPagePrizeReady(album, page));
  const fresh = album.unseen.length;

  return (
    <View style={styles.pair}>
      <HomeRow
        half
        testID="home-pet"
        icon={pet.kind ? <PetArt kind={pet.kind} stage={petStage(level)} wearing={pet.wearing} size={46} /> : <Text style={styles.emoji}>🐾</Text>}
        title="My Pet"
        summary={!pet.kind ? "Choose a pet!" : grew ? `Now level ${level}!` : `Level ${level}`}
        highlight={!pet.kind || grew}
        onPress={onPet}
      />
      <HomeRow
        half
        testID="home-stickers"
        icon={<Text style={styles.emoji}>📒</Text>}
        title="Stickers"
        summary={prizeReady ? "Prize ready!" : fresh ? `${fresh} new!` : `${album.collected.length} of ${STICKER_COUNT}`}
        highlight={prizeReady || fresh > 0}
        onPress={onStickers}
      />
    </View>
  );
}

export function FriendChallengeRow({ onPress }: { onPress: () => void }) {
  const styles = useStyles();
  return (
    <HomeRow
      testID="home-friend"
      icon={<Text style={styles.emoji}>🤝</Text>}
      title="Friend Challenge"
      summary="Play the same questions as a friend, with a code"
      onPress={onPress}
    />
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 22, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 14 },
  rowNight: { backgroundColor: "rgba(12, 17, 38, 0.82)", borderColor: "rgba(59, 130, 246, 0.28)" },
  rowDay: { backgroundColor: "rgba(255, 255, 255, 0.90)", borderColor: "rgba(0, 0, 0, 0.06)" },
  highlight: { borderColor: colors.brandPrimary },
  pair: { flexDirection: "row", gap: 12 },
  half: { flex: 1, minHeight: 72 },
  emoji: { fontSize: 24 },
  copy: { flex: 1, gap: 2 },
  title: { color: colors.onSurface, fontSize: 15, fontWeight: "900" },
  sub: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  center: { textAlign: "center" },
  overlay: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0, 0, 0, 0.6)" },
  dialog: { width: "100%", maxWidth: 380, maxHeight: "90%", backgroundColor: colors.surface, borderRadius: 24, overflow: "hidden" },
  // Night surfaces are see-through, which makes a dialog hard to read
  dialogNight: { backgroundColor: "#0B1120" },
  dialogContent: { padding: 20, gap: 12 },
  dialogTitle: { color: colors.onSurface, fontSize: 20, fontWeight: "900" },
  bossEmoji: { fontSize: 64, textAlign: "center" },
  prize: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, padding: 12, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border },
}));
