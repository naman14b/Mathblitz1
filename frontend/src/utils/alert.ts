import { Alert, AlertButton, Platform } from "react-native";

/** Alert.alert, which does nothing on the website, with the browser's own dialogs there. */
export function showAlert(title: string, message: string, buttons?: AlertButton[]): void {
  if (Platform.OS !== "web") {
    Alert.alert(title, message, buttons);
    return;
  }
  const text = `${title}\n\n${message}`;
  const cancel = buttons?.find((button) => button.style === "cancel");
  const action = buttons?.find((button) => button.style !== "cancel");
  if (!cancel) {
    window.alert(text);
    action?.onPress?.();
  } else if (window.confirm(text)) {
    action?.onPress?.();
  } else {
    cancel.onPress?.();
  }
}
