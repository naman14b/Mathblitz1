import { useState } from "react";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { useBackHandler } from "@/src/utils/useBackHandler";

/**
 * Makes Android's back button ask before leaving a game in progress.
 * Once the round is over there is nothing to lose, so pass `onBackWhenOver` to run instead.
 */
export function GameBackGuard({
  onLeave,
  onBackWhenOver,
  message = "Your progress in this round will be lost.",
}: {
  onLeave: () => void;
  onBackWhenOver?: () => void;
  message?: string;
}) {
  const [asking, setAsking] = useState(false);

  const isOver = Boolean(onBackWhenOver);
  // Don't let an unanswered question reappear if the player starts another round
  if (isOver && asking) setAsking(false);

  useBackHandler(() => {
    if (onBackWhenOver) onBackWhenOver();
    else setAsking(true);
    return true;
  });

  return (
    <ConfirmDialog
      visible={asking && !isOver}
      title="Leave this game?"
      message={message}
      confirmLabel="Keep playing"
      cancelLabel="Leave"
      onConfirm={() => setAsking(false)}
      onCancel={onLeave}
      onDismiss={() => setAsking(false)}
    />
  );
}
