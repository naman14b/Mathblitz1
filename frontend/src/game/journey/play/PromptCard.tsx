import { StyleSheet, Text, View } from "react-native";
import { CARD_EDGE, INK, PLAY_EDGE } from "../components/kingdomStyle";

export function PromptCard({ small, text, note, isCompact }: { small?: string; text: string; note?: string; isCompact?: boolean }) {
  return (
    <View style={styles.card} testID="kingdom-prompt">
      {small ? <Text style={styles.small}>{small}</Text> : null}
      <Text style={[styles.text, text.length > (isCompact ? 32 : 70) && styles.long]}>{text}</Text>
      {note ? <Text style={styles.note}>{note}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: "#FFFFFF", marginHorizontal: 16, borderRadius: 24, borderBottomWidth: 5, borderBottomColor: CARD_EDGE, paddingHorizontal: 18, paddingVertical: 12, alignItems: "center" },
  small: { color: PLAY_EDGE, fontSize: 13, fontWeight: "800" },
  text: { color: INK, fontSize: 24, lineHeight: 31, fontWeight: "900", textAlign: "center" },
  long: { fontSize: 18, lineHeight: 25 },
  note: { color: "#14824F", fontSize: 14, lineHeight: 19, fontWeight: "700", textAlign: "center", marginTop: 5 },
});
