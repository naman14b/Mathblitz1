export type PetKind = "cat" | "bunny" | "bear" | "dragon";
export type PetStage = "baby" | "junior" | "grown";
export type OutfitSlot = "head" | "face" | "neck";

export const PETS: { kind: PetKind; name: string }[] = [
  { kind: "cat", name: "Momo the Cat" },
  { kind: "bunny", name: "Kiki the Bunny" },
  { kind: "bear", name: "Bruno the Bear" },
  { kind: "dragon", name: "Zippy the Dragon" },
];

export type OutfitId = "party-hat" | "cap" | "wizard-hat" | "crown" | "glasses" | "sunglasses" | "bow-tie" | "scarf" | "medal" | "headphones";

export type Outfit = { id: OutfitId; name: string; slot: OutfitSlot; price: number };

/** Comes with the shop's starter pack, and can't be bought with tokens. */
export const STARTER_OUTFIT: OutfitId = "headphones";

export const OUTFITS: Outfit[] = [
  { id: "party-hat", name: "Party Hat", slot: "head", price: 20 },
  { id: "bow-tie", name: "Bow Tie", slot: "neck", price: 20 },
  { id: "glasses", name: "Round Glasses", slot: "face", price: 25 },
  { id: "cap", name: "Cricket Cap", slot: "head", price: 30 },
  { id: "scarf", name: "Cosy Scarf", slot: "neck", price: 35 },
  { id: "sunglasses", name: "Cool Shades", slot: "face", price: 45 },
  { id: "wizard-hat", name: "Wizard Hat", slot: "head", price: 60 },
  { id: "medal", name: "Gold Medal", slot: "neck", price: 80 },
  { id: "crown", name: "Royal Crown", slot: "head", price: 120 },
  { id: STARTER_OUTFIT, name: "Star Headphones", slot: "head", price: 0 },
];

export type PetState = {
  kind: PetKind | null;
  xp: number;
  owned: OutfitId[];
  wearing: Partial<Record<OutfitSlot, OutfitId>>;
  /** The level the player last saw, so Home can say when the pet has grown. */
  seenLevel: number;
};

export const NEW_PET: PetState = { kind: null, xp: 0, owned: [], wearing: {}, seenLevel: 1 };

export type PlayKind = "blitz" | "daily" | "kingdom" | "sudoku" | "puzzle" | "challenge" | "friend" | "weekend";

export const petXpFor = (play: PlayKind) => (play === "weekend" ? 30 : play === "sudoku" ? 20 : 10);

export const MAX_PET_LEVEL = 20;

/** Level 2 takes two rounds, and each level after it takes one more round than the last. */
export function petLevel(xp: number): { level: number; into: number; needed: number } {
  let level = 1;
  let into = xp;
  let needed = 20;
  while (level < MAX_PET_LEVEL && into >= needed) {
    into -= needed;
    level += 1;
    needed += 10;
  }
  return { level, into: level === MAX_PET_LEVEL ? needed : into, needed };
}

export const JUNIOR_LEVEL = 5;
export const GROWN_LEVEL = 10;

export const petStage = (level: number): PetStage => (level >= GROWN_LEVEL ? "grown" : level >= JUNIOR_LEVEL ? "junior" : "baby");

/** Puts an outfit on, or takes it off if the pet is already wearing it. */
export function toggleOutfit(pet: PetState, id: OutfitId): PetState {
  const outfit = OUTFITS.find((item) => item.id === id);
  if (!outfit || !pet.owned.includes(id)) return pet;
  return { ...pet, wearing: { ...pet.wearing, [outfit.slot]: pet.wearing[outfit.slot] === id ? undefined : id } };
}

export function buyOutfit(pet: PetState, id: OutfitId): PetState {
  if (pet.owned.includes(id)) return pet;
  return toggleOutfit({ ...pet, owned: [...pet.owned, id] }, id);
}
