/**
 * Settings: the look, the language, the archive on this device, and the doors in and out.
 *
 * It is one long page on purpose — every switch lives where the words about it are,
 * and the sections follow the order a person asks about them: how it looks, how it
 * reads, where the data is, how to move it, and how to start over.
 */
import type { ChangeEvent } from 'react'
import './SettingsPage.css'
import { Check, Download, Languages, Printer, RotateCcw, Share2, Type, Upload } from 'lucide-react'
import type { Item, Shelf } from '../types'
import type { RoomConfig } from '../room/config'
import type { A11y } from '../lib/a11y'
import type { Goal } from '../lib/goal'
import type { Profile } from '../lib/profiles'
import type { RoomPreset } from '../lib/roomPresets'
import type { TrashEntry } from '../lib/trash'
import type { ImportSource } from '../lib/importers'
import type { Snapshot } from '../lib/autoBackup'
import { SNAPSHOT_KEY } from '../lib/autoBackup'
import { refreshStorageEstimate } from '../lib/storageEstimate'
import { formatShort } from '../lib/dates'
import { expiresAt } from '../lib/trash'
import { dictionaryReady, ensureDictionary, tp, type Lang } from '../lib/i18n'
import { GoalCard } from './GoalCard'
import { ImportPanel } from './ImportPanel'
import { A11yPanel } from './A11yPanel'
import { ProfilesPanel } from './ProfilesPanel'
import { RoomLooks } from './RoomLooks'
import { EncryptedBackup } from './EncryptedBackup'
import { CalibreImport } from './CalibreImport'

type Props = {
  t: (text: string) => string
  theme: 'light' | 'dark'
  setTheme: (next: 'light' | 'dark') => void
  lang: Lang
  setLang: (next: Lang) => void
  scale: number
  setScale: (next: number) => void
  items: Item[]
  shelves: Shelf[]
  roomConfig: RoomConfig
  focusSessions: number
  backup: boolean
  exportArchive: () => void
  exportCsv: () => void
  exportReadings: () => void
  exportGoodreads: () => void
  exportLetterboxd: () => void
  shareList: () => void
  importArchive: (event: ChangeEvent<HTMLInputElement>) => void
  restoreSample: () => void
  snapshotAt: string
  snapshots: { key: string; snapshot: Snapshot }[]
  applySnapshot: (at: string) => void
  restoreSnapshot: () => void
  replayOnboarding: () => void
  replayTour: () => void
  isbnBatch: string
  setIsbnBatch: (value: string) => void
  addIsbnStubs: () => void
  trash: TrashEntry[]
  restoreRemoved: (id: string) => void
  emptyTrash: () => void
  goal: Goal
  changeGoal: (next: Goal) => void
  handleImport: (incoming: Item[], source: ImportSource) => string
  a11y: A11y
  setA11y: (next: A11y) => void
  profiles: Profile[]
  saveProfile: (name: string) => void
  loadProfile: (id: string) => void
  removeProfile: (id: string) => void
  roomLooks: RoomPreset[]
  saveRoomLook: (name: string) => void
  applyRoomLook: (id: string) => void
  removeRoomLook: (id: string) => void
  applyArchive: (raw: unknown, merge: boolean) => void
  installPrompt: { prompt: () => Promise<void> } | null
  setInstallPrompt: (value: null) => void
  setShowDiagnostics: (value: boolean) => void
  askClearLocal: () => void
}

export function SettingsPage({
  t, theme, setTheme, lang, setLang, scale, setScale, items, shelves, roomConfig, focusSessions, backup,
  exportArchive, exportCsv, exportReadings, exportGoodreads, exportLetterboxd, shareList, importArchive, restoreSample,
  snapshotAt, snapshots, applySnapshot, restoreSnapshot, replayOnboarding, replayTour,
  isbnBatch, setIsbnBatch, addIsbnStubs, trash, restoreRemoved, emptyTrash, goal, changeGoal,
  handleImport, a11y, setA11y, profiles, saveProfile, loadProfile, removeProfile,
  roomLooks, saveRoomLook, applyRoomLook, removeRoomLook, applyArchive,
  installPrompt, setInstallPrompt, setShowDiagnostics, askClearLocal,
}: Props) {
  return (
    <div className="settings-card">
      <h2>{t('Appearance')}</h2><p>{t('Your archive is set to the')} {theme==='dark'?t('candlelit'):t('daylight')} {t('walnut theme. With nothing chosen it follows your system.')}</p>
      <div className="theme-row"><button className={`theme-choice ${theme==='light'?'on':''}`} aria-pressed={theme==='light'} onClick={()=>setTheme('light')}><span className="theme-swatch"/><div><b>{t('Walnut daylight')}</b><small>{t('Parchment, walnut & brass')}</small></div>{theme==='light'&&<Check size={16}/>}</button><button className={`theme-choice ${theme==='dark'?'on':''}`} aria-pressed={theme==='dark'} onClick={()=>setTheme('dark')}><span className="theme-swatch swatch-dark"/><div><b>{t('Walnut after dark')}</b><small>{t('Espresso, candlelight & brass')}</small></div>{theme==='dark'&&<Check size={16}/>}</button></div>
      <h2>{t('How it reads')}</h2><div className="archive-actions"><label className="outline-btn archive-import"><Languages size={14}/> {t('Interface language')}<select value={lang} aria-label={t('Interface language')} onChange={e=>{const next=e.target.value as Lang;if(next==='en'||dictionaryReady())setLang(next);else void ensureDictionary(next).then(()=>setLang(next))}}><option value="en">{t('English')}</option><option value="ru">Русский</option></select></label><label className="outline-btn archive-import"><Type size={14}/> {t('Text size')}<select value={scale} aria-label={t('Text size')} onChange={e=>setScale(Number(e.target.value))}>{[90,100,110,120].map(n=><option key={n} value={n}>{n}%</option>)}</select></label></div><p className="archive-note">{t('Interface words only — titles, notes and your tags stay exactly as you wrote them.')} {t('Search')} · {t('Library')} · {t('Settings')}</p>
      <h2>{t('Local archive')}</h2><p>{t('Your collection is saved in this browser using local storage — one device, no account, no cloud. Take a copy with you, or bring one back.')}</p><div className="archive-actions"><button className="add-btn" onClick={exportArchive}><Download size={14}/> {t('Export archive')}</button><button className="outline-btn" onClick={exportCsv}><Download size={14}/> {t('Export CSV')}</button><button className="outline-btn" onClick={exportReadings}><Download size={14}/> {t('Reading history')}</button><button className="outline-btn" onClick={exportGoodreads}><Download size={14}/> {t('Goodreads CSV')}</button><button className="outline-btn" onClick={exportLetterboxd}><Download size={14}/> {t('Letterboxd CSV')}</button><button className="outline-btn" onClick={()=>void shareList()}><Share2 size={14}/> {t('Share list')}</button><button className="outline-btn" onClick={()=>window.print()}><Printer size={14}/> {t('Print')}</button><label className="outline-btn archive-import"><Upload size={14}/> {t('Import archive…')}<input type="file" accept="application/json,.json" aria-label={t('Import archive…')} onChange={importArchive}/></label><button className="outline-btn" onClick={restoreSample}><RotateCcw size={14}/> {t('Restore sample')}</button></div><p className="archive-counts">{items.length} {tp('objects',items.length)} · {shelves.length} {tp('shelves',shelves.length)} · {t('saved on this device')}</p><p className="archive-note">{t('No account, no cloud — this browser is the only copy. Export a file now and then.')}{backup?<span className="archive-warn"> {t('No recent backup.')}</span>:null}</p>
      <h2>{t('Between devices')}</h2><p>{t('There is no account or cloud sync here. Export a JSON file and import it on the other device — it takes a few seconds.')}</p><p className="archive-note">{t('One file carries the whole archive: export it above, then import it on the other device.')}</p>
      <h2>{t('Emergency snapshot')}</h2><p>{snapshotAt?`${t('The latest copy was saved on')} ${formatShort(snapshotAt.slice(0,10))}.`:t('No emergency copy yet — it will be saved automatically on the next change.')} {t('Up to three dated copies live beside the archive in this browser and can undo a reset.')}</p>{snapshots.length>1?<div className="trash-list">{snapshots.map(entry=><div key={entry.key}><span><b>{formatShort(entry.snapshot.at.slice(0,10))}</b><small>{entry.key===SNAPSHOT_KEY?t('latest'):t('older copy')}</small></span><button className="text-link" onClick={()=>applySnapshot(entry.snapshot.at)}>{t('Restore')}</button></div>)}</div>:null}<button className="outline-btn" onClick={restoreSnapshot}><RotateCcw size={14}/> {t('Restore latest snapshot')}</button><div className="archive-actions"><button className="outline-btn" onClick={replayOnboarding}>{t('Replay guide')}</button><button className="outline-btn" onClick={replayTour}>{t('Show room tour again')}</button></div>
      <h2>{t('Paste ISBNs')}</h2><p>{t('Paste a list of ISBNs to add them as empty placeholders — the details fill in later from the title or the barcode.')}</p>
      <div className="isbn-batch"><textarea aria-label={t('Paste ISBNs')} placeholder="9780143127796, 9780201633610…" value={isbnBatch} onChange={e=>setIsbnBatch(e.target.value)}/><button className="outline-btn" onClick={addIsbnStubs}>{t('Add as placeholders')}</button></div>
      <h2>{t('Recently removed')}</h2>{trash.length===0?<p className="archive-note">{t('Nothing in the trash yet.')}</p>:<div className="trash-list">{trash.map(entry=><div key={entry.id}><span><b>{entry.label}</b><small>{formatShort(entry.at.slice(0,10))} · {t('until')} {formatShort(expiresAt(entry.at).slice(0,10))}</small></span><button className="text-link" onClick={()=>restoreRemoved(entry.id)}>{t('Restore')}</button></div>)}<button className="text-link" onClick={emptyTrash}>{t('Empty trash')}</button></div>}<h2>{t('Reading goal')}</h2>
      <div id="reading-goal">
      <GoalCard items={items} goal={goal} onSave={changeGoal} focusedMinutes={focusSessions}/></div>
      <h2>{t('Bring a shelf over')}</h2>
      <ImportPanel onImport={handleImport}/>
      <h2>{t('Accessibility')}</h2>
      <A11yPanel value={a11y} onChange={setA11y}/>
      <h2>{t('Libraries in this browser')}</h2>
      <ProfilesPanel profiles={profiles} onSave={saveProfile} onLoad={loadProfile} onRemove={removeProfile}/>
      <h2>{t('Room looks')}</h2>
      <RoomLooks presets={roomLooks} onSave={saveRoomLook} onApply={applyRoomLook} onRemove={removeRoomLook}/>
      <h2>{t('Encrypted backup')}</h2><p>{t('A backup locked with a passphrase, and a preview of what changes before it lands.')}</p>
      <EncryptedBackup archive={{app:'memento',version:1,items,shelves,room:roomConfig}} onRestore={raw=>applyArchive(raw,false)}/>
      <h2>{t('Calibre')}</h2><p>{t('Bring a Calibre library over as CSV — titles, authors, tags and ISBNs.')}</p>
      <CalibreImport onImport={incoming=>handleImport(incoming,'calibre')}/>
      <h2>{t('Installation')}</h2><p>{t('Memento can live on your home screen like an app. Nothing is uploaded — it is the same local archive.')}</p><div className="archive-actions">{installPrompt?<button className="outline-btn" onClick={()=>{void installPrompt.prompt();setInstallPrompt(null)}}><Download size={14}/> {t('Install app')}</button>:<span className="archive-note">{t('Use your browser menu → Add to Home Screen on iPhone, or Install app on Android.')}</span>}<button className="outline-btn" onClick={()=>{refreshStorageEstimate();setShowDiagnostics(true)}}>{t('Diagnostics')}</button></div>
      <h2>{t('Starting over')}</h2><p>{t('Clears this browser only: archive, shelves, room, settings, language, saved views, trash and the emergency copies. Nothing leaves your machine.')}</p><button className="outline-btn" onClick={askClearLocal}>{t('Clear local data')}</button></div>
  )
}
