import { useCallback, useEffect, useRef, useState } from "react";
import type { QueuedPitRecord } from "../types/pitScouting";
import { getPending, markSynced } from "../utils/pitScoutingQueue";
import { submitPitRecord } from "../api/pitScouting";

// Mirrors useSyncQueue.ts's shape, but the underlying queue is IndexedDB
// (async) rather than localStorage, and this hook additionally retries the
// whole pending queue whenever the browser regains connectivity — see
// docs/adr/0010's "sync" decision.
export function usePitSyncQueue() {
  const [pending, setPending] = useState<QueuedPitRecord[]>([]);
  const [syncing, setSyncing] = useState(false);
  const syncingRef = useRef(false);

  const refresh = useCallback(async () => {
    setPending(await getPending());
  }, []);

  const syncPending = useCallback(async () => {
    if (syncingRef.current) return;
    syncingRef.current = true;
    setSyncing(true);
    try {
      const queued = await getPending();
      for (const entry of queued) {
        try {
          await submitPitRecord(entry.record, entry.photo);
          await markSynced(entry.id);
        } catch {
          // Still unreachable — leave this one queued and keep trying the rest.
        }
      }
    } finally {
      syncingRef.current = false;
      setSyncing(false);
      await refresh();
    }
  }, [refresh]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    window.addEventListener("online", syncPending);
    return () => window.removeEventListener("online", syncPending);
  }, [syncPending]);

  return { pending, syncing, refresh, syncPending };
}
