import type { AuthUser } from "@/features/auth/types/auth.types"

/** Up to two initials from the user's display name, e.g. "Budi Santoso" → "BS". */
export function getUserInitials(user: AuthUser | null): string {
  const parts = (user?.name ?? "").trim().split(/\s+/).filter(Boolean)

  if (parts.length === 0) {
    return "?"
  }

  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

/** Secondary line under the name: username, else email. */
export function getUserSubtitle(user: AuthUser | null): string {
  if (!user) {
    return ""
  }

  return user.username ? `@${user.username}` : user.email
}
