import { QrCode, type LucideIcon } from "lucide-react"

import type { PaymentMethodId, PaymentProviderId } from "@/types/payment-settings"

export interface PaymentProviderDefinition {
  id: PaymentProviderId
  name: string
  description: string
  /** "available" when the backend has an integration for it, "planned" otherwise. */
  availability: "available" | "planned"
  methods: PaymentMethodId[]
  documentationUrl: string
}

export interface PaymentMethodDefinition {
  id: PaymentMethodId
  name: string
  description: string
  icon: LucideIcon
}

/**
 * Providers the application knows about (static UI metadata, not configuration).
 * Add a provider here once its backend gateway exists.
 */
export const paymentProviders: PaymentProviderDefinition[] = [
  {
    id: "midtrans",
    name: "Midtrans",
    description: "Payment gateway yang terintegrasi dengan backend untuk pembayaran QRIS.",
    availability: "available",
    methods: ["qris"],
    documentationUrl: "https://docs.midtrans.com/",
  },
  {
    id: "xendit",
    name: "Xendit",
    description: "Alternatif payment gateway. Integrasi backend belum tersedia.",
    availability: "planned",
    methods: ["qris"],
    documentationUrl: "https://docs.xendit.co/",
  },
]

export const paymentMethods: Record<PaymentMethodId, PaymentMethodDefinition> = {
  qris: {
    id: "qris",
    name: "QRIS",
    description: "Pembayaran dengan memindai kode QR standar Bank Indonesia dari aplikasi bank atau e-wallet.",
    icon: QrCode,
  },
}
