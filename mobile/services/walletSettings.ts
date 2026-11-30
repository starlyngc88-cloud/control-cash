import AsyncStorage from "@react-native-async-storage/async-storage"

const PERSON_KEY = "wallet_person_id"
const INCOME_CATEGORY_KEY = "wallet_income_category_id"

async function read(key: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(key)
  } catch {
    return null
  }
}

async function write(key: string, value: string | null): Promise<void> {
  try {
    if (value) await AsyncStorage.setItem(key, value)
    else await AsyncStorage.removeItem(key)
  } catch {
    // Ignorar: la configuración es opcional.
  }
}

export function getWalletPersonId(): Promise<string | null> {
  return read(PERSON_KEY)
}

export function setWalletPersonId(id: string | null): Promise<void> {
  return write(PERSON_KEY, id)
}

export function getWalletIncomeCategoryId(): Promise<string | null> {
  return read(INCOME_CATEGORY_KEY)
}

export function setWalletIncomeCategoryId(id: string | null): Promise<void> {
  return write(INCOME_CATEGORY_KEY, id)
}
