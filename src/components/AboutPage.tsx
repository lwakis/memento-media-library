import { BookOpen, Keyboard, Lock, Sparkles, TriangleAlert } from 'lucide-react'
import { BrandMark } from './BrandMark'
import { currentLang, t } from '../lib/i18n'
import { formatLong, isIsoDay } from '../lib/dates'

/**
 * The little question mark in the header should answer something. This is the
 * honest answer: what Memento is, where the data lives, what leaves the browser
 * and where the pictures come from — without pretending there is a server behind it.
 */
export function AboutPage({
  onShortcuts,
  count,
  version,
  buildDate = '',
}: {
  onShortcuts: () => void
  count: number
  version: string
  buildDate?: string
}) {
  const doc = (name: string) => `${import.meta.env.BASE_URL}docs/${name}.html`
  const built = buildDate && buildDate !== 'dev' ? (isIsoDay(buildDate) ? formatLong(buildDate) : buildDate) : ''
  const ru = currentLang() === 'ru'
  const guides = [
    { href: doc('user-guide'), label: t('User guide (English)') },
    { href: doc('user-guide.ru'), label: t('Руководство пользователя (RU)') },
  ]
  const ordered = ru ? [...guides].reverse() : guides

  return (
    <div className="about-page">
      <div className="page-intro">
        <div className="eyebrow">{t('THE ARCHIVE')} / {t('ABOUT')}</div>
        <h1>
          {t('A quiet home for')} <em>{t('your things.')}</em>
        </h1>
        <p>{t('Memento keeps track of what you read, watch, play and listen to — and gives it somewhere to live.')}</p>
      </div>

      <div className="about-grid">
        <section>
          <BrandMark size={20} />
          <h2>{t('What it is')}</h2>
          <p>
            {t('A local archive with a 3D room at the front.')} {count} {t('objects can live on its shelves, with covers, series, notes, quotes and the history of every pass through them.')}
          </p>
        </section>
        <section>
          <Lock size={20} />
          <h2>{t('Where the data is')}</h2>
          <p>{t('In this browser only. There is no account, no cloud and no sync. Your own books, comics, films and music stay in this browser and are never uploaded; JSON exports carry their names, not the files. Export a JSON file now and then — it is the only real backup, and it can be imported on another device.')}</p>
          <a className="outline-btn" href={doc(ru ? 'privacy.ru' : 'privacy')} target="_blank" rel="noopener noreferrer">{t('Privacy')}</a>
        </section>
        <section>
          <Sparkles size={20} />
          <h2>{t('Where the pictures are')}</h2>
          <p>{t('Covers come from Open Library, Google Books, AniList, TVmaze, Wikipedia, CheapShark, iTunes, Wikimedia, Apple, TMDB, Unsplash and Cover Art Archive when a network is available. A title, author or ISBN you type is sent to the matching public catalog to find the edition — nothing else leaves this browser. Offline, Memento uses the cover you saved or a locally generated spine. Titles, notes and tags are always yours.')}</p>
        </section>
        <section>
          <Keyboard size={20} />
          <h2>{t('How it feels faster')}</h2>
          <p>{t('⌘K or / jumps to search. ? shows all shortcuts. Esc steps back. Arrow keys walk a grid.')}</p>
          <button className="outline-btn" onClick={onShortcuts}>{t('Keyboard shortcuts')}</button>
        </section>
        <section>
          <BookOpen size={20} />
          <h2>{t('Learn the archive')}</h2>
          <p>{t('Step-by-step guides for adding, importing, backing up and sharing your collection.')}</p>
          <div className="about-links">
            {ordered.map((guide) => (
              <a key={guide.href} className="outline-btn" href={guide.href} target="_blank" rel="noopener noreferrer">{guide.label}</a>
            ))}
            <a className="outline-btn" href={doc('index')} target="_blank" rel="noopener noreferrer">{t('All documentation')}</a>
          </div>
        </section>
        <section>
          <TriangleAlert size={20} />
          <h2>{t('Good to know')}</h2>
          <p>{t('No cloud sync, covers need a network, and the barcode scanner depends on your browser. Workarounds are listed on one page.')}</p>
          <div className="about-links">
            <a className="outline-btn" href={doc('known-issues')} target="_blank" rel="noopener noreferrer">{t('Known issues')}</a>
            <a className="outline-btn" href={doc(ru ? 'faq.ru' : 'faq')} target="_blank" rel="noopener noreferrer">{t('Questions people ask')}</a>
          </div>
        </section>
      </div>

      <p className="about-foot">
        Memento {version}{built ? ` · ${t('built')} ${built}` : ''} · {t('built with React, TypeScript and three.js — no tracking, no telemetry.')}{' '}
        <a href={`${import.meta.env.BASE_URL}licenses.txt`} target="_blank" rel="noopener noreferrer">{t('Third-party licenses')}</a>
      </p>
      <p className="about-foot">
        <a href={doc('changelog')} target="_blank" rel="noopener noreferrer">{t('Changelog')}</a> · {t(' versions are documented in the repository.')}
      </p>
    </div>
  )
}
