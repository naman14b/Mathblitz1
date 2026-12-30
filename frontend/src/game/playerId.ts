import { storage } from "@/src/utils/storage";

const PLAYER_ID_KEY = "funganit.player_id.v1";
const ID_PREFIX = "p_";

let cachedId: string | null = null;

const randomPart = () => Math.random().toString(36).slice(2, 12);

/**
 * Loads this device's player id, creating it on first use. Server records used to be
 * stored under the player's name, so players with the same name shared them.
 */
export async function loadPlayerId(): Promise<{ id: string; isNew: boolean }> {
  if (cachedId) return { id: cachedId, isNew: false };
  const saved = await storage.getItem<string>(PLAYER_ID_KEY, "");
  if (saved) {
    cachedId = saved;
    return { id: saved, isNew: false };
  }
  const id = `${ID_PREFIX}${Date.now().toString(36)}_${randomPart()}${randomPart()}`;
  cachedId = id;
  await storage.setItem(PLAYER_ID_KEY, id);
  return { id, isNew: true };
}

/** The id for server requests. loadProfile() loads it before any screen is shown. */
export function getPlayerId(): string {
  return cachedId ?? "player_local";
}

/** Whether an id was made here, and isn't a player name saved by an older version. */
export function isDevicePlayerId(id: string): boolean {
  return id.startsWith(ID_PREFIX);
}

export async function clearPlayerId(): Promise<void> {
  cachedId = null;
  await storage.removeItem(PLAYER_ID_KEY);
}
