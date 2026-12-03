import { describe, expect, it } from 'vitest';
import { EN } from './en';
import { DICTIONARIES, LANGUAGES, initialLanguage } from './i18n.service';

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

describe('translations', () => {
  for (const { code } of LANGUAGES) {
    it(`${code} defines exactly the English keys, none empty, with the same placeholders`, () => {
      const dictionary = DICTIONARIES[code];
      expect(Object.keys(dictionary).sort()).toEqual(Object.keys(EN).sort());
      for (const [key, english] of Object.entries(EN)) {
        const text = dictionary[key as keyof typeof EN];
        expect(text.trim(), key).not.toBe('');
        expect(placeholders(text), key).toEqual(placeholders(english));
      }
    });
  }

  it('starts with the saved language, then the browser language, then English', () => {
    expect(initialLanguage('de', 'en-US')).toBe('de');
    expect(initialLanguage(null, 'de-CH')).toBe('de');
    expect(initialLanguage(null, 'fr-FR')).toBe('fr');
    expect(initialLanguage('it', 'fr-FR')).toBe('it');
    expect(initialLanguage('xx', 'hi-IN')).toBe('hi');
    expect(initialLanguage(null, 'pt-BR')).toBe('en');
    expect(initialLanguage(null, undefined)).toBe('en');
  });
});
