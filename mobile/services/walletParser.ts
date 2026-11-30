export type PaymentKind = "expense" | "income" | "unknown"

export type PaymentCurrency = "COP" | "EUR"

export type ParsedPayment = {
  amount: number
  description: string
  date: string
  raw: string
  kind: PaymentKind
  confidence: number
  currency: PaymentCurrency | null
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

const NEGATIVE_CONTEXT =
  /(saldo|disponible|cupo|limite|referencia|factura|cuenta|celular|telefono|ahorro|acumulado)/

const INCOME_STRONG = [
  "recibiste",
  "recibio",
  "recibieron",
  "te transfirieron",
  "te enviaron",
  "abono",
  "abonaste",
  "deposito",
  "depositaron",
  "te pagaron",
  "pagaron",
]

const INCOME_WEAK = ["ingreso", "entro", "entrada", "recibido"]

const EXPENSE_STRONG = [
  "pagaste",
  "compraste",
  "transferiste",
  "enviaste",
  "retiro",
  "debito",
  "cargo",
]

const EXPENSE_WEAK = ["pago", "compra", "gasto", "consumo", "suscripcion", "cobro"]

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function hasWord(haystack: string, word: string): boolean {
  return new RegExp(`\\b${escapeRegex(word)}\\b`).test(haystack)
}

function countKeywords(haystack: string, words: string[]): number {
  let count = 0
  for (const word of words) {
    if (hasWord(haystack, word)) count++
  }
  return count
}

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

type AmountCandidate = {
  score: number
  value: number
}

function addMatches(
  candidates: AmountCandidate[],
  text: string,
  pattern: RegExp,
  baseScore: number
) {
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`
  const re = new RegExp(pattern.source, flags)
  let iterations = 0
  let match: RegExpExecArray | null
  while ((match = re.exec(text)) !== null && iterations < 50) {
    iterations++
    const value = normalizeAmount(match[1])
    if (value !== null) {
      const before = normalize(text.slice(Math.max(0, match.index - 30), match.index))
      const score = NEGATIVE_CONTEXT.test(before) ? baseScore - 40 : baseScore
      if (score > 0) candidates.push({ score, value })
    }
    if (match.index === re.lastIndex) re.lastIndex += 1
  }
}

function extractAmount(text: string): AmountCandidate | null {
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

  const candidates: AmountCandidate[] = []
  for (const [pattern, score] of patterns) {
    addMatches(candidates, text, pattern, score)
  }

  let best: AmountCandidate | null = null
  for (const candidate of candidates) {
    if (!best || candidate.score > best.score) best = candidate
  }
  return best
}

function detectKind(text: string): PaymentKind {
  const normalized = normalize(text)
  const income = countKeywords(normalized, INCOME_STRONG) * 2 + countKeywords(normalized, INCOME_WEAK)
  const expense =
    countKeywords(normalized, EXPENSE_STRONG) * 2 + countKeywords(normalized, EXPENSE_WEAK)
  if (income > expense) return "income"
  if (expense > income) return "expense"
  return "unknown"
}

function extractCurrency(text: string): PaymentCurrency | null {
  const hasEur = text.includes("€") || /\bEUR\b/i.test(text)
  const hasCop = text.includes("$") || /\bCOP\b/i.test(text)
  if (hasEur && !hasCop) return "EUR"
  if (hasCop && !hasEur) return "COP"
  if (hasEur && hasCop) {
    if (/\bEUR\b/i.test(text)) return "EUR"
    if (/\bCOP\b/i.test(text)) return "COP"
  }
  return null
}

function cleanDescription(value: string): string {
  const cleaned = value
    .replace(/[$€]\s*[\d.,]+/g, " ")
    .replace(/[\d.,]+\s*[$€]/g, " ")
    .replace(/\b(COP|USD|EUR)\b/gi, " ")
    .replace(/\d{1,2}[/\-]\d{1,2}[/\-]\d{2,4}/g, " ")
    .replace(/\d{1,2}:\d{2}/g, " ")
    .replace(/\*+\d+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
  return cleaned.length > 120 ? `${cleaned.slice(0, 117)}...` : cleaned
}

function extractDescription(title: string, text: string): string {
  const cleaned = cleanDescription(text)
  if (cleaned.length > 3) return cleaned
  const cleanedTitle = cleanDescription(title)
  if (cleanedTitle.length > 3) return cleanedTitle
  return "Pago Wallet"
}

function localDateString(): string {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function extractDate(text: string): string {
  const datePatterns = [
    /(\d{1,2})[/\-](\d{1,2})[/\-](\d{4})/,
    /(\d{1,2})[/\-](\d{1,2})[/\-](\d{2})/,
  ]

  for (const pattern of datePatterns) {
    const match = text.match(pattern)
    if (match) {
      const [, day, month, year] = match
      const fullYear = year.length === 2 ? `20${year}` : year
      return `${fullYear}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`
    }
  }

  return localDateString()
}

export function parseWalletNotification(title: string, text: string): ParsedPayment | null {
  const combined = `${title} ${text}`.trim()
  const amount = extractAmount(combined)

  if (!amount) return null

  return {
    amount: amount.value,
    description: extractDescription(title, text),
    date: extractDate(combined),
    raw: combined,
    kind: detectKind(combined),
    confidence: Math.max(0, Math.min(1, amount.score / 50)),
    currency: extractCurrency(combined),
  }
}
