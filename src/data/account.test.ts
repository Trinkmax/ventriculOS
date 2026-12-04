import { describe, expect, it } from 'vitest'
import { accountEmail, isValidPassword, isValidUsername, normalizeUsername, usernameOf } from './account.ts'

describe('account usernames', () => {
  it('accepts what a clinician would type', () => {
    for (const ok of ['dra.gomez', 'uti-3', 'juan_p', 'abc', 'a1b', 'x'.repeat(32)]) expect(isValidUsername(ok)).toBe(true)
  })

  it('is forgiving about capitals and stray spaces', () => {
    expect(normalizeUsername('  Dra.Gomez ')).toBe('dra.gomez')
    expect(isValidUsername('  Dra.Gomez ')).toBe(true)
  })

  it('refuses an email, spaces, accents and odd edges', () => {
    for (const bad of ['', 'ab', 'x'.repeat(33), 'juan@hospital.com', 'juan perez', 'ñandu', '.punto', 'guion-', 'a..', 'a/b', 'dra..gomez', 'uti.-3', 'a__b']) {
      expect(isValidUsername(bad)).toBe(false)
    }
  })

  it('maps to a synthetic address and back', () => {
    expect(accountEmail(' Dra.Gomez ')).toBe('dra.gomez@u.ventriculos.local')
    expect(usernameOf('dra.gomez@u.ventriculos.local')).toBe('dra.gomez')
    expect(usernameOf(null)).toBe(null)
  })

  it('shows an address from elsewhere as it is', () => {
    expect(usernameOf('alguien@ejemplo.com')).toBe('alguien@ejemplo.com')
  })
})

describe('account passwords', () => {
  it('asks for 8 characters', () => {
    expect(isValidPassword('1234567')).toBe(false)
    expect(isValidPassword('12345678')).toBe(true)
  })

  it('counts bytes at the top, because that is what the hash reads', () => {
    expect(isValidPassword('a'.repeat(72))).toBe(true)
    expect(isValidPassword('a'.repeat(73))).toBe(false)
    expect(isValidPassword('ñ'.repeat(36))).toBe(true)
    expect(isValidPassword('ñ'.repeat(37))).toBe(false)
  })
})
