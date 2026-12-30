import { ImageSourcePropType } from "react-native";

export const LEVEL_IMAGES: Record<number, ImageSourcePropType> = {
  1: require("@/assets/levels/level_1.jpg"),
  2: require("@/assets/levels/level_2.jpg"),
  3: require("@/assets/levels/level_3.jpg"),
  4: require("@/assets/levels/level_4.jpg"),
  5: require("@/assets/levels/level_5.jpg"),
  6: require("@/assets/levels/level_6.jpg"),
  7: require("@/assets/levels/level_7.jpg"),
  8: require("@/assets/levels/level_8.jpg"),
  9: require("@/assets/levels/level_9.jpg"),
  10: require("@/assets/levels/level_10.jpg"),
  11: require("@/assets/levels/level_11.jpg"),
};

const LEVEL_THUMBNAILS: Record<number, ImageSourcePropType> = {
  1: require("@/assets/levels/thumbs/level_1.jpg"),
  2: require("@/assets/levels/thumbs/level_2.jpg"),
  3: require("@/assets/levels/thumbs/level_3.jpg"),
  4: require("@/assets/levels/thumbs/level_4.jpg"),
  5: require("@/assets/levels/thumbs/level_5.jpg"),
  6: require("@/assets/levels/thumbs/level_6.jpg"),
  7: require("@/assets/levels/thumbs/level_7.jpg"),
  8: require("@/assets/levels/thumbs/level_8.jpg"),
  9: require("@/assets/levels/thumbs/level_9.jpg"),
  10: require("@/assets/levels/thumbs/level_10.jpg"),
  11: require("@/assets/levels/thumbs/level_11.jpg"),
};

/** 288px copy, for the small round header picture. */
export const ASTRONAUT_HEADER: ImageSourcePropType = require("@/assets/levels/thumbs/header_astronaut.jpg");

export function getLevelImage(level: number): ImageSourcePropType {
  const index = ((level - 1) % 11) + 1;
  return LEVEL_IMAGES[index] || LEVEL_IMAGES[1];
}

/** 288px version of the level picture, for cards and other small previews. */
export function getLevelThumbnail(level: number): ImageSourcePropType {
  return LEVEL_THUMBNAILS[((level - 1) % 11) + 1] || LEVEL_THUMBNAILS[1];
}

export function formatSecondsToTime(seconds?: number | string): string {
  const num = typeof seconds === "number" ? seconds : Number(seconds);
  if (isNaN(num) || num <= 0) return "--:--";
  const mins = Math.floor(num / 60);
  const secs = Math.floor(num % 60);
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}
