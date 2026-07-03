import { useEffect, useRef } from "react";
import QRCode from "qrcode";
import "./QrDisplay.css";

interface QrDisplayProps {
  data: string;
  size?: number;
}

export default function QrDisplay({ data, size = 280 }: QrDisplayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    QRCode.toCanvas(canvasRef.current, data, { errorCorrectionLevel: "M", width: size }).catch(
      () => {
        // Malformed/oversized data for a single frame — surfaced visually by
        // the canvas simply staying blank; callers control frame sizing via
        // qrRelay's byte budget, so this should not happen in practice.
      }
    );
  }, [data, size]);

  return <canvas ref={canvasRef} className="qr-display" width={size} height={size} />;
}
