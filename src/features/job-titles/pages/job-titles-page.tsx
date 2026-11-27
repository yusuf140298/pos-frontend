import { IdCard } from "lucide-react"

import { SimpleMasterDataPage } from "@/features/simple-master-data/components/simple-master-data-page"
import type { SimpleMasterDataConfig } from "@/features/simple-master-data/config"
import { jobTitleService } from "@/services/job-title.service"

/** Job titles: organisational ranks such as Staff, Supervisor and Manager. */
const jobTitleConfig: SimpleMasterDataConfig = {
  service: jobTitleService,
  icon: IdCard,
  permissions: {
    create: "job_title.create",
    update: "job_title.update",
    delete: "job_title.delete",
  },
  label: "jabatan",
  page: {
    section: "Master Data",
    title: "Manajemen Jabatan",
    description: "Kelola daftar jabatan yang dapat diberikan kepada karyawan.",
  },
  form: {
    namePlaceholder: "Contoh: Supervisor",
    descriptionPlaceholder: "Tanggung jawab atau cakupan jabatan (opsional)",
    createDescription: "Jabatan baru dapat langsung diberikan kepada karyawan.",
    editDescription: "Perubahan berlaku untuk semua karyawan dengan jabatan ini.",
  },
  emptyExamples: "Staff, Supervisor, atau Manager",
}

export default function JobTitlesPage() {
  return <SimpleMasterDataPage config={jobTitleConfig} />
}
