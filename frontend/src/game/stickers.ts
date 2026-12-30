export const STICKERS_PER_DAY = 2;
export const STICKER_PAGE_TOKENS = 30;

export type Sticker = { id: string; emoji: string; name: string };
export type StickerPage = { id: string; title: string; emoji: string; stickers: Sticker[] };

const page = (id: string, title: string, emoji: string, stickers: [string, string][]): StickerPage => ({
  id,
  title,
  emoji,
  stickers: stickers.map(([sticker, name], i) => ({ id: `${id}-${i + 1}`, emoji: sticker, name })),
});

// Saved albums use these ids, so only add stickers at the end of a page
export const STICKER_PAGES: StickerPage[] = [
  page("animals", "Animal Friends", "🐾", [["🦁", "Lion"], ["🐼", "Panda"], ["🦊", "Fox"], ["🐸", "Frog"], ["🐨", "Koala"], ["🦉", "Owl"], ["🐬", "Dolphin"], ["🐘", "Elephant"]]),
  page("space", "Outer Space", "🚀", [["🚀", "Rocket"], ["🌍", "Earth"], ["🌙", "Moon"], ["⭐", "Star"], ["🛸", "Flying Saucer"], ["🔭", "Telescope"], ["☄️", "Comet"], ["👽", "Alien"]]),
  page("food", "Yummy Food", "🍕", [["🍕", "Pizza"], ["🍦", "Ice Cream"], ["🍉", "Watermelon"], ["🍩", "Doughnut"], ["🥕", "Carrot"], ["🍓", "Strawberry"], ["🍍", "Pineapple"], ["🍿", "Popcorn"]]),
  page("sports", "Sports Day", "🏏", [["🏏", "Cricket"], ["⚽", "Football"], ["🏀", "Basketball"], ["🎾", "Tennis"], ["🏸", "Badminton"], ["🏓", "Table Tennis"], ["🚴", "Cycling"], ["🥇", "Gold Medal"]]),
  page("music", "Music & Art", "🎨", [["🎸", "Guitar"], ["🥁", "Drum"], ["🎹", "Piano"], ["🎺", "Trumpet"], ["🎻", "Violin"], ["🎨", "Paints"], ["🎭", "Theatre"], ["🎤", "Microphone"]]),
  page("nature", "Wild Nature", "🌈", [["🌈", "Rainbow"], ["🌻", "Sunflower"], ["🌴", "Palm Tree"], ["🌵", "Cactus"], ["🌊", "Ocean Wave"], ["🌋", "Volcano"], ["🍄", "Mushroom"], ["❄️", "Snowflake"]]),
];

export const STICKER_COUNT = STICKER_PAGES.reduce((sum, { stickers }) => sum + stickers.length, 0);

export type StickerAlbum = {
  collected: string[];
  /** Stickers earned on `date`. */
  date: string | null;
  earnedToday: number;
  claimedPages: string[];
  /** Won since the album was last opened. */
  unseen: string[];
};

export const EMPTY_ALBUM: StickerAlbum = { collected: [], date: null, earnedToday: 0, claimedPages: [], unseen: [] };

export const stickersLeftToday = (album: StickerAlbum, today: string) =>
  album.date === today ? Math.max(0, STICKERS_PER_DAY - album.earnedToday) : STICKERS_PER_DAY;

/**
 * Adds one new sticker, never a repeat, up to the daily limit. It comes from the first
 * two unfinished pages, so that a page fills up before long.
 */
export function earnSticker(album: StickerAlbum, today: string, random: () => number = Math.random): StickerAlbum {
  // A date in the future means the phone's clock was turned back
  if ((album.date && album.date > today) || stickersLeftToday(album, today) === 0) return album;
  const missing = STICKER_PAGES.map(({ stickers }) => stickers.filter(({ id }) => !album.collected.includes(id)))
    .filter((stickers) => stickers.length > 0)
    .slice(0, 2)
    .flat();
  if (missing.length === 0) return album;
  const { id } = missing[Math.floor(random() * missing.length)];
  return {
    ...album,
    collected: [...album.collected, id],
    date: today,
    earnedToday: album.date === today ? album.earnedToday + 1 : 1,
    unseen: [...album.unseen, id],
  };
}

export const isPageFull = (album: StickerAlbum, { stickers }: StickerPage) => stickers.every(({ id }) => album.collected.includes(id));

export const isPagePrizeReady = (album: StickerAlbum, page: StickerPage) =>
  isPageFull(album, page) && !album.claimedPages.includes(page.id);
