import { toast } from "sonner"

import { useDocumentTitle } from "@/hooks/use-document-title"

import { AppLogoMark } from "@/components/shared/app-logo"
import { Separator } from "@/components/ui/separator"
import { LoginBranding } from "@/features/auth/components/login-branding"
import { LoginForm } from "@/features/auth/components/login-form"
import { useAuth } from "@/features/auth/hooks/use-auth"
import type { LoginFormValues } from "@/features/auth/schemas/login-schema"
import { AuthLayout } from "@/layouts/auth-layout"

/**
 * After a successful login the auth state becomes "authenticated" and <GuestRoute>
 * redirects to the page the user originally requested, or /dashboard.
 */
export default function LoginPage() {
  const { login } = useAuth()
  useDocumentTitle("Masuk")

  const handleLogin = async (values: LoginFormValues): Promise<void> => {
    const user = await login({
      email: values.email,
      password: values.password,
      rememberMe: values.remember_me,
    })

    toast.success(`Selamat datang kembali, ${user.name}!`, { id: "login-success" })
  }

  return (
    <AuthLayout aside={<LoginBranding />}>
      <div className="space-y-8">
        <div className="space-y-5">
          <AppLogoMark className="hidden size-11 rounded-2xl md:inline-flex" />
          <div className="space-y-2">
            <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground sm:text-3xl">
              Selamat datang kembali
            </h1>
            <p className="text-[15px] text-muted-foreground">Masuk untuk melanjutkan ke akun Anda.</p>
          </div>
        </div>

        <LoginForm onSubmit={handleLogin} />

        <div className="space-y-6">
          <Separator />
          <p className="text-center text-sm text-muted-foreground">
            Belum punya akses?{" "}
            <span className="font-medium text-foreground">Hubungi administrator.</span>
          </p>
        </div>
      </div>
    </AuthLayout>
  )
}
