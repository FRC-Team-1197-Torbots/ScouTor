import { useState } from "react";
import { useSyncQueue } from "../hooks/useSyncQueue";
import SyncRoleMenu from "../components/sync/SyncRoleMenu";
import SyncSendFlow from "../components/sync/SyncSendFlow";
import SyncReceiveFlow from "../components/sync/SyncReceiveFlow";
import "./Sync.css";

type Mode = "menu" | "send" | "receive";

export default function Sync() {
  const [mode, setMode] = useState<Mode>("menu");
  const { pending, refresh } = useSyncQueue();

  function handleDone() {
    refresh();
    setMode("menu");
  }

  return (
    <div className="sync-page">
      <div className="sync-page-role">Scout</div>
      <h1 className="sync-page-title">Sync Without Connectivity</h1>
      <p className="sync-page-description">
        No signal? Hand your queued records to any other phone that has connectivity — hold the
        two screens up to each other and follow the prompts.
      </p>

      {mode === "menu" && (
        <SyncRoleMenu
          pending={pending}
          onSend={() => setMode("send")}
          onReceive={() => setMode("receive")}
        />
      )}
      {mode === "send" && <SyncSendFlow pending={pending} onDone={handleDone} />}
      {mode === "receive" && <SyncReceiveFlow onDone={handleDone} />}
    </div>
  );
}
