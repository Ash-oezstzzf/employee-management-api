import { describe, expect, it } from 'vitest';
import { DE } from './de';
import { EN } from './en';
import { initialLanguage } from './i18n.service';

describe('translations', () => {
  it('German defines exactly the English keys, with the same placeholders', () => {
    expect(Object.keys(DE).sort()).toEqual(Object.keys(EN).sort());
    for (const [key, english] of Object.entries(EN)) {
      const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
      expect(placeholders(DE[key as keyof typeof EN]), key).toEqual(placeholders(english));
    }
  });

  it('starts with the saved language, then the browser language, then English', () => {
    expect(initialLanguage('de', 'en-US')).toBe('de');
    expect(initialLanguage(null, 'de-CH')).toBe('de');
    expect(initialLanguage('fr', 'fr-FR')).toBe('en');
  });
});
