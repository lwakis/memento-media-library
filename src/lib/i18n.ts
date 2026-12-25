/**
 * The archive is personal, but the words around it should not be a language test.
 * English is the default; Russian covers the interface from the first screen to the last.
 * Object titles, notes, tags and anything the visitor typed stay untouched.
 */
import { KEYS } from './keys'
import { readRaw, writeRaw } from './storage'

export type Lang = 'en' | 'ru'

/** the language the current render is in; App sets it before children draw */
let activeLang: Lang | null = null
export function setActiveLang(lang: Lang | null): void { activeLang = lang }
export function currentLang(): Lang { return activeLang ?? readLang() }

export const LANG_KEY = KEYS.language

/* the Russian strings live in a separate chunk; tests and the entry point install them */
let DICT: Record<string, string> = {}

export function installDictionary(dict: Record<string, string>): void {
  DICT = dict
}

/** true once the Russian strings are in memory */
export function dictionaryReady(): boolean {
  return Object.keys(DICT).length > 0
}

/** load the Russian dictionary the first time it is needed; English never pays for it */
export async function ensureDictionary(lang: Lang): Promise<void> {
  if (lang !== 'ru' || Object.keys(DICT).length > 0) return
  try {
    const module = await import('./i18n.ru')
    installDictionary(module.RU_DICT)
  } catch {
    /* a failed chunk keeps English fallbacks rather than an empty screen */
  }
}






export function readLang(): Lang {
  return readRaw(LANG_KEY) === 'ru' ? 'ru' : 'en'
}

export function saveLang(lang: Lang): void {
  writeRaw(LANG_KEY, lang)
}

/** translate a known UI string; leave everything the visitor wrote untouched */
export function tr(lang: Lang, text: string): string {
  return lang === 'ru' ? DICT[text] ?? text : text
}

/** for components that do not own the language state but re-render with the app */
export function t(text: string): string {
  return tr(currentLang(), text)
}

export function dictionarySize(): number {
  return Object.keys(DICT).length
}

/** every key the dictionary knows — used by the tests that keep it honest */
export function dictionaryKeys(): string[] {
  return Object.keys(DICT)
}

/**
 * Counted nouns need more than one form: English has two, Russian has three.
 * `tp('objects', 2)` gives "2 объекта" / "2 objects" in the language on screen.
 */
const PLURALS: Record<string, { en: [string, string]; ru: [string, string, string] }> = {
  objects: { en: ['object', 'objects'], ru: ['объект', 'объекта', 'объектов'] },
  items: { en: ['item', 'items'], ru: ['объект', 'объекта', 'объектов'] },
  notes: { en: ['note', 'notes'], ru: ['заметка', 'заметки', 'заметок'] },
  books: { en: ['book', 'books'], ru: ['книга', 'книги', 'книг'] },
  films: { en: ['film', 'films'], ru: ['фильм', 'фильма', 'фильмов'] },
  volumes: { en: ['volume', 'volumes'], ru: ['том', 'тома', 'томов'] },
  editions: { en: ['edition', 'editions'], ru: ['издание', 'издания', 'изданий'] },
  pages: { en: ['page', 'pages'], ru: ['страница', 'страницы', 'страниц'] },
  days: { en: ['day', 'days'], ru: ['день', 'дня', 'дней'] },
  runs: { en: ['run', 'runs'], ru: ['серия', 'серии', 'серий'] },
  rows: { en: ['row', 'rows'], ru: ['строка', 'строки', 'строк'] },
  matches: { en: ['match', 'matches'], ru: ['совпадение', 'совпадения', 'совпадений'] },
  views: { en: ['view', 'views'], ru: ['вид', 'вида', 'видов'] },
  minutes: { en: ['minute', 'minutes'], ru: ['минута', 'минуты', 'минут'] },
  sessions: { en: ['session', 'sessions'], ru: ['сессия', 'сессии', 'сессий'] },
  shelves: { en: ['shelf', 'shelves'], ru: ['полка', 'полки', 'полок'] },
  times: { en: ['time', 'times'], ru: ['раз', 'раза', 'раз'] },
  files: { en: ['file', 'files'], ru: ['файл', 'файла', 'файлов'] },
}

let rulesRu: Intl.PluralRules | null = null

export function plural(lang: Lang, key: string, n: number): string {
  const forms = PLURALS[key]
  if (!forms) return key
  if (lang === 'ru') {
    try {
      if (!rulesRu) rulesRu = new Intl.PluralRules('ru')
      const rule = rulesRu.select(Math.abs(n))
      return rule === 'one' ? forms.ru[0] : rule === 'few' ? forms.ru[1] : forms.ru[2]
    } catch {
      return forms.ru[2]
    }
  }
  return Math.abs(n) === 1 ? forms.en[0] : forms.en[1]
}

/** a counted noun in the language on screen: `${n} ${tp('objects', n)}` */
export function tp(key: string, n: number): string {
  return plural(currentLang(), key, n)
}

/** the count together with its noun, the way it is written in a sentence */
export function count(n: number, key: string): string {
  return `${n} ${tp(key, n)}`
}
