import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { planReminders } from "@/src/game/reminderPlan";

export const REMINDERS_AVAILABLE: boolean = true;

const CHANNEL_ID = "daily-reminder";

async function createChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Daily reminder",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

/** Asks the phone for permission. Android 13+ only shows the question once a channel exists. */
export async function requestReminderPermission(): Promise<boolean> {
  try {
    await createChannel();
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

// Each sync replaces every reminder, so they take turns
let work: Promise<void> = Promise.resolve();

/** Replaces the scheduled reminders. They are set on the phone itself; nothing is sent to a server. */
export function syncReminders(hour: number | null, playedToday: boolean): Promise<void> {
  work = work
    .then(async () => {
      await Notifications.cancelAllScheduledNotificationsAsync();
      if (hour === null || !(await Notifications.getPermissionsAsync()).granted) return;
      await createChannel();
      for (const { date, title, body } of planReminders(hour, playedToday)) {
        await Notifications.scheduleNotificationAsync({
          content: { title, body },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL_ID },
        });
      }
    })
    .catch(() => {});
  return work;
}
