import { useEffect, useRef, useState } from "react";
import "./PitPhotoCapture.css";

interface PitPhotoCaptureProps {
  photo: Blob | null;
  onChange: (photo: Blob | null) => void;
}

// Compressed client-side before it ever touches the IndexedDB queue — keeps
// local storage quota and eventual upload small. The backend re-encodes
// again on receipt (defense in depth, not a replacement) — see docs/adr/0010.
const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.8;

async function compressImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported on this device");
  ctx.drawImage(bitmap, 0, 0, width, height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Failed to encode photo"))),
      "image/jpeg",
      JPEG_QUALITY
    );
  });
}

export default function PitPhotoCapture({ photo, onChange }: PitPhotoCaptureProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!photo) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      onChange(await compressImage(file));
    } catch {
      setError("Couldn't process that photo — try again.");
    } finally {
      setBusy(false);
    }
  }

  function clear() {
    onChange(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="pit-photo-capture">
      <span className="field-label-text">Robot Photo</span>
      {previewUrl ? (
        <div className="pit-photo-preview">
          <img src={previewUrl} alt="Captured robot" />
          <button type="button" className="pit-photo-retake" onClick={clear}>
            Retake Photo
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="pit-photo-capture-btn"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
        >
          {busy ? "Processing…" : "Take Robot Photo"}
        </button>
      )}
      {error ? <p className="pit-photo-error">{error}</p> : null}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => handleFile(e.target.files?.[0])}
        className="pit-photo-input"
      />
    </div>
  );
}
