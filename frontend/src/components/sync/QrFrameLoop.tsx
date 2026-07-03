import { useEffect, useState } from "react";
import QrDisplay from "./QrDisplay";
import "./QrFrameLoop.css";

interface QrFrameLoopProps {
  frames: string[];
  intervalMs?: number;
  label?: string;
}

// Cycles through frames on a fixed interval, favoring scan reliability
// (slower, clearer changes) over raw throughput.
export default function QrFrameLoop({ frames, intervalMs = 700, label }: QrFrameLoopProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
    if (frames.length <= 1) return;
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % frames.length);
    }, intervalMs);
    return () => clearInterval(id);
  }, [frames, intervalMs]);

  if (frames.length === 0) return null;

  return (
    <div className="qr-frame-loop">
      <QrDisplay data={frames[index]} />
      <p className="qr-frame-loop-progress">
        {label ? `${label} — ` : ""}
        Frame {index + 1} / {frames.length}
      </p>
    </div>
  );
}
