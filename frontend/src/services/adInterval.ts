/**
 * The clock for full-screen ads. One is due once `intervalMs` has passed since the app opened or
 * since the last full-screen ad closed. Google doesn't allow them at launch, during play or back
 * to back, so a due ad waits for the end of the current game.
 */
export function createAdInterval(intervalMs: number, now: () => number = Date.now) {
  let lastAt = now();
  return {
    isDue: () => now() - lastAt >= intervalMs,
    restart: () => {
      lastAt = now();
    },
  };
}
