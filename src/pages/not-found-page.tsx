import { ArrowLeft } from "lucide-react"
import { Link } from "react-router-dom"

import { AppLogo } from "@/components/shared/app-logo"
import { Button } from "@/components/ui/button"
import { DEFAULT_AUTHENTICATED_PATH } from "@/config/app"
import { useDocumentTitle } from "@/hooks/use-document-title"

export default function NotFoundPage() {
  useDocumentTitle("Halaman tidak ditemukan")

  return (
    <div className="relative isolate flex min-h-svh flex-col overflow-hidden bg-background">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute top-0 left-1/2 h-80 w-[640px] -translate-x-1/2 rounded-full bg-brand-soft/70 blur-3xl" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(23_23_23/0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgb(23_23_23/0.04)_1px,transparent_1px)] mask-[radial-gradient(ellipse_60%_50%_at_50%_30%,black,transparent)] bg-size-[40px_40px]" />
      </div>

      <header className="px-5 pt-6 sm:px-8">
        <AppLogo />
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-6 pb-16 text-center">
        <p className="bg-linear-to-b from-brand to-brand-dark bg-clip-text text-7xl font-bold tracking-tighter text-transparent sm:text-8xl">
          404
        </p>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground">Halaman tidak ditemukan</h1>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground sm:text-[15px]">
          Halaman yang Anda cari tidak tersedia atau telah dipindahkan.
        </p>
        <Button asChild className="mt-8 h-11 gap-2 rounded-xl px-5 shadow-brand">
          <Link to={DEFAULT_AUTHENTICATED_PATH}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            Kembali ke Dashboard
          </Link>
        </Button>
      </main>
    </div>
  )
}
