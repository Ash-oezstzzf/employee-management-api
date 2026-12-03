import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { DE } from './de';
import { EN, TranslationKey } from './en';

export type Lang = 'en' | 'de';

const STORAGE_KEY = 'peopledesk-lang';
const DICTIONARIES: Record<Lang, Record<TranslationKey, string>> = { en: EN, de: DE };

/** Keys that come as a ".one" / ".other" pair, e.g. "directory.showing". */
export type PluralBase = { [K in TranslationKey]: K extends `${infer Base}.one` ? Base : never }[TranslationKey];

/** Saved choice first, then the browser language, then English. */
export function initialLanguage(saved: string | null, browser: string | undefined): Lang {
  if (saved === 'en' || saved === 'de') return saved;
  return browser?.toLowerCase().startsWith('de') ? 'de' : 'en';
}

/**
 * Runtime translations without a library: the language is a signal, so every template that calls
 * t() re-renders when it changes. Values are inserted as text (never HTML), so translations and
 * parameters cannot inject markup.
 */
@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly document = inject(DOCUMENT);
  readonly lang = signal<Lang>(initialLanguage(readSaved(), this.document.defaultView?.navigator.language));
  /** Locale id for Angular's number pipe. */
  readonly locale = computed(() => (this.lang() === 'de' ? 'de-DE' : 'en-US'));

  constructor() {
    effect(() => {
      const lang = this.lang();
      this.document.documentElement.lang = lang;
      try {
        localStorage.setItem(STORAGE_KEY, lang);
      } catch {
        // Storage can be unavailable (private mode); the choice then lasts for this visit only.
      }
    });
  }

  t(key: TranslationKey, params?: Record<string, string | number>): string {
    const text = DICTIONARIES[this.lang()][key] ?? EN[key] ?? key;
    if (!params) return text;
    return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
  }

  /** Picks the singular or plural text for a count. */
  plural(base: PluralBase, count: number): string {
    return this.t(`${base}.${count === 1 ? 'one' : 'other'}` as TranslationKey, { count });
  }

  toggle(): void {
    this.lang.update(lang => (lang === 'en' ? 'de' : 'en'));
  }
}

function readSaved(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}
