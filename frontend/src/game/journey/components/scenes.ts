import { getLevelImage } from "@/src/game/levelAssets";

export type AmbientKind = "petals" | "snow" | "stars" | "fireflies" | "embers" | "clouds" | "sparkle";

type Scene = { picture: number; ambient: AmbientKind };

// Which painting each realm shows, from realm 1 on. After the last one they come round again.
const SCENES: Scene[] = [
  { picture: 6, ambient: "sparkle" },
  { picture: 1, ambient: "clouds" },
  { picture: 10, ambient: "snow" },
  { picture: 3, ambient: "snow" },
  { picture: 2, ambient: "petals" },
  { picture: 4, ambient: "fireflies" },
  { picture: 5, ambient: "sparkle" },
  { picture: 9, ambient: "clouds" },
  { picture: 11, ambient: "embers" },
  { picture: 7, ambient: "stars" },
  { picture: 8, ambient: "petals" },
];

// A coat of light that makes a returning scene look like another time of day
const TINTS = [null, "rgba(255, 122, 48, 0.30)", "rgba(44, 38, 150, 0.36)", "rgba(208, 60, 170, 0.24)", "rgba(0, 120, 130, 0.28)"];

export function sceneFor(worldNumber: number) {
  const { picture, ambient } = SCENES[(worldNumber - 1) % SCENES.length];
  const round = Math.floor((worldNumber - 1) / SCENES.length);
  return { image: getLevelImage(picture), ambient, tint: round === 0 ? null : TINTS[((round - 1) % (TINTS.length - 1)) + 1] };
}
