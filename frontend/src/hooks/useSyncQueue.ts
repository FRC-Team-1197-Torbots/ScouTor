import { useCallback, useEffect, useState } from "react";
import type { QueuedRecord } from "../types/scouting";
import { getPending, QUEUE_KEY } from "../utils/scoutingQueue";

// scoutingQueue.ts has no pub/sub of its own — this hook adds reactive state
// on top of it. The `storage` event only fires in *other* tabs/windows, not
// the one that made the change, so any same-tab caller that mutates the
// queue (enqueue/markSynced) must call `refresh()` itself right after —
// relying on `storage` alone would silently miss same-tab updates.
export function useSyncQueue() {
  const [pending, setPending] = useState<QueuedRecord[]>(() => getPending());

  const refresh = useCallback(() => {
    setPending(getPending());
  }, []);

  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key === null || e.key === QUEUE_KEY) refresh();
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [refresh]);

  return { pending, refresh };
}
