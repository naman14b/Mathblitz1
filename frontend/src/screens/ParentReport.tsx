import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ScreenHeader, SoftButton } from "@/src/components/ui";
import { usePracticeDays } from "@/src/game/practiceLog";
import { makeReport, minutes, percentRight, reportText } from "@/src/game/practiceReport";
import { makeStyles } from "@/src/theme";
import { shareText } from "@/src/utils/shareText";

const change = (now: number, before: number, unit = "") =>
  now === before ? "Same as the week before" : `${Math.abs(now - before)}${unit} ${now > before ? "more" : "less"} than the week before`;

/** A parent's view of the last 7 days. Comes with the "Weekly parent report" from the shop. */
export function ParentReport({ name, onBack }: { name: string; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const report = makeReport(usePracticeDays());
  const [message, setMessage] = useState<string | null>(null);
  const { thisWeek, lastWeek, days, skills, best, practise } = report;
  const percent = percentRight(thisWeek);
  const hasLastWeek = lastWeek.daysPlayed > 0;

  const tiles = [
    { label: "questions", value: String(thisWeek.answered), note: change(thisWeek.answered, lastWeek.answered) },
    { label: "right answers", value: percent === null ? "–" : `${percent}%`, note: percent === null || lastWeek.answered === 0 ? null : change(percent, percentRight(lastWeek) ?? 0, " points") },
    { label: "minutes answering", value: String(minutes(thisWeek.ms)), note: change(minutes(thisWeek.ms), minutes(lastWeek.ms)) },
    { label: "games played", value: String(thisWeek.games), note: change(thisWeek.games, lastWeek.games) },
  ];

  const share = async () => {
    const outcome = await shareText(reportText(report, name), "more");
    setMessage(outcome === "copied" ? "Copied. You can paste it into any chat." : outcome === "failed" ? "Sharing didn't work. Please try again." : null);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <ScreenHeader title="Parent Report" subtitle={`${name} · last 7 days`} emoji="📊" onBack={onBack} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text testID="report-days" style={styles.title}>Played on {thisWeek.daysPlayed} of 7 days</Text>
          <View style={styles.week}>
            {days.map(({ date, played }) => {
              const [year, month, day] = date.split("-").map(Number);
              const weekday = new Date(year, month - 1, day).toLocaleDateString("en", { weekday: "short" });
              return (
                <View key={date} accessible accessibilityLabel={`${weekday}: ${played ? "played" : "not played"}`} style={styles.day}>
                  <View style={[styles.dot, played && styles.dotOn]}>{played && <Text style={styles.tick}>✓</Text>}</View>
                  <Text style={styles.small}>{weekday}</Text>
                </View>
              );
            })}
          </View>
        </View>

        {thisWeek.answered === 0 ? (
          <View style={styles.card}>
            <Text style={styles.title}>No questions yet this week</Text>
            <Text style={styles.text}>The report fills in as {name} plays Blitz, Daily Math Sprint, the Kingdom and the other question games.</Text>
          </View>
        ) : (
          <>
            <View style={styles.tiles}>
              {tiles.map(({ label, value, note }) => (
                <View key={label} style={styles.tile}>
                  <Text style={styles.value}>{value}</Text>
                  <Text style={styles.label}>{label}</Text>
                  {hasLastWeek && note && <Text style={styles.small}>{note}</Text>}
                </View>
              ))}
            </View>

            {(best || practise) && (
              <View style={styles.card}>
                {best && (
                  <View style={styles.advice}>
                    <Text style={styles.emoji}>🌟</Text>
                    <View style={styles.copy}>
                      <Text style={styles.title}>Going well: {best.name}</Text>
                      <Text style={styles.text}>{best.right} of {best.answered} answers were right.</Text>
                    </View>
                  </View>
                )}
                {practise && (
                  <View testID="report-practise" style={styles.advice}>
                    <Text style={styles.emoji}>💪</Text>
                    <View style={styles.copy}>
                      <Text style={styles.title}>To practise: {practise.name}</Text>
                      <Text style={styles.text}>{practise.right} of {practise.answered} answers were right. {practise.tip}</Text>
                    </View>
                  </View>
                )}
              </View>
            )}

            <View style={styles.card}>
              <Text style={styles.title}>Skill by skill</Text>
              {skills.map(({ skill, name: skillName, answered, right, percent: skillPercent }) => (
                <View key={skill} style={styles.skill}>
                  <View style={styles.skillRow}>
                    <Text style={styles.skillName}>{skillName}</Text>
                    <Text style={styles.small}>{right} of {answered} right</Text>
                  </View>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${skillPercent}%` }]} />
                  </View>
                </View>
              ))}
            </View>
            <SoftButton testID="report-share" icon="share-social-outline" onPress={() => void share()}>Share this report</SoftButton>
            {message && <Text style={[styles.text, styles.center]}>{message}</Text>}
          </>
        )}
        <Text style={[styles.small, styles.center]}>Counts only what was played on this phone. Sudoku and Puzzles count as games, not as questions.</Text>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 30, gap: 14 },
  card: { backgroundColor: colors.surface, borderRadius: 22, borderWidth: 1.5, borderColor: colors.border, padding: 16, gap: 12 },
  title: { color: colors.onSurface, fontSize: 16, fontWeight: "900" },
  text: { color: colors.muted, fontSize: 13, fontWeight: "700", lineHeight: 19 },
  small: { color: colors.muted, fontSize: 12, fontWeight: "700", lineHeight: 17 },
  center: { textAlign: "center" },
  week: { flexDirection: "row", justifyContent: "space-between" },
  day: { alignItems: "center", gap: 6 },
  dot: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  dotOn: { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary },
  tick: { color: colors.onBrandPrimary, fontSize: 15, fontWeight: "900" },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: { flexGrow: 1, flexBasis: "45%", backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1.5, borderColor: colors.border, padding: 14, gap: 2 },
  value: { color: colors.onSurface, fontSize: 26, fontWeight: "900" },
  label: { color: colors.onSurface, fontSize: 13, fontWeight: "800" },
  advice: { flexDirection: "row", gap: 12 },
  emoji: { fontSize: 24 },
  copy: { flex: 1, gap: 2 },
  skill: { gap: 6 },
  skillRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  skillName: { color: colors.onSurface, fontSize: 14, fontWeight: "800", flexShrink: 1 },
  track: { height: 10, borderRadius: 99, backgroundColor: colors.border, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 99, backgroundColor: colors.brandPrimary },
}));
