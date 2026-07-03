import { useMemo, useState } from "react";
import type { QueuedRecord } from "../../types/scouting";
import { buildRelaySession, encodeFrame, parseAck } from "../../utils/qrRelay";
import { markSynced } from "../../utils/scoutingQueue";
import QrFrameLoop from "./QrFrameLoop";
import QrCameraScanner from "./QrCameraScanner";
import "./SyncSendFlow.css";

interface SyncSendFlowProps {
  pending: QueuedRecord[];
  onDone: () => void;
}

type Step = "reviewing" | "displaying" | "confirming" | "summary";

export default function SyncSendFlow({ pending, onDone }: SyncSendFlowProps) {
  const [step, setStep] = useState<Step>("reviewing");
  const [summary, setSummary] = useState<{ synced: number; failed: number } | null>(null);

  const session = useMemo(() => buildRelaySession(pending), [pending]);
  const frames = useMemo(() => session.frames.map(encodeFrame), [session]);

  function handleAckScanned(raw: string) {
    const ack = parseAck(raw);
    if (!ack || ack.sid !== session.sid) return; // not our ack — keep scanning

    let synced = 0;
    let failed = 0;
    ack.res.forEach((result, ri) => {
      const queued = pending[ri];
      if (!queued) return;
      if (result === 1) {
        markSynced(queued.id);
        synced += 1;
      } else {
        failed += 1;
      }
    });

    setSummary({ synced, failed });
    setStep("summary");
  }

  if (step === "reviewing") {
    return (
      <div className="sync-send-flow">
        <p className="sync-send-flow-copy">
          Ready to send {pending.length} record{pending.length === 1 ? "" : "s"} to another
          phone. Hold this screen up to their camera when they're ready to scan.
        </p>
        <ul className="sync-send-flow-list">
          {pending.map((q) => (
            <li key={q.id}>
              Match {q.record.matchNumber} — Team {q.record.teamNumber}
            </li>
          ))}
        </ul>
        <button type="button" className="sync-send-flow-primary" onClick={() => setStep("displaying")}>
          Start Sending
        </button>
      </div>
    );
  }

  if (step === "displaying") {
    return (
      <div className="sync-send-flow">
        <p className="sync-send-flow-copy">Hold this steady for the other phone to scan.</p>
        <QrFrameLoop frames={frames} label={`${pending.length} record${pending.length === 1 ? "" : "s"}`} />
        <button
          type="button"
          className="sync-send-flow-primary"
          onClick={() => setStep("confirming")}
        >
          They've Scanned It — Confirm
        </button>
      </div>
    );
  }

  if (step === "confirming") {
    return (
      <div className="sync-send-flow">
        <p className="sync-send-flow-copy">
          Now scan the confirmation code on their screen.
        </p>
        <QrCameraScanner active onDecode={handleAckScanned} />
      </div>
    );
  }

  return (
    <div className="sync-send-flow">
      <div className="sync-send-flow-summary-icon">✓</div>
      <p className="sync-send-flow-copy">
        {summary?.synced ?? 0} record{summary?.synced === 1 ? "" : "s"} synced.
        {summary && summary.failed > 0 ? ` ${summary.failed} failed — still queued locally.` : ""}
      </p>
      <button type="button" className="sync-send-flow-primary" onClick={onDone}>
        Done
      </button>
    </div>
  );
}
