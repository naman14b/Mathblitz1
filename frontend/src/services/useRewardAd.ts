import { useEffect, useRef, useState } from "react";
import { showAlert } from "@/src/utils/alert";
import { showRewardedAd } from "./ads";

/** Plays a reward ad for a button. onReward runs once the ad has closed, and only if it was watched. */
export function useRewardAd() {
  const [isLoading, setIsLoading] = useState(false);
  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const watch = async (onReward: () => void) => {
    if (isLoading) return;
    setIsLoading(true);
    let isEarned = false;
    await showRewardedAd(() => {
      isEarned = true;
    }).catch(() => false);
    if (isMounted.current) setIsLoading(false);
    if (isEarned) onReward();
    else showAlert("No reward this time", "The ad wasn't ready or didn't finish. Please try again in a moment.");
  };

  return { isLoading, watch };
}
