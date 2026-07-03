import type { PitScoutingRecord, QueuedPitRecord } from "../types/pitScouting";

// IndexedDB, not localStorage — a queued entry carries a photo Blob, and
// localStorage only holds strings (would mean a ~33% base64 size tax) with a
// much smaller total quota. See docs/adr/0010.
const DB_NAME = "scoutor_pit";
const DB_VERSION = 1;
const STORE_NAME = "queue";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function runRequest<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode);
    const request = fn(tx.objectStore(STORE_NAME));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function enqueue(
  record: PitScoutingRecord,
  photo: Blob | null
): Promise<QueuedPitRecord> {
  const entry: QueuedPitRecord = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    record,
    photo,
    synced: false,
  };
  await runRequest("readwrite", (store) => store.add(entry));
  return entry;
}

export async function getQueue(): Promise<QueuedPitRecord[]> {
  return runRequest("readonly", (store) => store.getAll());
}

export async function getPending(): Promise<QueuedPitRecord[]> {
  return (await getQueue()).filter((r) => !r.synced);
}

export async function markSynced(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const entry = getReq.result as QueuedPitRecord | undefined;
      if (!entry) {
        resolve();
        return;
      }
      const putReq = store.put({ ...entry, synced: true });
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    };
    getReq.onerror = () => reject(getReq.error);
  });
}

export async function clearSynced(): Promise<void> {
  const synced = (await getQueue()).filter((r) => r.synced);
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    synced.forEach((r) => store.delete(r.id));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
