import { useSyncExternalStore } from "react";

// When the paid ad-free time ends. The shop sets it, and the ads check it.
let endsAt = 0;
const listeners = new Set<() => void>();

export function setAdFreeUntil(time: number): void {
  if (time === endsAt) return;
  endsAt = time;
  listeners.forEach((listener) => listener());
}

/** True while banners and full-screen ads are switched off. Reward ads stay, because the player picks those. */
export function isAdFree(): boolean {
  return Date.now() < endsAt;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The end of the ad-free time, or null when there is none. */
export function useAdFreeUntil(): number | null {
  const isOn = useSyncExternalStore(subscribe, isAdFree, isAdFree);
  return isOn ? endsAt : null;
}
