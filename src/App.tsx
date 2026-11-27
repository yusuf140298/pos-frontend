import { RouterProvider } from "react-router-dom"

import { Toaster } from "@/components/ui/sonner"
import { AuthProvider } from "@/features/auth/context/auth-context"
import { StoreBrandingProvider } from "@/features/store-branding/context/store-branding-context"
import { router } from "@/routes"

export default function App() {
  return (
    <StoreBrandingProvider>
      <AuthProvider>
        <RouterProvider router={router} />
        {/* Top center: clear of the user menu (top right) and sticky save bars (bottom). */}
        <Toaster position="top-center" closeButton />
      </AuthProvider>
    </StoreBrandingProvider>
  )
}
