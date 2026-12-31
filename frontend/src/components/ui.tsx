import { Ionicons } from "@expo/vector-icons";
import { PropsWithChildren } from "react";
import { Pressable, StyleProp, Text, TextStyle, View, ViewStyle } from "react-native";
import { makeStyles, useTheme } from "@/src/theme";

export function BrandMark({ compact = false }: { compact?: boolean }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.brandRow}>
      <View style={styles.brandIcon}><Ionicons name="flash" size={compact ? 18 : 22} color={colors.onBrandPrimary} /></View>
      {!compact ? <Text style={styles.brandText}>FunGanit</Text> : null}
    </View>
  );
}

export function IconButton({ name, onPress, label, color, style }: { name: keyof typeof Ionicons.glyphMap; onPress: () => void; label: string; color?: string; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [{ backgroundColor: colors.surfaceSecondary, opacity: pressed ? 0.7 : 1 }, styles.iconButton, style]}>
      <Ionicons name={name} size={21} color={color ?? colors.onSurfaceSecondary} />
    </Pressable>
  );
}

export function PrimaryButton({ children, label, onPress, icon, style, disabled = false, testID }: PropsWithChildren<{ label?: string; onPress: () => void; icon?: keyof typeof Ionicons.glyphMap; style?: StyleProp<ViewStyle>; disabled?: boolean; testID?: string }>) {
  const { colors } = useTheme();
  const styles = useStyles();
  const content = children ?? label;
  return (
    <Pressable testID={testID} onPress={onPress} disabled={disabled} accessibilityRole="button" style={({ pressed }) => [styles.primaryButton, { backgroundColor: colors.brandPrimary, opacity: disabled ? 0.5 : pressed ? 0.82 : 1 }, style]}>
      <Text style={[styles.primaryText, { color: colors.onBrandPrimary }]}>{content}</Text>
      {icon ? <Ionicons name={icon} size={20} color={colors.onBrandPrimary} /> : null}
    </Pressable>
  );
}

export function SoftButton({ children, onPress, icon, style, testID }: PropsWithChildren<{ onPress: () => void; icon?: keyof typeof Ionicons.glyphMap; style?: StyleProp<ViewStyle>; testID?: string }>) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.softButton, { backgroundColor: colors.brandTertiary, opacity: pressed ? 0.72 : 1 }, style]}>
      {icon ? <Ionicons name={icon} size={18} color={colors.onBrandTertiary} /> : null}
      <Text style={[styles.softText, { color: colors.onBrandTertiary }]}>{children}</Text>
    </Pressable>
  );
}

/** The X in a dialog's top right corner. Put it after the dialog's ScrollView, so it doesn't scroll away. */
export function DialogClose({ onPress, testID }: { onPress: () => void; testID?: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel="Close" onPress={onPress} style={({ pressed }) => [styles.dialogClose, pressed && { opacity: 0.6 }]}>
      <Ionicons name="close" size={22} color={colors.onSurface} />
    </Pressable>
  );
}

export function ScreenTitle({
  eyebrow,
  title,
  subtitle,
  numberOfLines = 2,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  numberOfLines?: number;
}) {
  const styles = useStyles();
  return (
    <View style={styles.titleBlock}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
      <Text style={styles.title} numberOfLines={numberOfLines}>
        {title}
      </Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

/** The top of a full screen: back, a title and an emoji badge. */
export function ScreenHeader({ title, subtitle, emoji, onBack }: { title: string; subtitle: string; emoji: string; onBack: () => void }) {
  const styles = useStyles();
  return (
    <View style={styles.header}>
      <IconButton name="arrow-back" label="Back" onPress={onBack} />
      <View style={styles.headerText}>
        <Text style={styles.headerTitle}>{title}</Text>
        <Text style={styles.headerSub}>{subtitle}</Text>
      </View>
      <View style={styles.headerBadge}><Text style={styles.headerBadgeText}>{emoji}</Text></View>
    </View>
  );
}

export function StatTile({ icon, value, label, color }: { icon: keyof typeof Ionicons.glyphMap; value: string; label: string; color?: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return <View style={[styles.statTile, { backgroundColor: color ?? colors.surfaceSecondary }]}><Ionicons name={icon} size={21} color={colors.brandPrimary} /><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>;
}

const useStyles = makeStyles((colors) => ({
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: colors.brandPrimary, alignItems: "center", justifyContent: "center" },
  brandText: { color: colors.onSurface, fontSize: 22, fontWeight: "800", letterSpacing: -0.6 },
  iconButton: { width: 44, height: 44, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  primaryButton: { minHeight: 54, borderRadius: 18, paddingHorizontal: 22, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  primaryText: { fontSize: 16, fontWeight: "800" },
  dialogClose: { position: "absolute", top: 10, right: 10, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  softButton: { minHeight: 46, borderRadius: 15, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  softText: { fontSize: 14, fontWeight: "800" },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingVertical: 14 },
  headerText: { flex: 1, gap: 2 },
  headerTitle: { color: colors.onSurface, fontSize: 24, fontWeight: "900" },
  headerSub: { color: colors.muted, fontSize: 12, fontWeight: "600" },
  headerBadge: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.brandPrimary, alignItems: "center", justifyContent: "center" },
  headerBadgeText: { fontSize: 20 },
  titleBlock: { flex: 1, gap: 4 },
  eyebrow: { color: colors.brandPrimary, fontSize: 12, fontWeight: "800", letterSpacing: 1.4, textTransform: "uppercase" },
  title: { color: colors.onSurface, fontSize: 22, lineHeight: 28, fontWeight: "800", letterSpacing: -0.6 },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  statTile: { flex: 1, minHeight: 106, borderRadius: 20, padding: 15, gap: 5 },
  statValue: { color: colors.onSurface, fontSize: 22, fontWeight: "800", marginTop: 3 },
  statLabel: { color: colors.muted, fontSize: 12, fontWeight: "700" },
}));

export const textStyle: StyleProp<TextStyle> = { fontWeight: "700" };