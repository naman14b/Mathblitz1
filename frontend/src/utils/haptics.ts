import * as Haptics from "expo-haptics";

/**
 * Drop-in for expo-haptics that follows the Vibration setting, so that no
 * screen has to check it. The app shell keeps the setting up to date.
 */
let enabled = true;

export function setVibrationEnabled(value: boolean): void {
  enabled = value;
}

export const ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle;
export const NotificationFeedbackType = Haptics.NotificationFeedbackType;

export async function impactAsync(style?: Haptics.ImpactFeedbackStyle): Promise<void> {
  if (enabled) await Haptics.impactAsync(style);
}

export async function notificationAsync(type?: Haptics.NotificationFeedbackType): Promise<void> {
  if (enabled) await Haptics.notificationAsync(type);
}

export async function selectionAsync(): Promise<void> {
  if (enabled) await Haptics.selectionAsync();
}
