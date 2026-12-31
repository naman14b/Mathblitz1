import { Ionicons } from "@expo/vector-icons";
import { forwardRef, useState } from "react";
import { Platform, Pressable, Text, TextInput, TextInputProps, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { makeStyles, useTheme } from "@/src/theme";

// Tapping a key would otherwise take the focus away from the box on the website
const KEEP_FOCUS = Platform.OS === "web" ? { onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault() } : {};

const LETTERS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const SYMBOLS = ["1234567890", "+-×÷=%/()", ".,?!'\"-"];
// Only what a friend code can have
const CODE = ["23456789", "QWERTYUP", "ASDFGHJKL", "ZXCVBNM"];

type Props = {
  value: string;
  onChange: (value: string) => void;
  onDone: () => void;
  doneLabel: string;
  doneDisabled?: boolean;
  maxLength?: number;
  layout?: "text" | "code";
  /** Which letters start as capitals. */
  capitals?: "words" | "sentences";
  /** Adds a key that puts the keyboard away. */
  onHide?: () => void;
};

/** A text box that is typed in with AppKeyboard. The phone's own keyboard stays closed. */
export const AppTextInput = forwardRef<TextInput, TextInputProps & { value: string }>(function AppTextInput(props, ref) {
  const end = props.value.length;
  return (
    <TextInput
      ref={ref}
      showSoftInputOnFocus={false}
      {...(Platform.OS === "web" ? { inputMode: "none" as const } : {})}
      autoComplete="off"
      // The keys always type at the end, so the cursor stays there
      selection={{ start: end, end }}
      {...props}
    />
  );
});

/** The app's keyboard. Put it below a ScrollView with flex: 1, so nothing is ever behind it. */
export function AppKeyboard({ value, onChange, onDone, doneLabel, doneDisabled, maxLength = Infinity, layout = "text", capitals = "words", onHide }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { colors, isNight } = useTheme();
  const styles = useStyles();
  const [symbols, setSymbols] = useState(false);
  const [shift, setShift] = useState<boolean | null>(null); // null: decided by the text

  const isCode = layout === "code";
  const rows = isCode ? CODE : symbols ? SYMBOLS : LETTERS;
  const longest = Math.max(...rows.map((row) => row.length));
  // About a third of the screen, whatever its size
  const keyHeight = Math.round(Math.min(54, Math.max(38, (height * 0.33) / (rows.length + 1) - 6)));
  const startsWord = capitals === "words" ? /(^|\s)$/.test(value) : /(^|[.?!]\s+)$/.test(value);
  const upper = !isCode && !symbols && (shift ?? startsWord);

  const type = (text: string) => {
    if (value.length + text.length > maxLength) return;
    onChange(value + text);
    setShift(null);
  };
  const erase = () => {
    onChange([...value].slice(0, -1).join(""));
    setShift(null);
  };

  const key = (id: string, label: string, content: React.ReactNode, onPress: () => void, flex: number, look?: object, extra?: object) => (
    <Pressable
      key={id}
      testID={`key-${id}`}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={3}
      style={({ pressed }) => [styles.key, isNight && styles.keyNight, { flex, height: keyHeight }, look, pressed && styles.pressed]}
      {...KEEP_FOCUS}
      {...extra}
    >
      {content}
    </Pressable>
  );
  const icon = (name: keyof typeof Ionicons.glyphMap) => <Ionicons name={name} size={22} color={colors.onBrandTertiary} />;

  return (
    <View testID="app-keyboard" style={[styles.keyboard, isNight && styles.keyboardNight, { paddingBottom: Math.max(insets.bottom, 8) }]} {...KEEP_FOCUS}>
      {rows.map((row, i) => {
        const last = i === rows.length - 1;
        // Shorter rows are centred, so every letter is equally wide
        const side = last ? 0 : (longest - row.length) / 2;
        return (
          <View key={row} style={styles.row}>
            {side > 0 && <View style={{ flex: side }} />}
            {last && !isCode && !symbols && key("shift", upper ? "Small letters" : "Capital letters", icon(upper ? "arrow-up-circle" : "arrow-up-circle-outline"), () => setShift(!upper), 1.5, styles.special)}
            {[...row].map((letter) => {
              const shown = upper ? letter.toUpperCase() : letter;
              return key(letter, shown, <Text style={styles.letter}>{shown}</Text>, () => type(shown), 1);
            })}
            {last && key("erase", "Delete", icon("backspace-outline"), erase, 1.5, styles.special, { onLongPress: () => onChange("") })}
            {side > 0 && <View style={{ flex: side }} />}
          </View>
        );
      })}
      <View style={styles.row}>
        {onHide && key("hide", "Hide keyboard", icon("chevron-down"), onHide, 1.5, styles.special)}
        {!isCode && key("symbols", symbols ? "Letters" : "Numbers and signs", <Text style={styles.specialText}>{symbols ? "ABC" : "123"}</Text>, () => setSymbols(!symbols), 1.5, styles.special)}
        {!isCode && key("space", "Space", <Text style={styles.specialText}>space</Text>, () => type(" "), 4)}
        {key("done", doneLabel, <Text style={styles.doneText}>{doneLabel}</Text>, onDone, isCode ? 5 : 2.5, [styles.done, doneDisabled && styles.disabled], { disabled: doneDisabled })}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  keyboard: { gap: 6, paddingTop: 8, paddingHorizontal: 5, borderTopLeftRadius: 22, borderTopRightRadius: 22, borderTopWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surfaceTertiary },
  // Night surfaces are see-through
  keyboardNight: { backgroundColor: "#0B1120" },
  row: { flexDirection: "row", gap: 5 },
  key: { alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: "#FFFFFF" },
  keyNight: { backgroundColor: "#1E293B" },
  pressed: { opacity: 0.55 },
  letter: { color: colors.onSurface, fontSize: 20, fontWeight: "700" },
  special: { backgroundColor: colors.brandTertiary },
  specialText: { color: colors.muted, fontSize: 14, fontWeight: "800" },
  done: { backgroundColor: colors.brandPrimary },
  disabled: { opacity: 0.45 },
  doneText: { color: colors.onBrandPrimary, fontSize: 15, fontWeight: "900" },
}));
