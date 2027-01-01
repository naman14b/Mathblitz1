import { Modal, Pressable, Text, View } from "react-native";
import { PrimaryButton, SoftButton } from "@/src/components/ui";
import { makeStyles } from "@/src/theme";

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** One more choice, between the other two. */
  extra?: { label: string; onPress: () => void };
  /** Back button or a tap outside the card. Defaults to onCancel. */
  onDismiss?: () => void;
};

/** In-app dialog, used because Alert.alert does nothing in the web version. */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  extra,
  onDismiss = onCancel,
}: ConfirmDialogProps) {
  const styles = useStyles();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <Pressable style={styles.overlay} onPress={onDismiss}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.actions}>
            <PrimaryButton testID="confirm-dialog-confirm" onPress={onConfirm}>{confirmLabel}</PrimaryButton>
            {extra && <SoftButton testID="confirm-dialog-extra" icon="play-circle-outline" onPress={extra.onPress}>{extra.label}</SoftButton>}
            <SoftButton testID="confirm-dialog-cancel" onPress={onCancel}>{cancelLabel}</SoftButton>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  overlay: { flex: 1, backgroundColor: "rgba(0, 0, 0, 0.6)", alignItems: "center", justifyContent: "center", padding: 24 },
  card: { width: "100%", maxWidth: 360, backgroundColor: colors.surface, borderRadius: 24, padding: 22, gap: 8 },
  title: { color: colors.onSurface, fontSize: 20, fontWeight: "900" },
  message: { color: colors.muted, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  actions: { gap: 10, marginTop: 12 },
}));
