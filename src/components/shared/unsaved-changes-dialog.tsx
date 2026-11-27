import { TriangleAlert } from "lucide-react"
import type { Blocker } from "react-router-dom"

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"

/** Confirmation shown while a navigation is blocked by `useUnsavedChangesGuard`. */
export function UnsavedChangesDialog({ blocker }: { blocker: Blocker }) {
  const isOpen = blocker.state === "blocked"

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !open && blocker.state === "blocked" && blocker.reset()}>
      <AlertDialogContent>
        <AlertDialogHeader className="flex-row items-start gap-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-200 ring-inset">
            <TriangleAlert className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1.5">
            <AlertDialogTitle>Tinggalkan halaman ini?</AlertDialogTitle>
            <AlertDialogDescription>
              Ada perubahan yang belum disimpan. Jika Anda keluar sekarang, perubahan tersebut akan hilang.
            </AlertDialogDescription>
          </div>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button
            variant="outline"
            autoFocus
            onClick={() => blocker.state === "blocked" && blocker.reset()}
            className="h-10 rounded-xl px-4"
          >
            Tetap di halaman
          </Button>
          <Button
            onClick={() => blocker.state === "blocked" && blocker.proceed()}
            className="h-10 rounded-xl bg-red-600 px-4 font-semibold text-white hover:bg-red-700 active:bg-red-800"
          >
            Tinggalkan tanpa menyimpan
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
