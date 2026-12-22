import { Platform } from "react-native";

// Recordings stay in this browser's IndexedDB. They are never uploaded.
const DB = "sona-audio";
const STORE = "takes";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | undefined> {
  const db = await open();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

const supported = () => Platform.OS === "web" && typeof indexedDB !== "undefined";

// Playback is a bonus: a full disk or private window must not lose the answer.
export async function saveAudio(id: string, audio?: Blob): Promise<boolean> {
  if (!audio || !supported()) return false;
  try {
    await run("readwrite", (s) => s.put(audio, id));
    return true;
  } catch (err) {
    console.warn("Couldn't save the recording:", err);
    return false;
  }
}

export async function loadAudio(id: string): Promise<Blob | null> {
  if (!supported()) return null;
  try {
    return (await run<Blob>("readonly", (s) => s.get(id))) ?? null;
  } catch {
    return null;
  }
}

export async function deleteAudio(ids: string[]): Promise<void> {
  if (!supported() || ids.length === 0) return;
  await run("readwrite", (s) => {
    for (const id of ids) s.delete(id);
  });
}
