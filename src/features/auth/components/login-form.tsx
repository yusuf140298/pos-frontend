import { useRef } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowRight, Loader2, Mail } from "lucide-react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { PasswordInput } from "@/features/auth/components/password-input"
import {
  loginDefaultValues,
  loginSchema,
  type LoginFormValues,
} from "@/features/auth/schemas/login-schema"
import { isApiError } from "@/types/api"

interface LoginFormProps {
  /**
   * Called with validated values. The button stays in its loading state until the
   * promise settles. A rejected `ApiError` is shown to the user: field errors (422)
   * under the inputs, everything else as a toast.
   */
  onSubmit: (values: LoginFormValues) => Promise<void>
}

const serverFieldNames = ["email", "password"] as const satisfies readonly (keyof LoginFormValues)[]

/**
 * Maps a failed login request to a toast title and description.
 */
function describeLoginError(error: unknown): { title: string; description: string } {
  if (!isApiError(error)) {
    return { title: "Gagal masuk", description: "Terjadi kesalahan tak terduga. Silakan coba lagi." }
  }

  switch (error.status) {
    case null:
      return { title: "Masalah koneksi", description: error.message }
    case 401:
      return { title: "Gagal masuk", description: error.message }
    case 403:
      return { title: "Akses ditolak", description: error.message }
    case 422:
      return { title: "Periksa kembali isian Anda", description: error.message }
    case 429:
      return {
        title: "Terlalu banyak percobaan masuk",
        description: error.retryAfterSeconds
          ? `Tunggu ${error.retryAfterSeconds} detik sebelum mencoba lagi.`
          : "Tunggu sekitar satu menit sebelum mencoba lagi.",
      }
    default:
      return { title: "Gagal masuk", description: error.message || "Silakan coba lagi nanti." }
  }
}

const fieldInputClassName = "h-12 rounded-xl text-[15px] md:text-[15px]"

export function LoginForm({ onSubmit }: LoginFormProps) {
  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: loginDefaultValues,
    mode: "onSubmit",
    reValidateMode: "onChange",
  })

  /** Hard lock against double submits (e.g. rapid Enter presses before re-render). */
  const isSubmittingRef = useRef(false)
  const isSubmitting = form.formState.isSubmitting

  const handleValidSubmit = async (values: LoginFormValues) => {
    if (isSubmittingRef.current) {
      return
    }

    isSubmittingRef.current = true

    try {
      await onSubmit(values)
    } catch (error) {
      if (isApiError(error)) {
        for (const fieldName of serverFieldNames) {
          const message = error.errors[fieldName]?.[0]

          if (message) {
            form.setError(fieldName, { type: "server", message })
          }
        }
      }

      const { title, description } = describeLoginError(error)
      toast.error(title, { id: "login-error", description })
    } finally {
      isSubmittingRef.current = false
    }
  }

  return (
    <Form {...form}>
      <form
        noValidate
        aria-busy={isSubmitting}
        onSubmit={(event) => form.handleSubmit(handleValidSubmit)(event)}
        className="space-y-5"
      >
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem className="gap-2">
              <FormLabel className="text-[13px] font-medium text-foreground">Email</FormLabel>
              <div className="group/email relative">
                <Mail
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted-foreground transition-colors group-focus-within/email:text-brand"
                />
                <FormControl>
                  <Input
                    {...field}
                    type="email"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    autoFocus
                    placeholder="nama@perusahaan.com"
                    disabled={isSubmitting}
                    className={`${fieldInputClassName} pl-10.5`}
                  />
                </FormControl>
              </div>
              <FormMessage className="text-[13px] font-medium" />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem className="gap-2">
              <FormLabel className="text-[13px] font-medium text-foreground">Kata sandi</FormLabel>
              <FormControl>
                <PasswordInput
                  {...field}
                  placeholder="Masukkan kata sandi"
                  disabled={isSubmitting}
                  className={fieldInputClassName}
                />
              </FormControl>
              <FormMessage className="text-[13px] font-medium" />
            </FormItem>
          )}
        />

        <div className="flex items-center justify-between gap-4 pt-0.5">
          <FormField
            control={form.control}
            name="remember_me"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center gap-2.5">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                    onBlur={field.onBlur}
                    name={field.name}
                    ref={field.ref}
                    disabled={isSubmitting}
                  />
                </FormControl>
                <FormLabel className="cursor-pointer text-sm font-normal text-muted-foreground select-none data-[error=true]:text-muted-foreground">
                  Ingat saya
                </FormLabel>
              </FormItem>
            )}
          />

          <button
            type="button"
            onClick={() =>
              toast.info("Pemulihan kata sandi belum tersedia.", {
                id: "password-recovery",
                description: "Hubungi administrator untuk mengatur ulang kata sandi Anda.",
              })
            }
            className="rounded-md text-sm font-medium text-brand-dark underline-offset-4 transition-colors outline-none hover:text-brand hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Lupa kata sandi?
          </button>
        </div>

        <Button
          type="submit"
          disabled={isSubmitting}
          className="group/submit mt-2 h-12 w-full gap-2 rounded-xl text-[15px] font-semibold shadow-brand transition-all hover:shadow-[0_10px_24px_-8px_rgb(234_88_12/0.55)] disabled:opacity-70 disabled:shadow-none"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-[18px] animate-spin" aria-hidden="true" />
              Sedang masuk…
            </>
          ) : (
            <>
              Masuk
              <ArrowRight
                className="size-[18px] transition-transform group-hover/submit:translate-x-0.5"
                aria-hidden="true"
              />
            </>
          )}
        </Button>
      </form>
    </Form>
  )
}
