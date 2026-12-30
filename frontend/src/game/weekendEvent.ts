import { localDateString } from "@/src/utils/dates";

export const WEEKEND_BOSS_TOKENS = 25;

export type WeekendBoss = { name: string; emoji: string; title: string; quote: string; badge: string };

// A different boss each weekend, in this order. Add new ones at the end only, or
// badges that players already won would change.
const WEEKEND_BOSSES: WeekendBoss[] = [
  { name: "Captain Octo", emoji: "🐙", title: "Terror of the Times Tables", quote: "Eight arms, eight answers at once! Can your one brain keep up?", badge: "Ocean Captain" },
  { name: "Rex the Reckoner", emoji: "🦖", title: "King of Big Numbers", quote: "I've been counting for 66 million years. Show me what you've got!", badge: "Dino Tamer" },
  { name: "Zorg the Zero", emoji: "👽", title: "Visitor from Planet Minus", quote: "Earth maths is easy. Prove me wrong, small human!", badge: "Space Defender" },
  { name: "Mega Byte", emoji: "🤖", title: "The Unbeaten Machine", quote: "Beep. My sums are perfect. Yours have one minute.", badge: "Robot Tamer" },
  { name: "Drako Digits", emoji: "🐉", title: "Guardian of the Number Cave", quote: "Only the quickest thinkers may pass my cave!", badge: "Dragon Rider" },
  { name: "Boo Numbers", emoji: "👻", title: "The Haunted Calculator", quote: "Wrong answers make me stronger. Boo!", badge: "Ghost Chaser" },
  { name: "Sting Sum", emoji: "🦂", title: "Ruler of the Desert", quote: "One slip and the clock will sting you!", badge: "Desert Hero" },
  { name: "Frost Fang", emoji: "🐺", title: "Howler of the North", quote: "My answers are ice cold. Are you ready to freeze?", badge: "Frost Breaker" },
];

const BADGE_PREFIX = "weekend-";

/** The Saturday of the weekend that this date is in, or null on a weekday. */
export function weekendKey(date: Date = new Date()): string | null {
  const weekday = date.getDay();
  if (weekday !== 6 && weekday !== 0) return null;
  const saturday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - (weekday === 0 ? 1 : 0));
  return localDateString(saturday);
}

/** The weekend to show: the current one, or the next one on a weekday. */
export function shownWeekend(date: Date = new Date()): { key: string; daysUntil: number } {
  const key = weekendKey(date);
  if (key) return { key, daysUntil: 0 };
  const daysUntil = 6 - date.getDay();
  return { key: localDateString(new Date(date.getFullYear(), date.getMonth(), date.getDate() + daysUntil)), daysUntil };
}

export function weekendBoss(key: string): WeekendBoss {
  const [year, month, day] = key.split("-").map(Number);
  const week = Math.floor(Date.UTC(year, month - 1, day) / 604_800_000);
  return WEEKEND_BOSSES[week % WEEKEND_BOSSES.length];
}

export type WeekendBadge = { id: string; emoji: string; title: string; key: string };

export function weekendBadge(key: string): WeekendBadge {
  const boss = weekendBoss(key);
  return { id: `${BADGE_PREFIX}${key}`, emoji: boss.emoji, title: boss.badge, key };
}

/** Finds a weekend badge from the id saved in the player's equipped badges. */
export function weekendBadgeById(id: string): WeekendBadge | null {
  const key = id.startsWith(BADGE_PREFIX) ? id.slice(BADGE_PREFIX.length) : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(key) ? weekendBadge(key) : null;
}
