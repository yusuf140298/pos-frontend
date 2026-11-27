import { useState } from "react"
import { Building2, Info, LockKeyhole, LogOut, Loader2, UserRound, UserRoundX, UserCog } from "lucide-react"
import { toast } from "sonner"

import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { PermissionOverview } from "@/features/profile/components/permission-overview"
import { DetailList, ProfileCard } from "@/features/profile/components/profile-card"
import { ProfileHero } from "@/features/profile/components/profile-hero"
import { formatCalendarDate, formatDateTime, formatPhone, formatTenure } from "@/lib/format"
import { isApiError } from "@/types/api"

/**
 * Read-only profile of the signed-in user, built from GET /v1/auth/me: identity, employment,
 * account and effective permissions. The API has no self-service update endpoint yet, so
 * changes go through an administrator.
 */
export default function ProfilePage() {
  const { user, refreshUser, logout } = useAuth()
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  if (!user) {
    return null
  }

  const employee = user.employee
  const joinDate = formatCalendarDate(employee?.join_date ?? null)
  const tenure = formatTenure(employee?.join_date)

  const handleRefresh = async () => {
    setIsRefreshing(true)

    try {
      await refreshUser()
      toast.success("Data profil diperbarui", { id: "profile-refresh" })
    } catch (error) {
      toast.error("Data profil gagal dimuat ulang", {
        id: "profile-refresh",
        description: isApiError(error) ? error.message : "Silakan coba lagi.",
      })
    } finally {
      setIsRefreshing(false)
    }
  }

  const handleLogout = async () => {
    setIsLoggingOut(true)
    const { revokedOnServer } = await logout()

    if (revokedOnServer) {
      toast.success("Anda telah keluar", { id: "logout" })
    } else {
      toast.warning("Keluar dari perangkat ini", {
        id: "logout",
        description: "Server tidak dapat mengonfirmasi logout. Token sesi Anda akan kedaluwarsa dengan sendirinya.",
      })
    }
  }

  return (
    <div className="space-y-6">
      <ProfileHero user={user} isRefreshing={isRefreshing} onRefresh={() => void handleRefresh()} />

      <p className="flex gap-3 rounded-2xl border border-border bg-stone-50 px-4 py-3 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-stone-500" aria-hidden="true" />
        Data profil dikelola oleh administrator. Hubungi administrator jika ada data yang perlu diperbarui.
      </p>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {employee ? (
          <>
            <ProfileCard icon={UserRound} title="Informasi pribadi" description="Identitas dan kontak yang tercatat.">
              <DetailList
                items={[
                  { label: "Nama lengkap", value: employee.full_name },
                  { label: "NIP", value: employee.nip && <span className="font-mono">{employee.nip}</span>, copyValue: employee.nip },
                  { label: "Email", value: employee.email, copyValue: employee.email },
                  {
                    label: "Nomor HP",
                    value: employee.phone && <span className="tabular-nums">{formatPhone(employee.phone)}</span>,
                    copyValue: employee.phone,
                  },
                  { label: "Alamat", value: employee.address, isWide: true },
                ]}
              />
            </ProfileCard>

            <ProfileCard icon={Building2} title="Kepegawaian" description="Penempatan dan masa kerja Anda.">
              <DetailList
                items={[
                  { label: "Posisi", value: employee.position?.name },
                  { label: "Jabatan", value: employee.job_title?.name },
                  { label: "Tanggal bergabung", value: joinDate },
                  { label: "Masa kerja", value: tenure },
                ]}
              />
            </ProfileCard>
          </>
        ) : (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-card xl:col-span-2">
            <EmptyState
              icon={UserRoundX}
              title="Tidak terhubung dengan data karyawan"
              description="Akun ini tidak memiliki data karyawan, sehingga informasi pribadi dan kepegawaian tidak tersedia."
              className="py-10"
            />
          </div>
        )}

        <ProfileCard icon={UserCog} title="Akun" description="Informasi login Anda.">
          <DetailList
            items={[
              { label: "Username", value: user.username && `@${user.username}`, copyValue: user.username },
              { label: "Email login", value: user.email, copyValue: user.email },
              {
                label: "Verifikasi email",
                value: user.email_verified_at ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-500" />
                    Terverifikasi
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-stone-300" />
                    Belum terverifikasi
                  </span>
                ),
              },
              { label: "Role", value: user.roles && user.roles.length > 0 ? user.roles.join(", ") : null },
              { label: "Terdaftar sejak", value: formatDateTime(user.created_at) },
              { label: "Terakhir diperbarui", value: formatDateTime(user.updated_at) },
            ]}
          />
        </ProfileCard>

        <ProfileCard icon={LockKeyhole} title="Keamanan" description="Kata sandi dan sesi login.">
          <ul className="divide-y divide-border rounded-xl border border-border">
            <li className="flex flex-col gap-1 px-4 py-3.5">
              <p className="text-sm font-medium text-foreground">Kata sandi</p>
              <p className="text-sm text-muted-foreground">
                Penggantian kata sandi belum tersedia dari aplikasi. Hubungi administrator untuk mengatur ulang kata sandi Anda.
              </p>
            </li>
            <li className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-foreground">Sesi di perangkat ini</p>
                <p className="text-sm text-muted-foreground">Keluar jika Anda memakai perangkat bersama.</p>
              </div>
              <Button
                variant="outline"
                onClick={() => void handleLogout()}
                disabled={isLoggingOut}
                className="h-10 shrink-0 gap-2 rounded-xl px-4 text-red-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
              >
                {isLoggingOut ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <LogOut className="size-4" aria-hidden="true" />}
                {isLoggingOut ? "Sedang keluar…" : "Keluar"}
              </Button>
            </li>
          </ul>
        </ProfileCard>

        <PermissionOverview permissions={user.permissions} className="xl:col-span-2" />
      </div>
    </div>
  )
}
