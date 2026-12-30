/** The website can't send reminders while it's closed, so the option is hidden there. */
export const REMINDERS_AVAILABLE: boolean = false;

export async function requestReminderPermission(): Promise<boolean> {
  return false;
}

export async function syncReminders(_hour: number | null, _playedToday: boolean): Promise<void> {}
