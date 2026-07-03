import { useState } from "react";
import {
  buildAckFrame,
  createReassemblyState,
  encodeFrame,
  extractRecords,
  ingestFrame,
  isReassemblyComplete,
  reassemblyProgress,
} from "../../utils/qrRelay";
import type { ReassemblyState } from "../../utils/qrRelay";
import { submitMatchRecord } from "../../api/scouting";
import QrCameraScanner from "./QrCameraScanner";
import QrDisplay from "./QrDisplay";
import "./SyncReceiveFlow.css";

type Step = "scanning" | "submitting" | "ack-ready";

export default function SyncReceiveFlow({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<Step>("scanning");
  const [state, setState] = useState<ReassemblyState>(createReassemblyState);
  const [ackFrame, setAckFrame] = useState<string | null>(null);

  const progress = reassemblyProgress(state);

  async function handleDecode(raw: string) {
    const next = ingestFrame(state, raw);
    setState(next);

    if (isReassemblyComplete(next) && step === "scanning") {
      setStep("submitting");
      const records = extractRecords(next);
      // Index-aligned to ri across the whole batch — extractRecords already
      // returns only complete records, which is every ri once the batch is
      // complete, but build defensively by ri rather than array position.
      const resByRi: (0 | 1)[] = new Array(next.rn ?? 0).fill(0);
      for (const { ri, record } of records) {
        try {
          await submitMatchRecord(record);
          resByRi[ri] = 1;
        } catch {
          resByRi[ri] = 0;
        }
      }

      const ack = buildAckFrame(next.sid ?? "", resByRi);
      setAckFrame(encodeFrame(ack));
      setStep("ack-ready");
    }
  }

  if (step === "scanning") {
    return (
      <div className="sync-receive-flow">
        <p className="sync-receive-flow-copy">
          Scan the QR codes on the other phone's screen. Keep it steady — this may take a few
          frames.
        </p>
        <QrCameraScanner active onDecode={handleDecode} />
        <p className="sync-receive-flow-progress">
          {progress.recordsTotal !== null
            ? `Record ${progress.recordsComplete + (progress.currentRecord ? 1 : 0)} of ${progress.recordsTotal}`
            : "Waiting for first frame…"}
          {progress.currentRecord
            ? ` — frame ${progress.currentRecord.captured}/${progress.currentRecord.total}`
            : ""}
        </p>
      </div>
    );
  }

  if (step === "submitting") {
    return (
      <div className="sync-receive-flow">
        <p className="sync-receive-flow-copy">Submitting records…</p>
      </div>
    );
  }

  return (
    <div className="sync-receive-flow">
      <p className="sync-receive-flow-copy">Show this back to the sending phone to confirm.</p>
      {ackFrame && <QrDisplay data={ackFrame} />}
      <button type="button" className="sync-receive-flow-primary" onClick={onDone}>
        Done
      </button>
    </div>
  );
}
