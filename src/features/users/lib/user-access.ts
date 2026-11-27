import { useAuth } from "@/features/auth/hooks/use-auth"
import type { ManagedUser } from "@/types/user"

/** App\Enums\SystemRole::SuperAdmin */
export const SUPER_ADMIN_ROLE = "Super Admin"

export function isSuperAdmin(user: ManagedUser | null | undefined): boolean {
  return Boolean(user?.roles?.includes(SUPER_ADMIN_ROLE))
}

/**
 * What the signed-in user may do with user accounts. Mirrors App\Policies\UserPolicy:
 * only a Super Admin may manage Super Admin accounts or grant the Super Admin role.
 * UI only; the API enforces the same rules.
 */
export function useUserAccess() {
  const { user: actor, can } = useAuth()
  const actorIsSuperAdmin = isSuperAdmin(actor)

  return {
    actorIsSuperAdmin,
    canCreate: can("user.create"),
    canUpdate: can("user.update"),
    canDelete: can("user.delete"),
    canAssignRoles: can("user.assign_role"),
    isSelf: (target: ManagedUser) => actor?.id === target.id,
    /** False for Super Admin accounts unless the actor is a Super Admin too. */
    canManage: (target: ManagedUser) => actorIsSuperAdmin || !isSuperAdmin(target),
  }
}
