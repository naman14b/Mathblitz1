import { useEffect, useEffectEvent } from "react";
import type { JourneyLevelDef, JourneyQuestion } from "../types";

export type BoardProps = {
  level: JourneyLevelDef;
  /** No touches count while a dialog is open, or once the round is over. */
  paused: boolean;
  /** Goes up each time the player uses a Hint. */
  hints: number;
  onAnswer: (question: JourneyQuestion, choiceId: string) => void;
};

/** Runs `then` a moment after `when` becomes true. It waits while the game is paused. */
export function useAfter(when: boolean, paused: boolean, ms: number, then: () => void) {
  const run = useEffectEvent(then);
  useEffect(() => {
    if (!when || paused) return;
    const timer = setTimeout(() => run(), ms);
    return () => clearTimeout(timer);
  }, [when, paused, ms]);
}
