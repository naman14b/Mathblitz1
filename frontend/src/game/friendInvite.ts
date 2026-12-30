import { useSyncExternalStore } from "react";
import { Platform } from "react-native";

// public/invite.html is the page behind this link. It opens the app, or the Play Store
// when the app isn't installed.
const INVITE_PAGE = "https://mathblitz1-eta.vercel.app/invite";

export const inviteLink = (code: string) => `${INVITE_PAGE}?code=${code}`;

/** The friend code in a link, or "" */
export const codeFromLink = (link: string) => link.match(/[?&]code=([0-9A-Za-z-]{8,12})(?:[&#]|$)/)?.[1].toUpperCase() ?? "";

/** `id` changes with every link, so tapping the same link again works too. */
type Invite = { code: string; id: number };

const onWeb = Platform.OS === "web" && typeof window !== "undefined";
let invite: Invite = { code: onWeb ? codeFromLink(window.location.search) : "", id: 1 };
const listeners = new Set<() => void>();

function update(code: string) {
  invite = { code, id: invite.id + 1 };
  listeners.forEach((listener) => listener());
}

export const receiveInvite = update;

export function clearInvite() {
  if (invite.code) update("");
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useInvite = () => useSyncExternalStore(subscribe, () => invite, () => invite);
