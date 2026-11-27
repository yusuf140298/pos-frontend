const wholeRupiahFormatter = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 })
const fractionalRupiahFormatter = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 2 })

const groupingFormatter = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 })

/** 15000 → "Rp 15.000"; 12500.5 → "Rp 12.500,50" (cents only when there are any). */
export function formatRupiah(value: number): string {
  const formatter = Number.isInteger(value) ? wholeRupiahFormatter : fractionalRupiahFormatter

  return formatter.format(value).replace(/ /g, " ")
}

/**
 * Normalizes what the user types into an Indonesian-formatted amount with at most two
 * decimals: "15000" → "15.000", "12500,5" → "12.500,5". Dots are grouping separators and
 * the comma is the decimal separator.
 */
export function formatRupiahInput(raw: string): string {
  const cleaned = raw.replace(/[^\d,]/g, "")
  const [integerPart = "", ...decimalParts] = cleaned.split(",")
  /** StoreProductRequest::MAX_PRICE has 13 integer digits. */
  const integerDigits = integerPart.replace(/^0+(?=\d)/, "").slice(0, 13)
  const groupedInteger = integerDigits === "" ? "" : groupingFormatter.format(Number(integerDigits))

  if (decimalParts.length === 0) {
    return groupedInteger
  }

  return `${groupedInteger || "0"},${decimalParts.join("").slice(0, 2)}`
}

/** "12.500,5" → "12500.5" (API decimal string); "" → "". */
export function rupiahInputToDecimal(formatted: string): string {
  const normalized = formatted.replace(/\./g, "").replace(",", ".")

  return normalized.endsWith(".") ? normalized.slice(0, -1) : normalized
}

/** 12500.5 → "12.500,5" for an input's initial value. */
export function decimalToRupiahInput(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return ""
  }

  return formatRupiahInput(String(value).replace(".", ","))
}
