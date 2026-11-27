/**
 * Application-wide constants. The displayed name comes from the store settings
 * (GET /v1/public/store); APP_NAME is only the fallback until it is known.
 */
export const APP_NAME = "POS"

export const COPYRIGHT_YEAR = new Date().getFullYear()

/** Where users land after signing in when no previous page was requested. */
export const DEFAULT_AUTHENTICATED_PATH = "/dashboard"
