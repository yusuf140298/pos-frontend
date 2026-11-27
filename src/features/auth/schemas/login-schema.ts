import { z } from "zod"

/**
 * The Laravel login endpoint validates `email` with the `email` rule, so usernames are
 * not accepted yet. When the backend supports username login, relax the email check here.
 */
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email wajib diisi.")
    .pipe(z.email("Masukkan alamat email yang valid.")),
  password: z.string().min(1, "Kata sandi wajib diisi."),
  remember_me: z.boolean(),
})

export type LoginFormValues = z.infer<typeof loginSchema>

export const loginDefaultValues: LoginFormValues = {
  email: "",
  password: "",
  remember_me: false,
}
