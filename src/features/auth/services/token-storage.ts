/**
 * Stores the Sanctum personal access token.
 *
 * The backend returns the token in the JSON body and does not issue an HttpOnly
 * cookie, so the token has to live in JavaScript-accessible storage:
 * - default: sessionStorage (cleared when the tab/browser session ends)
 * - "Remember me": localStorage (survives restarts until the token expires server-side)
 *
 * Both are readable by any script on the page, so an XSS bug can steal the token.
 * This is a pragmatic first step, not a replacement for HttpOnly cookie auth
 * (e.g. Sanctum SPA authentication).
 */

const STORAGE_KEY = "auth.session"

interface StoredSession {
  token: string
  expiresAt: string | null
}

type StorageKind = "session" | "local"

function getStorage(kind: StorageKind): Storage | null {
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage
  } catch {
    return null
  }
}

function readFrom(kind: StorageKind): StoredSession | null {
  try {
    const raw = getStorage(kind)?.getItem(STORAGE_KEY)

    if (!raw) {
      return null
    }

    const parsed = JSON.parse(raw) as Partial<StoredSession>

    return typeof parsed.token === "string" && parsed.token !== ""
      ? { token: parsed.token, expiresAt: parsed.expiresAt ?? null }
      : null
  } catch {
    return null
  }
}

/** In-memory copy so every request does not hit Web Storage. */
let cachedSession: StoredSession | null | undefined

function isExpired(session: StoredSession): boolean {
  if (!session.expiresAt) {
    return false
  }

  const expiresAt = Date.parse(session.expiresAt)

  return Number.isFinite(expiresAt) && expiresAt <= Date.now()
}

export const tokenStorage = {
  /** Returns the stored token, or null when absent or already expired. */
  getToken(): string | null {
    if (cachedSession === undefined) {
      cachedSession = readFrom("session") ?? readFrom("local")
    }

    if (cachedSession && isExpired(cachedSession)) {
      tokenStorage.clear()
    }

    return cachedSession?.token ?? null
  },

  save(token: string, expiresAt: string | null, persist: boolean): void {
    tokenStorage.clear()

    const session: StoredSession = { token, expiresAt }

    try {
      getStorage(persist ? "local" : "session")?.setItem(STORAGE_KEY, JSON.stringify(session))
    } catch {
      // Storage can be unavailable (private mode, quota); the in-memory copy still works for this tab.
    }

    cachedSession = session
  },

  clear(): void {
    cachedSession = null

    for (const kind of ["session", "local"] as const) {
      try {
        getStorage(kind)?.removeItem(STORAGE_KEY)
      } catch {
        // Ignore storage access errors.
      }
    }
  },
}
