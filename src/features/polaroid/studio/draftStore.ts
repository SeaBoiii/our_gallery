import type { BoothSettings, PhotoCrop } from '../types'

/**
 * Keeps the booth draft (original photo files, crops and settings) in IndexedDB, so a
 * reload, a swipe back or iOS discarding the tab does not lose a guest's print.
 */
export type StoredDraft = {
  version: 1
  savedAt: number
  settings: BoothSettings
  slots: ({ file: File; crop: PhotoCrop } | null)[]
}

const DB = 'an-booth'
const STORE = 'drafts'
const KEY = 'current'
/** Drafts older than two days are from another occasion; start fresh. */
const MAX_AGE_MS = 2 * 24 * 60 * 60 * 1000

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') { resolve(null); return }
    try {
      const request = indexedDB.open(DB, 1)
      request.onupgradeneeded = () => request.result.createObjectStore(STORE)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(null)
    } catch { resolve(null) }
  })
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await open()
  if (!db) return null
  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(STORE, mode)
      const request = action(transaction.objectStore(STORE))
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(null)
      transaction.oncomplete = () => db.close()
    } catch { db.close(); resolve(null) }
  })
}

export async function saveDraft(draft: Omit<StoredDraft, 'version' | 'savedAt'>) {
  if (!draft.slots.some(Boolean)) return clearDraft()
  await run('readwrite', store => store.put({ ...draft, version: 1, savedAt: Date.now() } satisfies StoredDraft, KEY))
}

export async function loadDraft(): Promise<StoredDraft | null> {
  const stored = await run<StoredDraft | undefined>('readonly', store => store.get(KEY))
  if (!stored || stored.version !== 1 || Date.now() - stored.savedAt > MAX_AGE_MS || !stored.slots?.some(Boolean)) return null
  return stored
}

export async function clearDraft() {
  await run('readwrite', store => store.delete(KEY))
}
