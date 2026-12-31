import { useEffect, useState } from "react";
import { showInterstitialAd } from "./ads";

/** True once the game is over and the full-screen ad, if one was due, has closed. */
export function useAfterAdBreak(isGameOver: boolean): boolean {
  const [isAdDone, setIsAdDone] = useState(false);

  useEffect(() => {
    if (!isGameOver) return;
    let isCurrent = true;
    void showInterstitialAd()
      .catch(() => false)
      .then(() => {
        if (isCurrent) setIsAdDone(true);
      });
    return () => {
      isCurrent = false;
      setIsAdDone(false);
    };
  }, [isGameOver]);

  return isGameOver && isAdDone;
}
