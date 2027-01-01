import { Ionicons } from "@expo/vector-icons";
import { useEffect, useReducer, useState } from "react";
import { AppState, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { DialogClose, PrimaryButton, SoftButton } from "@/src/components/ui";
import { DAILY_GIFTS, giftToDouble, isGiftReady, nextGiftIndex } from "@/src/game/dailyGift";
import { DEFAULT_REMINDER_HOUR, formatHour } from "@/src/game/reminderPlan";
import { playSound } from "@/src/game/sounds";
import type { LocalProfile } from "@/src/game/types";
import { REWARDED_ADS_AVAILABLE } from "@/src/services/ads";
import { REMINDERS_AVAILABLE } from "@/src/services/reminders";
import { useRewardAd } from "@/src/services/useRewardAd";
import { makeStyles, useTheme } from "@/src/theme";
import { localDateString } from "@/src/utils/dates";

type Props = {
  profile: LocalProfile;
  isActive: boolean;
  onOpenGift: () => void;
  onDoubleGift: () => void;
  onSetReminder: (hour: number) => Promise<boolean>;
};

/** One row on Home. The week of gifts opens in a dialog, by itself once a day. */
export function DailyGiftCard({ profile, isActive, onOpenGift, onDoubleGift, onSetReminder }: Props) {
  const { isNight } = useTheme();
  const styles = useStyles();
  const [openedByPlayer, setOpenedByPlayer] = useState(false);
  const [closedOn, setClosedOn] = useState<string | null>(null);
  const ad = useRewardAd();
  const [, checkDate] = useReducer((count: number) => count + 1, 0);
  const today = localDateString();

  // The day can change while the app is in the background
  useEffect(() => {
    if (!isActive) return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") checkDate();
    });
    return () => subscription.remove();
  }, [isActive]);

  const ready = isGiftReady(profile, today);

  // Opens by itself when a gift is waiting, unless the player already closed it today
  const open = openedByPlayer || (ready && closedOn !== today);
  const close = () => {
    setOpenedByPlayer(false);
    setClosedOn(today);
  };

  const next = nextGiftIndex(profile);
  // Once day 7 is opened, keep showing the full week until tomorrow
  const openedThisWeek = !ready && next === 0 ? DAILY_GIFTS.length : next;
  const summary = ready ? `Day ${next + 1} · +${DAILY_GIFTS[next]} tokens` : `Opened today · next +${DAILY_GIFTS[next]} tokens`;
  const doubleTokens = REWARDED_ADS_AVAILABLE ? giftToDouble(profile, today) : 0;
  const canOfferReminder = REMINDERS_AVAILABLE && !ready && profile.settings.reminderHour == null;

  const openGift = () => {
    playSound("levelup");
    setOpenedByPlayer(true); // Stay open to show the opened gift
    onOpenGift();
  };

  const doubleGift = () =>
    ad.watch(() => {
      playSound("levelup");
      onDoubleGift();
    });

  return (
    <>
      <Pressable
        testID="home-daily-gift"
        accessibilityRole="button"
        accessibilityLabel={`Daily gift. ${summary}`}
        onPress={() => setOpenedByPlayer(true)}
        style={({ pressed }) => [styles.row, isNight ? styles.rowNight : styles.rowDay, pressed && { opacity: 0.8 }]}
      >
        <Text style={styles.emoji}>{ready ? "🎁" : "✅"}</Text>
        <View style={styles.copy}>
          <Text style={styles.title}>Daily Gift</Text>
          <Text testID="home-daily-gift-summary" style={styles.sub}>{summary}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={isNight ? "#94A3B8" : "#64748B"} />
      </Pressable>

      <Modal visible={open && isActive} transparent animationType="fade" onRequestClose={close}>
        <View style={styles.overlay}>
          <Pressable accessibilityLabel="Close daily gift" style={styles.backdrop} onPress={close} />
          <View style={[styles.dialog, isNight && styles.dialogNight]}>
            <ScrollView contentContainerStyle={styles.dialogContent}>
              <Text style={styles.dialogTitle}>Daily Gift</Text>
              <Text style={styles.sub}>Open one each day. If you miss a day, your week waits for you.</Text>
              <View style={styles.week}>
                {DAILY_GIFTS.map((tokens, i) => {
                  const opened = i < openedThisWeek;
                  const isNext = ready && i === next;
                  return (
                    <View
                      key={i}
                      testID={`gift-day-${i + 1}`}
                      style={[styles.day, i === DAILY_GIFTS.length - 1 && styles.dayLast, opened && styles.dayOpened, isNext && styles.dayNext]}
                    >
                      <Text style={styles.dayLabel}>Day {i + 1}</Text>
                      <Text style={styles.dayEmoji}>{opened ? "✅" : i === DAILY_GIFTS.length - 1 ? "🏆" : "🎁"}</Text>
                      <Text style={styles.dayTokens}>+{tokens}</Text>
                    </View>
                  );
                })}
              </View>
              <PrimaryButton testID="gift-open" onPress={openGift} disabled={!ready}>
                {ready ? `Open today's gift · +${DAILY_GIFTS[next]} tokens` : "Next gift tomorrow"}
              </PrimaryButton>
              {doubleTokens > 0 && (
                <SoftButton testID="gift-double" icon="play-circle-outline" onPress={() => void doubleGift()}>
                  {ad.isLoading ? "Loading ad..." : `Watch an ad to double it · +${doubleTokens}`}
                </SoftButton>
              )}
              {canOfferReminder && (
                <SoftButton testID="gift-reminder" icon="notifications-outline" onPress={() => void onSetReminder(DEFAULT_REMINDER_HOUR)}>
                  {`Remind me every day at ${formatHour(DEFAULT_REMINDER_HOUR)}`}
                </SoftButton>
              )}
            </ScrollView>
            <DialogClose testID="gift-close" onPress={close} />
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
  emoji: { fontSize: 24 },
  copy: { flex: 1, gap: 2 },
  title: { color: colors.onSurface, fontSize: 15, fontWeight: "900" },
  sub: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  overlay: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0, 0, 0, 0.6)" },
  dialog: { width: "100%", maxWidth: 380, maxHeight: "90%", backgroundColor: colors.surface, borderRadius: 24, overflow: "hidden" },
  // Night surfaces are see-through, which makes a dialog hard to read
  dialogNight: { backgroundColor: "#0B1120" },
  dialogContent: { padding: 20, gap: 12 },
  dialogTitle: { color: colors.onSurface, fontSize: 20, fontWeight: "900" },
  week: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  day: { flexGrow: 1, flexBasis: "22%", alignItems: "center", gap: 2, borderRadius: 14, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surfaceSecondary, paddingVertical: 8 },
  dayLast: { flexBasis: "46%" },
  dayOpened: { opacity: 0.55 },
  dayNext: { borderColor: colors.brandPrimary, borderWidth: 2.5 },
  dayLabel: { color: colors.muted, fontSize: 11, fontWeight: "800" },
  dayEmoji: { fontSize: 22 },
  dayTokens: { color: colors.onSurface, fontSize: 14, fontWeight: "900" },
}));
