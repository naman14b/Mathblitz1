import { codeFromLink, receiveInvite } from "@/src/game/friendInvite";

/** Takes the code out of a friend's link. The app is a single route. */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  const code = codeFromLink(path);
  if (!code) return path;
  receiveInvite(code);
  return initial ? "/" : ""; // Already open: nowhere to go
}
