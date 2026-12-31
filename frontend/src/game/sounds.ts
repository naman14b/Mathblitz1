import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from "expo-audio";

export type SoundKey = "correct" | "wrong" | "levelup" | "tick" | "gameover" | "combo1" | "combo2" | "combo3" | "pop";

const SOURCES: Record<SoundKey, number> = {
  correct: require("@/assets/sounds/correct.wav"),
  wrong: require("@/assets/sounds/wrong.wav"),
  levelup: require("@/assets/sounds/levelup.wav"),
  tick: require("@/assets/sounds/tick.wav"),
  gameover: require("@/assets/sounds/gameover.wav"),
  combo1: require("@/assets/sounds/combo1.wav"),
  combo2: require("@/assets/sounds/combo2.wav"),
  combo3: require("@/assets/sounds/combo3.wav"),
  pop: require("@/assets/sounds/pop.wav"),
};

let players: Partial<Record<SoundKey, AudioPlayer>> = {};
let ready = false;
let readyPromise: Promise<void> | null = null;
const seeking: Partial<Record<SoundKey, boolean>> = {};

async function ensureReady(): Promise<void> {
  if (ready) return;
  if (!readyPromise) {
    readyPromise = (async () => {
      try {
        await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false });
      } catch {}
      (Object.keys(SOURCES) as SoundKey[]).forEach((key) => {
        if (!players[key]) {
          try {
            players[key] = createAudioPlayer(SOURCES[key]);
          } catch {}
        }
      });
      ready = true;
    })();
  }
  return readyPromise;
}

/**
 * Pre-warm all game audio players at startup so the very first answer tap
 * has zero initialization lag.
 */
export function preloadSounds(): void {
  ensureReady().catch(() => {});
}

function triggerPlayer(key: SoundKey): void {
  const player = players[key];
  if (!player) return;

  try {
    if (player.currentTime > 0) {
      if (seeking[key]) return; // Seek already in progress for this key
      seeking[key] = true;
      player
        .seekTo(0)
        .then(() => {
          seeking[key] = false;
          try {
            if (players[key] === player) {
              player.play();
            }
          } catch {}
        })
        .catch(() => {
          seeking[key] = false;
          try {
            if (players[key] === player) {
              player.play();
            }
          } catch {}
        });
      return;
    }
    player.play();
  } catch {
    // Non-fatal playback error
  }
}

// Follows the Sound effects setting, so that no screen has to check it
let soundEnabled = true;

export function setSoundEnabled(value: boolean): void {
  soundEnabled = value;
}

export function playSound(key: SoundKey, enabled: boolean = true): void {
  if (!enabled || !soundEnabled) return;
  // Synchronous fast-path once preloaded (zero microtask latency)
  if (ready) {
    triggerPlayer(key);
    return;
  }
  ensureReady()
    .then(() => triggerPlayer(key))
    .catch(() => {});
}

export function unloadSounds() {
  (Object.keys(players) as SoundKey[]).forEach((key) => {
    try {
      players[key]?.remove();
    } catch {}
  });
  players = {};
  (Object.keys(seeking) as SoundKey[]).forEach((k) => delete seeking[k]);
  ready = false;
  readyPromise = null;
}
