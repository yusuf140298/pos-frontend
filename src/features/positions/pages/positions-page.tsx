import { BriefcaseBusiness } from "lucide-react"

import { SimpleMasterDataPage } from "@/features/simple-master-data/components/simple-master-data-page"
import type { SimpleMasterDataConfig } from "@/features/simple-master-data/config"
import { positionService } from "@/services/position.service"

/** Positions: the role an employee fills in the organisation, such as Kasir or Staf Gudang. */
const positionConfig: SimpleMasterDataConfig = {
  service: positionService,
  icon: BriefcaseBusiness,
  permissions: {
    create: "position.create",
    update: "position.update",
    delete: "position.delete",
  },
  label: "posisi",
  page: {
    section: "Master Data",
    title: "Manajemen Posisi",
    description: "Kelola daftar posisi dalam struktur organisasi.",
  },
  form: {
    namePlaceholder: "Contoh: Kasir",
    descriptionPlaceholder: "Tugas atau area kerja posisi ini (opsional)",
    createDescription: "Posisi baru dapat langsung ditetapkan untuk karyawan.",
    editDescription: "Perubahan berlaku untuk semua karyawan pada posisi ini.",
  },
  emptyExamples: "Kasir, Staf Gudang, atau Admin",
}

export default function PositionsPage() {
  return <SimpleMasterDataPage config={positionConfig} />
}
