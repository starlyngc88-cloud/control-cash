import AsyncStorage from "@react-native-async-storage/async-storage"

const STORAGE_PREFIX = "@kellycash:cache:v1:"
const INDEX_KEY = `${STORAGE_PREFIX}index`
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000
const MAX_ENTRIES = 40
const MAX_MEMORY_ENTRIES = 12
const LOG_PREFIX = "[KellyCash][Cache]"

export type CacheTag =
  | "expenses"
  | "incomes"
  | "savings"
  | "budgets"
  | "commitments"
  | "future"
  | "tasks"
  | "people"
  | "categories"
  | "families"
  | "recurring"
  | "admin"
  | "all"

type IndexItem = {
  key: string
  tags: CacheTag[]
  storedAt: number
  scope: string
}

type CacheEntry<T = unknown> = IndexItem & {
  data: T
}

const memory = new Map<string, CacheEntry>()
let index: IndexItem[] = []
let indexLoaded = false
let indexPromise: Promise<void> | null = null
let persistChain: Promise<void> = Promise.resolve()
let generation = 0
let cacheEpoch = 0
const inflight = new Map<string, Promise<unknown>>()

function storageKey(key: string) {
  return STORAGE_PREFIX + key
}

function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function isFresh(storedAt: number) {
  return Date.now() - storedAt < DEFAULT_TTL_MS
}

async function loadIndex(): Promise<void> {
  if (indexLoaded) return
  if (!indexPromise) {
    indexPromise = (async () => {
      try {
        const parsed = safeParse<IndexItem[]>(await AsyncStorage.getItem(INDEX_KEY))
        if (Array.isArray(parsed)) {
          index = parsed.filter((item) => item && typeof item.key === "string" && isFresh(item.storedAt))
        }
      } catch (error) {
        console.warn(`${LOG_PREFIX} failed to load index`, error)
        index = []
      }
      indexLoaded = true
    })()
  }
  await indexPromise
}

function persistIndex() {
  const snapshot = JSON.stringify(index)
  const currentGeneration = generation
  persistChain = persistChain
    .catch(() => {})
    .then(async () => {
      if (currentGeneration !== generation) return
      await AsyncStorage.setItem(INDEX_KEY, snapshot)
    })
    .catch((error) => {
      console.warn(`${LOG_PREFIX} failed to persist index`, error)
    })
  return persistChain
}

function evictMemory() {
  while (memory.size > MAX_MEMORY_ENTRIES) {
    const oldest = memory.keys().next().value
    if (oldest === undefined) break
    memory.delete(oldest)
  }
}

function touchMemory(key: string, entry: CacheEntry) {
  memory.delete(key)
  memory.set(key, entry)
  evictMemory()
}

function removeKeys(keys: string[]) {
  if (keys.length === 0) return
  const drop = new Set(keys)
  index = index.filter((item) => !drop.has(item.key))
  keys.forEach((key) => memory.delete(key))
  void persistIndex()
  void AsyncStorage.multiRemove(keys.map(storageKey)).catch((error) => {
    console.warn(`${LOG_PREFIX} failed to remove entries`, error)
  })
}

export function initCache(): Promise<void> {
  return loadIndex()
}

export function cacheScope(userId: string, workspaceId: string | null): string {
  return `${userId}:${workspaceId ?? "none"}`
}

export function stableStringify(value: unknown): string {
  if (value === undefined) return "null"
  if (value === null || typeof value !== "object") return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map((item) => stableStringify(item)).join(",")}]`
  const obj = value as Record<string, unknown>
  const keys = Object.keys(obj)
    .filter((key) => obj[key] !== undefined)
    .sort()
  return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(obj[key])}`).join(",")}}`
}

export function buildCacheKey(scope: string, screen: string, params?: Record<string, unknown>): string {
  return `${scope}:${screen}:${stableStringify(params ?? {})}`
}

export function peekCache<T>(key: string): { data: T; storedAt: number } | null {
  if (!indexLoaded) return null
  const item = index.find((entry) => entry.key === key)
  if (!item || !isFresh(item.storedAt)) return null
  const entry = memory.get(key)
  if (!entry) return null
  touchMemory(key, entry)
  return { data: entry.data as T, storedAt: entry.storedAt }
}

export async function readCache<T>(key: string): Promise<{ data: T; storedAt: number } | null> {
  await loadIndex()
  const item = index.find((entry) => entry.key === key)
  if (!item) return null
  if (!isFresh(item.storedAt)) {
    removeKeys([key])
    return null
  }
  const memEntry = memory.get(key)
  if (memEntry) {
    touchMemory(key, memEntry)
    return { data: memEntry.data as T, storedAt: memEntry.storedAt }
  }
  try {
    const raw = await AsyncStorage.getItem(storageKey(key))
    const entry = safeParse<CacheEntry<T>>(raw)
    if (!entry || entry.key !== key) {
      removeKeys([key])
      return null
    }
    touchMemory(key, entry)
    return { data: entry.data, storedAt: entry.storedAt }
  } catch (error) {
    console.warn(`${LOG_PREFIX} failed to read entry`, { key, error })
    return null
  }
}

export async function writeCache<T>(key: string, data: T, tags: CacheTag[], scope: string): Promise<void> {
  try {
    await loadIndex()
    const storedAt = Date.now()
    const item: IndexItem = { key, tags, storedAt, scope }
    index = [...index.filter((entry) => entry.key !== key), item]
    if (index.length > MAX_ENTRIES) {
      const excess = index.length - MAX_ENTRIES
      const oldest = [...index].sort((a, b) => a.storedAt - b.storedAt).slice(0, excess).map((entry) => entry.key)
      removeKeys(oldest)
    }
    touchMemory(key, { ...item, data })
    void persistIndex()
    await AsyncStorage.setItem(storageKey(key), JSON.stringify({ ...item, data }))
  } catch (error) {
    console.warn(`${LOG_PREFIX} failed to write entry`, { key, error })
  }
}

export async function invalidateCache(tags: CacheTag[]): Promise<void> {
  if (tags.length === 0) return
  cacheEpoch += 1
  inflight.clear()
  await loadIndex()
  const tagSet = new Set(tags)
  if (tagSet.has("all")) {
    const allKeys = index.map((entry) => entry.key)
    removeKeys(allKeys)
    return
  }
  const keys = index
    .filter((entry) => entry.tags.some((tag) => tagSet.has(tag) || tag === "all"))
    .map((entry) => entry.key)
  removeKeys(keys)
}

export async function clearCache(): Promise<void> {
  generation += 1
  cacheEpoch += 1
  memory.clear()
  index = []
  indexLoaded = false
  indexPromise = null
  inflight.clear()
  try {
    const allKeys = await AsyncStorage.getAllKeys()
    const ours = allKeys.filter((key) => key.startsWith(STORAGE_PREFIX))
    if (ours.length > 0) await AsyncStorage.multiRemove(ours)
  } catch (error) {
    console.warn(`${LOG_PREFIX} failed to clear cache`, error)
  }
}

export function fetchIntoCache<T>(
  key: string,
  scope: string,
  tags: CacheTag[],
  loader: () => Promise<T>
): Promise<T> {
  const existing = inflight.get(key)
  if (existing) return existing as Promise<T>
  const epoch = cacheEpoch
  let promise: Promise<T> | undefined
  const run = (async () => {
    try {
      const data = await loader()
      if (epoch === cacheEpoch) await writeCache(key, data, tags, scope)
      return data
    } finally {
      if (promise && inflight.get(key) === promise) inflight.delete(key)
    }
  })()
  promise = run
  inflight.set(key, run)
  return run
}
