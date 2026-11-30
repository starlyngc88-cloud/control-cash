import AsyncStorage from "@react-native-async-storage/async-storage"
import type { ParsedPayment } from "./walletParser"

export type WalletCaptureStatus =
  | "queued"
  | "processed"
  | "pending"
  | "review"
  | "error"
  | "ignored"

export type WalletCapture = {
  id: string
  title: string
  text: string
  packageName: string
  receivedAt: number
  parsed: ParsedPayment | null
  status: WalletCaptureStatus
  reason?: string
  expenseId?: string
  incomeId?: string
  retries: number
}

const STORAGE_KEY = "wallet_captures_v1"
const MAX_CAPTURES = 100

let writeQueue: Promise<unknown> = Promise.resolve()

function serialize<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task)
  writeQueue = next.catch(() => undefined)
  return next
}

async function readAll(): Promise<WalletCapture[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is WalletCapture => Boolean(item && typeof item.id === "string")
    )
  } catch {
    return []
  }
}

async function writeAll(items: WalletCapture[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_CAPTURES)))
}

export async function getCaptures(): Promise<WalletCapture[]> {
  return readAll()
}

export function upsertCapture(capture: WalletCapture): Promise<void> {
  return serialize(async () => {
    const items = await readAll()
    const index = items.findIndex((item) => item.id === capture.id)
    if (index >= 0) items[index] = { ...items[index], ...capture }
    else items.unshift(capture)
    await writeAll(items)
  })
}

export function updateCapture(id: string, patch: Partial<WalletCapture>): Promise<void> {
  return serialize(async () => {
    const items = await readAll()
    const index = items.findIndex((item) => item.id === id)
    if (index < 0) return
    items[index] = { ...items[index], ...patch }
    await writeAll(items)
  })
}

export function removeCapture(id: string): Promise<void> {
  return serialize(async () => {
    const items = await readAll()
    await writeAll(items.filter((item) => item.id !== id))
  })
}

export function clearCaptures(): Promise<void> {
  return serialize(async () => {
    await AsyncStorage.removeItem(STORAGE_KEY)
  })
}
