import { useEffect, useRef, useState } from "react";
import QrScanner from "qr-scanner";
import "./QrCameraScanner.css";

interface QrCameraScannerProps {
  onDecode: (raw: string) => void;
  active: boolean;
}

type PermissionState = "pending" | "granted" | "denied";

export default function QrCameraScanner({ onDecode, active }: QrCameraScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<QrScanner | null>(null);
  const [permission, setPermission] = useState<PermissionState>("pending");

  useEffect(() => {
    if (!active || !videoRef.current) return;

    const scanner = new QrScanner(
      videoRef.current,
      (result) => onDecode(result.data),
      { preferredCamera: "environment", maxScansPerSecond: 5 }
    );
    scannerRef.current = scanner;

    scanner
      .start()
      .then(() => setPermission("granted"))
      .catch(() => setPermission("denied"));

    return () => {
      scanner.destroy();
      scannerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  if (!active) return null;

  return (
    <div className="qr-camera-scanner">
      <video ref={videoRef} className="qr-camera-scanner-video" muted playsInline />
      {permission === "denied" && (
        <div className="qr-camera-scanner-denied">
          <p>Camera access is needed to scan the QR code.</p>
          <p className="qr-camera-scanner-denied-hint">
            Check your browser's site permissions, then try again.
          </p>
          <button
            type="button"
            className="qr-camera-scanner-retry"
            onClick={() => {
              setPermission("pending");
              scannerRef.current?.start().then(() => setPermission("granted")).catch(() => setPermission("denied"));
            }}
          >
            Try Again
          </button>
        </div>
      )}
    </div>
  );
}
