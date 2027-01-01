import { useSyncExternalStore } from "react";
import { storage } from "@/src/utils/storage";
import { localDateString } from "@/src/utils/dates";
import { friendGameKey, FriendGame, FriendResult } from "./friendChallenge";
import { logGame } from "./practiceLog";
import { buyOutfit, NEW_PET, OutfitId, PetKind, petLevel, PetState, petXpFor, PlayKind, toggleOutfit } from "./pet";
import { earnSticker, EMPTY_ALBUM, isPagePrizeReady, STICKER_PAGE_TOKENS, STICKER_PAGES, StickerAlbum } from "./stickers";
import { WEEKEND_BOSS_TOKENS } from "./weekendEvent";

// The sticker album, the pet, weekend badges and friend results. They are saved apart from
// the profile, because a game that ends saves its own copy of the profile at the same time.

const COLLECTION_KEY = "funganit.collection.v1";
const MAX_FRIEND_RESULTS = 50;

type Collection = {
  album: StickerAlbum;
  pet: PetState;
  /** Saturdays of the weekends whose boss was beaten, oldest first. */
  weekendsWon: string[];
  /** This player's own result in each friend game, newest last. */
  friendResults: { game: string; result: FriendResult }[];
};

const EMPTY: Collection = { album: EMPTY_ALBUM, pet: NEW_PET, weekendsWon: [], friendResults: [] };

let state: Collection = EMPTY;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function show(next: Collection) {
  state = next;
  listeners.forEach((listener) => listener());
}

function update(changes: Partial<Collection>) {
  show({ ...state, ...changes });
  void storage.setItem(COLLECTION_KEY, state);
}

export async function loadCollection(): Promise<void> {
  loading ??= storage.getItem<Partial<Collection> | null>(COLLECTION_KEY, null).then((saved) => {
    if (saved) show({ ...EMPTY, ...saved, album: { ...EMPTY_ALBUM, ...saved.album }, pet: { ...NEW_PET, ...saved.pet } });
  });
  await loading;
}

/** Counts a finished round: it can earn a sticker, and the pet grows. */
export async function recordPlay(play: PlayKind): Promise<void> {
  // The other games are counted when their answers are saved
  if (play === "sudoku" || play === "puzzle") logGame();
  await loadCollection();
  const { album, pet } = state;
  update({
    album: earnSticker(album, localDateString()),
    pet: pet.kind ? { ...pet, xp: pet.xp + petXpFor(play) } : pet,
  });
}

/** Clears the "new" marks, once the player leaves the album. */
export function markStickersSeen(): void {
  if (state.album.unseen.length > 0) update({ album: { ...state.album, unseen: [] } });
}

/** Marks a full page's prize as taken. Returns the tokens to grant, or 0. */
export function claimStickerPage(pageId: string): number {
  const page = STICKER_PAGES.find(({ id }) => id === pageId);
  if (!page || !isPagePrizeReady(state.album, page)) return 0;
  update({ album: { ...state.album, claimedPages: [...state.album.claimedPages, pageId] } });
  return STICKER_PAGE_TOKENS;
}

export function choosePet(kind: PetKind): void {
  update({ pet: { ...state.pet, kind } });
}

export function markPetSeen(): void {
  const { level } = petLevel(state.pet.xp);
  if (state.pet.seenLevel !== level) update({ pet: { ...state.pet, seenLevel: level } });
}

export function addOutfit(id: OutfitId): void {
  update({ pet: buyOutfit(state.pet, id) });
}

/** Adds an outfit from the shop, and puts it on. Does nothing if the pet has it. */
export async function giveOutfit(id: OutfitId): Promise<void> {
  await loadCollection();
  if (!state.pet.owned.includes(id)) addOutfit(id);
}

export function wearOutfit(id: OutfitId): void {
  update({ pet: toggleOutfit(state.pet, id) });
}

/** Adds the weekend's badge. Returns the tokens to grant, or 0 if it was already won. */
export async function winWeekend(key: string): Promise<number> {
  await loadCollection();
  if (state.weekendsWon.includes(key)) return 0;
  update({ weekendsWon: [...state.weekendsWon, key] });
  return WEEKEND_BOSS_TOKENS;
}

export function getFriendResult(game: FriendGame): FriendResult | null {
  return state.friendResults.find((saved) => saved.game === friendGameKey(game))?.result ?? null;
}

export function saveFriendResult(game: FriendGame, result: FriendResult): void {
  if (getFriendResult(game)) return;
  update({ friendResults: [...state.friendResults, { game: friendGameKey(game), result }].slice(-MAX_FRIEND_RESULTS) });
}

export async function clearCollection(): Promise<void> {
  show(EMPTY);
  await storage.removeItem(COLLECTION_KEY);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useCollection(): Collection {
  return useSyncExternalStore(subscribe, () => state, () => state);
}
