import { describe, it, expect } from 'vitest'
import { t, TRANSLATIONS } from './translations'

describe('i18n translations', () => {
  it('returns English strings by default', () => {
    expect(t('nav_schedule')).toBe(TRANSLATIONS.en.nav_schedule)
  })

  it('returns localized string when language and key exist', () => {
    expect(t('nav_schedule', 'es')).toBe(TRANSLATIONS.es.nav_schedule)
    expect(t('nav_schedule', 'fr')).toBe(TRANSLATIONS.fr.nav_schedule)
  })

  it('falls back to English when language is unknown', () => {
    expect(t('nav_schedule', 'xx')).toBe(TRANSLATIONS.en.nav_schedule)
  })

  it('returns the key itself when missing from all locales', () => {
    expect(t('nonexistent_translation_key', 'en')).toBe('nonexistent_translation_key')
  })
})
