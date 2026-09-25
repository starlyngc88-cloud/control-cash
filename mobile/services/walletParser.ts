export type ParsedPayment = {
  amount: number
  description: string
  date: string
  raw: string
}

// Tokens numéricos estrictos: nunca capturan espacios sueltos.
// Evita pegar un dígito ajeno al monto (p. ej. "ref 1 23,50 €" se leía como 123,50).
const T_SEP = String.raw`\d{1,3}(?:[.,]\d{3})+(?:,\d{1,2})?`
const T_SPACE = String.raw`\d{1,3}(?: \d{3})+(?:,\d{1,2})?`
const T_DEC = String.raw`\d+(?:[.,]\d{1,2})`
const T_BARE = String.raw`\d+`
const T_FMT = `${T_SEP}|${T_SPACE}|${T_DEC}`
const T_TOKEN = `${T_SEP}|${T_SPACE}|${T_DEC}|${T_BARE}`

// No acepta que el número siga con más dígitos, separadores, hora (12:30),
// fecha (12/05 o 12-05), pero sí permite "45,00 - concepto"
const GUARD = "(?![\\d.,:/]|-\\d)"

const AMOUNT_KEYWORDS = String.raw`monto|importe|valor|total|pago|pagado|pagaste|compra|compras|compraste|transferencia|transferiste|abono|abonaste|cargo|debito|débito|retiro|envio|envío|enviaste|recibiste`

function normalizeAmount(raw: string): number | null {
  let cleaned = raw.replace(/\s/g, "")
  if (!cleaned) return null

  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, "").replace(",", ".")
  } else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(cleaned)) {
    cleaned = cleaned.replace(/,/g, "")
  } else if (/^\d+,\d{1,2}$/.test(cleaned)) {
    cleaned = cleaned.replace(",", ".")
  } else {
    cleaned = cleaned.replace(/,/g, "")
  }

  // Teléfonos o referencias (10+ dígitos) nunca son montos
  const digits = cleaned.replace(/\D/g, "")
  if (digits.length === 0 || digits.length > 9) return null

  const amount = parseFloat(cleaned)
  return !isNaN(amount) && amount > 0 ? amount : null
}

type Candidate = {
  score: number
  value: number
}

function addMatches(candidates: Candidate[], text: string, pattern: RegExp, score: number) {
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`
  const re = new RegExp(pattern.source, flags)
  let iterations = 0
  let match: RegExpExecArray | null
  while ((match = re.exec(text)) !== null && iterations < 50) {
    iterations++
    const value = normalizeAmount(match[1])
    if (value !== null) candidates.push({ score, value })
    if (match.index === re.lastIndex) re.lastIndex += 1
  }
}

function extractAmount(text: string): number | null {
  const token = `${T_TOKEN}${GUARD}`
  const fmt = `${T_FMT}${GUARD}`
  // Números "pelados" sin símbolo: solo directos tras la palabra clave (Monto: 45)
  const bareDirect = `\\d{2,6}${GUARD}`
  // ...o con preposición (Pago por 150000), acotados para no coger referencias
  const barePrep = `\\d{3,6}${GUARD}`
  const kw = `(?:${AMOUNT_KEYWORDS})`
  const prepOpt = String.raw`(?:(?:de|por|en|con|a)\s+)?`
  const prepReq = String.raw`(?:(?:de|por|en|con|a)\s+)`

  const patterns: Array<[RegExp, number]> = [
    [new RegExp(`[$€]\\s*(${token})`), 50],
    [new RegExp(`(${token})\\s*[$€]`), 50],
    [new RegExp(`\\b(?:COP|USD|EUR)\\s*(${token})`, "i"), 45],
    [new RegExp(`(${token})\\s*(?:COP|USD|EUR)\\b`, "i"), 45],
    [new RegExp(`\\b${kw}\\b[\\s:.,\\-]*${prepOpt}[$€]\\s*(${token})`, "i"), 45],
    [new RegExp(`\\b${kw}\\b[\\s:.,\\-]*${prepOpt}[$€]?\\s*(${fmt})`, "i"), 35],
    [new RegExp(`\\b${kw}\\b[\\s:.,\\-]+(${bareDirect})`, "i"), 30],
    [new RegExp(`\\b${kw}\\b[\\s:.,\\-]+${prepReq}(${barePrep})`, "i"), 25],
    [new RegExp(`(${fmt})`), 20],
  ]

  const candidates: Candidate[] = []
  for (const [pattern, score] of patterns) {
    addMatches(candidates, text, pattern, score)
  }

  let best: Candidate | null = null
  for (const candidate of candidates) {
    if (!best || candidate.score > best.score) best = candidate
  }
  return best ? best.value : null
}

function extractCardName(text: string): string | null {
  const match = text.match(/con\s+(.+?)$/i)
  if (match) {
    const card = match[1].trim()
    if (card.length > 1) return card
  }
  return null
}

function extractDescription(title: string, text: string): string {
  const cleanText = text
    .replace(/[$€]\s*[\d.,]+/g, "")
    .replace(/[\d.,]+\s*€/g, "")
    .replace(/COP|USD|EUR/gi, "")
    .replace(/\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}/g, "")
    .replace(/\d{1,2}:\d{2}/g, "")
    .replace(/\*\*\d+/g, "")
    .replace(/✅/g, "")
    .replace(/con\s+/gi, "")
    .trim()

  const merchant = title.length > 3 ? title.trim() : null
  const cardName = extractCardName(text)

  if (merchant && cardName) return `${merchant} - ${cardName}`
  if (merchant) return merchant
  if (cleanText.length > 3) return cleanText
  return "Pago Wallet"
}

function extractDate(text: string): string {
  const datePatterns = [
    /(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/,
    /(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2})/,
  ]

  for (const pattern of datePatterns) {
    const match = text.match(pattern)
    if (match) {
      const [, day, month, year] = match
      const fullYear = year.length === 2 ? `20${year}` : year
      return `${fullYear}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`
    }
  }

  return new Date().toISOString().split("T")[0]
}

export function parseWalletNotification(title: string, text: string): ParsedPayment | null {
  const combined = `${title} ${text}`
  const amount = extractAmount(combined)

  if (!amount) return null

  return {
    amount,
    description: extractDescription(title, text),
    date: extractDate(combined),
    raw: combined,
  }
}
