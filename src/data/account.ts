/**
 * An account is a username and a password. It asks for no email: Auth keeps
 * the username as a synthetic address inside a domain only this app uses, so
 * an account here is never an email identity in the other apps that share the
 * same Supabase project. The sign-up function applies the same rules.
 */

export const ACCOUNT_DOMAIN = 'u.ventriculos.local'

export const USERNAME_MIN = 3
export const USERNAME_MAX = 32

/**
 * Letters and digits, optionally joined by single dots, hyphens or underscores.
 * A separator never starts, ends or doubles: `a..b` is not a valid address.
 */
const USERNAME = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/

export const normalizeUsername = (raw: string): string => raw.trim().toLowerCase()

export function isValidUsername(raw: string): boolean {
  const name = normalizeUsername(raw)
  return name.length >= USERNAME_MIN && name.length <= USERNAME_MAX && USERNAME.test(name)
}

export const PASSWORD_MIN = 8
/** The password hash reads 72 bytes at most, and an accented letter takes two. */
export const PASSWORD_MAX_BYTES = 72

export function isValidPassword(password: string): boolean {
  return password.length >= PASSWORD_MIN && new TextEncoder().encode(password).length <= PASSWORD_MAX_BYTES
}

/** The address Auth knows the account by. */
export const accountEmail = (username: string): string => `${normalizeUsername(username)}@${ACCOUNT_DOMAIN}`

/** The name to show for a signed-in session. */
export function usernameOf(email: string | null | undefined): string | null {
  if (!email) return null
  const suffix = `@${ACCOUNT_DOMAIN}`
  return email.endsWith(suffix) ? email.slice(0, -suffix.length) : email
}
