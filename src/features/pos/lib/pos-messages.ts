import { translateReason } from "@/features/promotions/lib/promotion-errors"
import { isApiError } from "@/types/api"
import type { PosOrderType, PosPaymentStatus, PosQueueStatus, PosTransactionStatus } from "@/types/pos"

/** Backend messages (English) the cashier can run into, in Indonesian. */
const translations: Array<[RegExp, string]> = [
  [/cart may not have more than/i, "Pesanan sudah mencapai batas jumlah baris."],
  [/already has a transaction number and cannot be deleted/i, "Pesanan ini sudah punya nomor transaksi. Batalkan pesanan, bukan dihapus."],
  [/Choose the order type/i, "Pilih dulu Makan di tempat atau Bawa pulang."],
  [/take-away order cannot have a table/i, "Pesanan bawa pulang tidak memakai meja."],
  [/dine-in order needs a table/i, "Pesanan makan di tempat harus memilih meja."],
  [/selected table does not exist or is not active/i, "Meja tidak ditemukan atau sedang nonaktif."],
  [/Only a draft order \(cart\) can be changed/i, "Pesanan sedang menunggu pembayaran. Kembali ke pesanan dulu untuk mengubahnya."],
  [/Cart item not found/i, "Item sudah tidak ada di pesanan."],
  [/quantity of one line may not be greater/i, "Jumlah per item melebihi batas."],
  [/cart is empty/i, "Pesanan masih kosong."],
  [/Only an order waiting for payment can be reopened/i, "Pesanan ini tidak sedang menunggu pembayaran."],
  [/has a pending or paid payment/i, "Masih ada pembayaran yang menunggu. Batalkan pembayaran itu dulu."],
  [/cannot be cancelled\. A paid order must be refunded/i, "Pesanan yang sudah dibayar tidak bisa dibatalkan, gunakan refund."],
  [/cannot be refunded/i, "Pesanan ini tidak bisa di-refund."],
  [/amount received .* is less than the amount due/i, "Uang yang diterima kurang dari total tagihan."],
  [/QRIS needs an amount greater than zero/i, "QRIS tidak bisa untuk tagihan Rp 0. Gunakan tunai."],
  [/Cash payments are settled when they are created/i, "Pembayaran tunai langsung lunas saat dibuat."],
  [/paid payment cannot be cancelled/i, "Pembayaran yang sudah lunas tidak bisa dibatalkan. Gunakan refund."],
  [/This payment is already/i, "Pembayaran ini sudah selesai atau dibatalkan."],
  [/cannot be confirmed/i, "Pembayaran ini tidak bisa dikonfirmasi lagi."],
  [/no longer waiting for payment/i, "Pesanan sudah tidak menunggu pembayaran."],
  [/Enter the EDC approval/i, "Isi nomor approval / referensi dari mesin EDC."],
  [/looks like a card number/i, "Itu terlihat seperti nomor kartu. Isi nomor approval / trace dari struk EDC, bukan nomor kartu."],
  [/Check out the order before paying/i, "Selesaikan pesanan (checkout) sebelum membayar."],
  [/already been paid/i, "Pesanan ini sudah dibayar."],
  [/payment is already pending for this order/i, "Masih ada pembayaran lain yang menunggu. Konfirmasi atau batalkan dulu."],
  [/cannot be paid/i, "Pesanan ini tidak bisa dibayar."],
  [/do not have permission to confirm debit/i, "Akun Anda tidak boleh mengonfirmasi pembayaran debit."],
  [/receipt is available once the order has been paid/i, "Struk tersedia setelah pesanan dibayar."],
  [/order ticket is available once/i, "Tiket dapur tersedia setelah pesanan dibayar."],
  [/cannot change from/i, "Status antrean tidak bisa diubah ke tahap itu."],
  [/reached its usage limit|usage limit/i, "Kuota promosi sudah habis. Hitung ulang pesanan."],
]

export function translatePosMessage(message: string): string {
  const match = translations.find(([pattern]) => pattern.test(message))

  return match ? match[1] : translateReason(message)
}

/** One user-facing message for a failed POS request (first validation error, or the message). */
export function describePosError(error: unknown, fallback: string): string {
  if (!isApiError(error)) {
    return fallback
  }

  if (error.status === null) {
    return "Server tidak merespons. Periksa koneksi lalu coba lagi."
  }

  if (error.status === 403) {
    return translatePosMessage(error.message) !== error.message ? translatePosMessage(error.message) : "Akun Anda tidak memiliki izin untuk tindakan ini."
  }

  const firstValidation = Object.values(error.errors)[0]?.[0]

  return translatePosMessage(firstValidation ?? error.message ?? fallback)
}

export const orderTypeLabels: Record<PosOrderType, string> = {
  DINE_IN: "Makan di tempat",
  TAKE_AWAY: "Bawa pulang",
}

export const transactionStatuses: Record<PosTransactionStatus, { label: string; className: string }> = {
  DRAFT: { label: "Draft", className: "bg-stone-100 text-stone-700 ring-stone-200" },
  PENDING_PAYMENT: { label: "Menunggu bayar", className: "bg-amber-50 text-amber-800 ring-amber-200" },
  PAID: { label: "Dibayar", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  PROCESSING: { label: "Diproses", className: "bg-sky-50 text-sky-700 ring-sky-200" },
  READY: { label: "Siap", className: "bg-violet-50 text-violet-700 ring-violet-200" },
  COMPLETED: { label: "Selesai", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  CANCELLED: { label: "Dibatalkan", className: "bg-red-50 text-red-700 ring-red-200" },
  REFUNDED: { label: "Dikembalikan", className: "bg-red-50 text-red-700 ring-red-200" },
}

export const paymentStatusLabels: Record<PosPaymentStatus, string> = {
  UNPAID: "Belum dibayar",
  PENDING: "Menunggu",
  PAID: "Lunas",
  FAILED: "Gagal",
  EXPIRED: "Kedaluwarsa",
  CANCELLED: "Dibatalkan",
  REFUNDED: "Dikembalikan",
  PARTIALLY_REFUNDED: "Dikembalikan sebagian",
}

export const queueStatusLabels: Record<PosQueueStatus, string> = {
  WAITING: "Menunggu",
  CALLED: "Dipanggil",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
}

/** Today as Y-m-d in the browser's zone. */
export function todayDate(): string {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, "0")

  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
