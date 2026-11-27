import { ArrowLeft } from "lucide-react"
import { Link } from "react-router-dom"

import { Button } from "@/components/ui/button"

export function BackToListButton({ href }: { href: string }) {
  return (
    <Button asChild variant="outline" className="h-10 gap-2 rounded-xl px-4">
      <Link to={href}>
        <ArrowLeft className="size-4" aria-hidden="true" />
        Kembali ke daftar
      </Link>
    </Button>
  )
}
