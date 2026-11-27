import { translatePosMessage } from "@/features/pos/lib/pos-messages"
import { isApiError } from "@/types/api"
import type { AccountSubtype, AccountType, ExpenseStatus, ExpenseTransactionType } from "@/types/finance"

export const accountTypeLabels: Record<AccountType, string> = {
  ASSET: "Aset",
  LIABILITY: "Kewajiban",
  EQUITY: "Ekuitas",
  REVENUE: "Pendapatan",
  EXPENSE: "Beban",
}

export const subtypeLabels: Record<AccountSubtype, string> = {
  CASH_AND_BANK: "Kas & bank",
  PAYMENT_CLEARING: "Clearing pembayaran",
  INVENTORY: "Persediaan",
  FIXED_ASSET: "Aset tetap",
  OTHER_ASSET: "Aset lainnya",
  ACCOUNTS_PAYABLE: "Utang usaha",
  TAX_PAYABLE: "Utang pajak",
  LOAN: "Pinjaman",
  OTHER_LIABILITY: "Kewajiban lainnya",
  OWNER_EQUITY: "Modal pemilik",
  RETAINED_EARNINGS: "Saldo laba",
  SALES: "Penjualan",
  SALES_DISCOUNT: "Diskon penjualan",
  SALES_RETURN: "Retur penjualan",
  OTHER_INCOME: "Pendapatan lainnya",
  COST_OF_GOODS_SOLD: "Harga pokok penjualan",
  OPERATING_EXPENSE: "Beban operasional",
  OTHER_EXPENSE: "Beban lainnya",
}

/** Subtypes grouped by account type (App\Enums\AccountSubtype). */
export const subtypesByType: Record<AccountType, AccountSubtype[]> = {
  ASSET: ["CASH_AND_BANK", "PAYMENT_CLEARING", "INVENTORY", "FIXED_ASSET", "OTHER_ASSET"],
  LIABILITY: ["ACCOUNTS_PAYABLE", "TAX_PAYABLE", "LOAN", "OTHER_LIABILITY"],
  EQUITY: ["OWNER_EQUITY", "RETAINED_EARNINGS"],
  REVENUE: ["SALES", "SALES_DISCOUNT", "SALES_RETURN", "OTHER_INCOME"],
  EXPENSE: ["COST_OF_GOODS_SOLD", "OPERATING_EXPENSE", "OTHER_EXPENSE"],
}

export const transactionTypes: Array<{
  value: ExpenseTransactionType
  label: string
  description: string
  /** Accounts the expense is booked to (ExpenseTransactionType::debitSubtypes). */
  debitSubtypes: AccountSubtype[]
  /** Accounts it may be paid from (ExpenseTransactionType::paymentSubtypes). */
  paymentSubtypes: AccountSubtype[]
}> = [
  { value: "OPERATING_EXPENSE", label: "Beban operasional", description: "Gaji, listrik, sewa, internet, dan biaya rutin lainnya.", debitSubtypes: ["OPERATING_EXPENSE"], paymentSubtypes: ["CASH_AND_BANK", "ACCOUNTS_PAYABLE"] },
  { value: "OTHER_EXPENSE", label: "Beban lainnya", description: "Biaya di luar operasional, mis. bunga atau denda.", debitSubtypes: ["OTHER_EXPENSE"], paymentSubtypes: ["CASH_AND_BANK", "ACCOUNTS_PAYABLE"] },
  {
    value: "ASSET_PURCHASE",
    label: "Pembelian aset",
    description: "Membeli peralatan atau persediaan; dicatat sebagai aset, bukan beban.",
    debitSubtypes: ["FIXED_ASSET", "INVENTORY", "OTHER_ASSET"],
    paymentSubtypes: ["CASH_AND_BANK", "ACCOUNTS_PAYABLE"],
  },
  { value: "PAYABLE_PAYMENT", label: "Pembayaran utang", description: "Melunasi utang usaha, pajak, atau pinjaman.", debitSubtypes: ["ACCOUNTS_PAYABLE", "TAX_PAYABLE", "LOAN", "OTHER_LIABILITY"], paymentSubtypes: ["CASH_AND_BANK"] },
]

export function transactionTypeDefinition(type: ExpenseTransactionType) {
  return transactionTypes.find((definition) => definition.value === type) ?? transactionTypes[0]
}

export const expenseStatuses: Record<ExpenseStatus, { label: string; className: string }> = {
  DRAFT: { label: "Draft", className: "bg-stone-100 text-stone-700 ring-stone-200" },
  POSTED: { label: "Diposting", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  CANCELLED: { label: "Dibatalkan", className: "bg-red-50 text-red-700 ring-red-200" },
  REVERSED: { label: "Dibalik", className: "bg-amber-50 text-amber-800 ring-amber-200" },
}

export const journalStatuses: Record<"DRAFT" | "POSTED", { label: string; className: string }> = {
  DRAFT: { label: "Draft", className: "bg-stone-100 text-stone-700 ring-stone-200" },
  POSTED: { label: "Diposting", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
}

/** Where a journal came from (journal source_type). */
export function sourceLabel(sourceType: string | null): string {
  switch (sourceType) {
    case null:
    case "":
    case "manual":
      return "Manual"
    case "expense":
      return "Pengeluaran"
    case "pos_transaction":
      return "Penjualan kasir"
    case "pos_refund":
      return "Refund kasir"
    case "payment_settlement":
      return "Settlement"
    case "journal_reversal":
      return "Pembalikan"
    case "stock_in":
      return "Barang masuk"
    case "stock_out":
      return "Barang keluar"
    case "stock_adjustment":
      return "Penyesuaian stok"
    default:
      return sourceType
  }
}

const financeTranslations: Array<[RegExp, string]> = [
  [/period of .* is closed|current accounting period is closed/i, "Periode akuntansi untuk tanggal ini sudah ditutup. Buka kembali periodenya atau pakai tanggal di periode yang masih buka."],
  [/Only a posted journal can be reversed/i, "Hanya jurnal yang sudah diposting yang bisa dibalik."],
  [/reversal journal cannot be reversed/i, "Jurnal pembalik tidak bisa dibalik lagi. Buat jurnal baru."],
  [/has already been reversed/i, "Jurnal ini sudah pernah dibalik."],
  [/posted journal cannot be changed/i, "Jurnal yang sudah diposting tidak bisa diubah. Balik jurnalnya sebagai koreksi."],
  [/Only manual draft journals can be deleted/i, "Hanya jurnal manual berstatus draft yang bisa dihapus."],
  [/Inactive accounts cannot be used/i, "Ada akun nonaktif di jurnal ini."],
  [/not balanced|must be equal|debit.*credit/i, "Total debit dan kredit harus sama."],
  [/type of a system account cannot be changed/i, "Jenis akun sistem tidak bisa diubah."],
  [/type of an account with journal lines/i, "Jenis akun yang sudah dipakai jurnal tidak bisa diubah."],
  [/system account cannot be deactivated/i, "Akun sistem tidak bisa dinonaktifkan karena dipakai aplikasi."],
  [/cannot be its own parent/i, "Akun tidak bisa menjadi induk dirinya sendiri."],
  [/is a system account or is in use/i, "Akun sistem atau akun yang sudah dipakai tidak bisa dihapus. Nonaktifkan saja."],
  [/is used by expenses and cannot be deleted/i, "Kategori sudah dipakai pengeluaran. Nonaktifkan saja."],
  [/category does not exist or is inactive/i, "Kategori tidak ditemukan atau nonaktif."],
  [/payment account must be/i, "Akun pembayaran tidak sesuai jenis pengeluaran (pilih kas/bank atau utang usaha)."],
  [/the account must be an active account/i, "Akun tidak sesuai jenis transaksi kategori ini."],
  [/already been taken/i, "Kode ini sudah dipakai."],
]

/** User-facing message for a failed finance request. */
export function describeFinanceError(error: unknown, fallback: string): string {
  if (!isApiError(error)) {
    return fallback
  }

  if (error.status === null) {
    return "Server tidak merespons. Periksa koneksi lalu coba lagi."
  }

  if (error.status === 403) {
    return "Akun Anda tidak memiliki izin untuk tindakan ini."
  }

  const message = Object.values(error.errors)[0]?.[0] ?? error.message ?? fallback
  const match = financeTranslations.find(([pattern]) => pattern.test(message))

  return match ? match[1] : translatePosMessage(message)
}

/** Journal sources for the filter (AccountingService callers + manual journals). */
export const sourceTypes = ["manual", "pos_transaction", "pos_refund", "expense", "payment_settlement", "stock_in", "stock_out", "stock_adjustment", "journal_reversal"]
