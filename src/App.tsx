import { Suspense, lazy, memo, useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { Item, Kind, Shelf } from './types'
import { coverFallback, initialItems } from './data/collection'
import { starterShelves } from './data/shelves'
import { BookShelf, Cover, FirstRun, Stars, shelfDecorFor } from './components/shelf'
import { NotesPanel } from './components/NotesPanel'
import { TagEditor } from './components/TagEditor'
import { SeriesLinks } from './components/SeriesLinks'
import { SheetModal } from './components/SheetModal'
import { Readings } from './components/Readings'
import { Progress } from './components/Progress'
import { DetailFacts } from './components/DetailFacts'
import { RoomBoundary } from './components/RoomBoundary'
import { RoomLoading } from './components/RoomLoading'
import { AmbiencePlayer } from './components/AmbiencePlayer'
import { RoomPlayer } from './components/RoomPlayer'
import { RoomList } from './components/RoomList'
import { RoomTour } from './components/RoomTour'
import { FocusPill } from './components/FocusPill'
import { AppBoundary } from './components/AppBoundary'
import { BrandMark } from './components/BrandMark'
import { SearchField } from './components/ui/Field'
import { CommandPalette } from './components/CommandPalette'
import { Recommendations } from './components/Recommendations'
import { RouletteButton } from './components/RouletteButton'
import { YearReview } from './components/YearReview'
import { WishlistPanel } from './components/WishlistPanel'
import { Challenges } from './components/Challenges'
import { Confirm, type ConfirmSpec } from './components/Confirm'
import { SearchPage } from './components/SearchPage'
import { Shortcuts } from './components/Shortcuts'
import { GoalCard } from './components/GoalCard'
import { MobileNav } from './components/MobileNav'
import { AboutPage } from './components/AboutPage'
import { Onboarding } from './components/Onboarding'
import { UpdateBanner } from './components/UpdateBanner'
import { useMedia } from './lib/useMedia'
import { applyUpdate, onUpdate } from './lib/updates'
import { latencyStats, rateLimitEvents, SLOW_REQUEST_MS } from './lib/http'
import { lowPowerDevice } from './lib/device'
import { BUILD } from './config'
import { useUndoable } from './lib/useUndo'
import { useLibraryFilters } from './hooks/useLibraryFilters'
import { SECTIONS, SUBKINDS, sectionOfKind } from './lib/kinds'
import { useArchivePersistence } from './hooks/useArchivePersistence'
import { useHotkeys } from './hooks/useHotkeys'
import { useCardWindow } from './hooks/useCardWindow'
import { formatBytes, refreshStorageEstimate, storageEstimate } from './lib/storageEstimate'
import { composePhoto, photoFileName, savePhoto } from './lib/photo'
import { hasWebGL, isSoftwareRenderer } from './lib/webgl'
import { playCue } from './lib/feedback'
import { readAmbience, type Ambience } from './lib/ambience'
import { mergeLibrary, type ImportSource } from './lib/importers'
import { countNotes } from './lib/notes'
import {
  STATUS_GROUPS, formatDayHeading, formatMonth, lastFinished, normalizeItems, pageFromProgress, pagesProgress, setDateLocale, sortByAdded, today,
} from './lib/dates'
import { seriesStats } from './lib/series'
import { tagCounts, topTags } from './lib/tags'
import { useFocusTrap } from './lib/useFocusTrap'
import { useIncremental } from './lib/useIncremental'
import { usePresence } from './lib/usePresence'
import { hashFor, parseHash, titleFor } from './lib/route'
import { readJson, readRaw, removeRaw, writeRaw } from './lib/storage'
import { DATA_KEYS, KEYS } from './lib/keys'
import { downloadText } from './lib/download'
import { readFileText } from './lib/files'
import { itemsToCsv, readingsToCsv } from './lib/exportCsv'
import { readGoal, saveGoal, type Goal } from './lib/goal'
import { normalizeIsbn } from './lib/details'
import { statusLog, withStatus } from './lib/statusLog'
import { readLang, saveLang, setActiveLang, t as tx, tp, tr, count, type Lang } from './lib/i18n'
import { creatorOf, genreOf, subtitleOf, yearOf } from './lib/display'
import { compareText } from './lib/text'
import { SORTS } from './lib/sorting'
import { backupDue, markExported, snoozeBackup } from './lib/backup'
import { readTrash, saveTrash, pushTrash, findTrash, dropTrash, clearTrash, pruneTrash, type TrashEntry } from './lib/trash'
import { readViews, saveViews, makeView } from './lib/views'
import { readSnapshot, readSnapshots, writeSnapshot, clearSnapshots, snapshotDue } from './lib/autoBackup'
import { parseIsbnList } from './lib/validate'
import { itemsToGoodreadsCsv, itemsToLetterboxdCsv } from './lib/exportCsv'
import { checkArchive, readSchemaVersion, writeSchemaVersion, migrate, normalizeShelves } from './lib/schema'
import { clearAllCaches } from './lib/jsonCache'
import { readShareQuery, sharedDraft } from './lib/share'
import { toggleWish, readWishlist, saveWishlist, clearWishlist, type Wish } from './lib/wishlist'
import { readProfiles, saveProfiles, makeProfile, upsertProfile, clearProfiles, type Profile } from './lib/profiles'
import { readFocusLog, addFocusSession, focusMinutes, saveFocusLog, clearFocusLog, type FocusEntry } from './lib/focusLog'
import { readChallenges, saveChallenges, clearChallenges, type Challenge } from './lib/challenges'
import { readRoomPresets, saveRoomPresets, makeRoomPreset, upsertPreset, clearRoomPresets, type RoomPreset } from './lib/roomPresets'
import { readA11y, saveA11y, applyA11y, type A11y } from './lib/a11y'
import { readHandedFile } from './lib/fileHandling'
import { viewerActionLabel, viewerModeFor } from './lib/media'
import { cleanupOrphanMedia, clearMediaBlobs } from './lib/mediaStore'
import { spin, rouletteOptions } from './lib/roulette'
import { readHistory, pushHistory, saveHistory } from './lib/searchHistory'
import type { Command as PaletteCommand } from './lib/commands'
import {
  DEFAULT_ROOM, LIGHTS,
  bayAssignments, plansFor,
  normalizeRoom, type Cabinet, type RoomConfig, type SmallItem,
} from './room/config'

/* three.js is a megabyte of the bundle and only one screen needs it, so the room arrives on its own */
const Room3D = lazy(() => import('./Room3D'))
const Timeline = lazy(() => import('./components/Timeline').then(m => ({ default: m.Timeline })))
const NotesBoard = lazy(() => import('./components/NotesBoard').then(m => ({ default: m.NotesBoard })))
const SeriesBoard = lazy(() => import('./components/SeriesBoard').then(m => ({ default: m.SeriesBoard })))
const RoomPanel = lazy(() => import('./components/RoomPanel').then(m => ({ default: m.RoomPanel })))
const SettingsPage = lazy(() => import('./components/SettingsPage').then(m => ({ default: m.SettingsPage })))
const ItemSheet = lazy(() => import('./components/ItemSheet').then(m => ({ default: m.ItemSheet })))
const MediaViewer = lazy(() => import('./components/MediaViewer').then(m => ({ default: m.MediaViewer })))
import {
  ArrowDownUp, ArrowRight, BookOpen, Check, ChevronRight, CircleHelp,
  Home, Library, MoreHorizontal, Plus, Settings,
  SlidersHorizontal, Sparkles, Star, TrendingUp, X, Pencil, Trash2, LayoutGrid, PanelLeftClose, Compass,
  PanelLeftOpen, Layers3, BookMarked, Armchair, Sun, Moon, RotateCcw, Camera, EyeOff, Eye, Timer,
  CalendarDays, Quote, AlertTriangle, Keyboard, Square, CheckSquare, ListFilter, Command, List, Play, Disc3
} from 'lucide-react'



const nav = [
 {label:'The Room',icon:Armchair},{label:'Home',icon:Home},{label:'Library',icon:BookOpen},{label:'My Shelves',icon:Library},
 {label:'Smart lists',icon:Layers3},{label:'Timeline',icon:CalendarDays},{label:'Notes',icon:Quote},{label:'Statistics',icon:TrendingUp}
]

type ToastTone = 'info' | 'error'
type Toast = { id: number; text: string; tone: ToastTone; action?: { label: string; run: () => void } }


const LIBRARY_HEADINGS: Record<string, {title:string;sub:string}> = {
 Book:{title:'Between the covers.',sub:'What you have read and what is waiting.'},
 Manga:{title:'Between the covers.',sub:'What you have read and what is waiting.'},
 Comic:{title:'Between the covers.',sub:'What you have read and what is waiting.'},
 Books:{title:'Between the covers.',sub:'What you have read and what is waiting.'},
 Movie:{title:'A frame at a time.',sub:'Films and series you have finished or mean to.'},
 'TV Series':{title:'A frame at a time.',sub:'Films and series you have finished or mean to.'},
 Anime:{title:'A frame at a time.',sub:'Films and series you have finished or mean to.'},
 Films:{title:'A frame at a time.',sub:'Films and series you have finished or mean to.'},
 Game:{title:'Worlds worth wandering.',sub:'What you play and what waits on the pile.'},
 Games:{title:'Worlds worth wandering.',sub:'What you play and what waits on the pile.'},
 'Music Album':{title:'The soundtrack of you.',sub:'What you listen to, and what comes next.'},
 Music:{title:'The soundtrack of you.',sub:'What you listen to, and what comes next.'},
 All:{title:'Everything you keep.',sub:'Books, films, games and records — one shelf, one search.'},
}

function introFor(page:string,kind:string){
 if(page==='Library'){const h=LIBRARY_HEADINGS[kind]??LIBRARY_HEADINGS.All;return {eyebrow:`THE ARCHIVE / ${page.toUpperCase()}`,title:h.title,sub:h.sub}}
 if(page==='Statistics')return {eyebrow:`THE ARCHIVE / ${page.toUpperCase()}`,title:'A life, in numbers.',sub:'A quiet look back at everything you have explored.'}
 if(page==='Smart lists')return {eyebrow:`THE ARCHIVE / ${page.toUpperCase()}`,title:'Stories in good company.',sub:'Shortcuts that keep themselves up to date — different from the shelves you arrange yourself.'}
 if(page==='Settings')return {eyebrow:`THE ARCHIVE / ${page.toUpperCase()}`,title:'Make it yours.',sub:'Theme, language, backup and the sample archive.'}
 return {eyebrow:`THE ARCHIVE / ${page.toUpperCase()}`,title:'Everything you keep.',sub:'Browse, revisit and keep track of the things you love.'}
}

/* arrow keys walk the grid the way the eye does: across a row, then down to the next one */
function gridArrow(event:ReactKeyboardEvent<HTMLDivElement>){
 const keys=['ArrowRight','ArrowLeft','ArrowUp','ArrowDown']
 if(!keys.includes(event.key))return
 const cards=Array.from(event.currentTarget.querySelectorAll<HTMLElement>('.media-card'))
 /* focus lands on the button inside the card, not the card itself */
 const current=cards.findIndex(card=>card===document.activeElement||card.contains(document.activeElement))
 if(current<0)return
 event.preventDefault()
 const rowOf=(el:HTMLElement)=>Math.round(el.getBoundingClientRect().top)
 /* the card itself is a plain div: the button inside it is what can take focus */
 const focusCard=(card:HTMLElement)=>(card.querySelector<HTMLElement>('.media-card-open')??card).focus()
 if(event.key==='ArrowRight'||event.key==='ArrowLeft'){
   const next=current+(event.key==='ArrowRight'?1:-1)
   if(next>=0&&next<cards.length)focusCard(cards[next])
   return
 }
 const tops=Array.from(new Set(cards.map(rowOf))).sort((a,b)=>a-b)
 const myRow=tops.indexOf(rowOf(cards[current]))
 const targetRow=tops[myRow+(event.key==='ArrowDown'?1:-1)]
 if(targetRow===undefined)return
 const inRow=cards.filter(c=>rowOf(c)===targetRow)
 const offset=current-cards.findIndex(c=>rowOf(c)===rowOf(cards[current]))
 const next=inRow[Math.min(offset,inRow.length-1)]
 if(next)focusCard(next)
}

/* the old section names still resolve, so a saved link or a habit does not break */
const KIND_ALIASES: Record<string,string> = {
 'Books & Manga':'Books','Movies & TV':'Films','Games':'Games','Music':'Music',
}


const MediaCard = memo(function MediaCard({ item, onOpen, onPick, onQuick, selecting, picked }: { item: Item; onOpen: (i: Item) => void; onPick?: (id: string) => void; onQuick?: (i: Item, by: number) => void; selecting?: boolean; picked?: boolean }) {
 const click = selecting && onPick ? () => onPick(item.id) : () => onOpen(item)
 const quickable = !!onQuick && (item.progress !== undefined || !!pagesProgress(item.pages)) && !['Completed','Dropped'].includes(item.status)
 return <div className={`media-card ${selecting?'selecting':''} ${picked?'picked':''}`} onClick={click}>
  <button className="media-card-open" aria-label={item.title} aria-pressed={selecting?!!picked:undefined} onClick={e=>{e.stopPropagation();click()}}>{selecting&&<span className="pick-mark">{picked?<Check size={14}/>:null}</span>}</button>
  <div className="card-art"><Cover item={item}/><span className="kind-tag">{tx(item.kind)}</span><span className="card-rating">{item.rating>0?<><Star size={12} fill="currentColor"/>{item.rating.toFixed(1)}</>:'—'}</span></div>
  <div className="card-meta"><strong>{item.title}</strong><span>{creatorOf(item)} · {yearOf(item)}</span></div>
  {quickable&&<span className="card-quick">
   <button className="card-quick-btn" aria-label={`${tx('Add ten pages to')} ${item.title} +10`} onClick={e=>{e.stopPropagation();onQuick!(item,10)}}><span aria-hidden="true">+10</span></button>
   <button className="card-quick-btn" aria-label={`${tx('Finish')} ${item.title} ✓`} onClick={e=>{e.stopPropagation();onQuick!(item,100-(item.progress??0))}}><span aria-hidden="true">✓</span></button>
  </span>}
 </div>
})

function AppInner() {
 const [items,setItems]=useState<Item[]>(()=>{const raw=readJson<Item[]|null>(KEYS.items,null);return normalizeItems(Array.isArray(raw)?raw:initialItems)})
 const [shelves,setShelves]=useState<Shelf[]>(()=>{const raw=readJson<unknown>(KEYS.shelves,null);return Array.isArray(raw)?normalizeShelves(raw):starterShelves})
 /* the open card reads from the library itself, so a note or a tag shows up the moment it is saved */
 const [selectedId,setSelectedId]=useState<string|null>(null)
 const selected=useMemo(()=>items.find(i=>i.id===selectedId)??null,[items,selectedId])
 const [viewerId,setViewerId]=useState<string|null>(null)
 const viewerItem=useMemo(()=>items.find(i=>i.id===viewerId)??null,[items,viewerId])
 const [roomPlayerId,setRoomPlayerId]=useState<string|null>(null)
 const roomPlayerItem=useMemo(()=>items.find(i=>i.id===roomPlayerId)??null,[items,roomPlayerId])
 const setSelected=(next:Item|null)=>setSelectedId(next?next.id:null)
 /* the hash is the address: the screen, the search and the kind all live in it */
 const [route,setRoute]=useState(()=>parseHash(typeof window!=='undefined'?window.location.hash:''))
 const page=route.page
 const navigate=useCallback((label:string,opts:{q?:string;kind?:string;replace?:boolean}={})=>{
   if(typeof window==='undefined')return
   const hash=hashFor(label,opts)
   if(window.location.hash===hash){setRoute(parseHash(hash));return}
   if(opts.replace)window.history.replaceState(null,'',hash)
   else window.location.hash=hash
   setRoute(parseHash(hash))
 },[])
 const openRoomPlayer=useCallback((item:Item)=>{setViewerId(null);setSelectedId(null);setRoomPlayerId(item.id);navigate('The Room')},[navigate])
 useEffect(()=>{
   if(page!=='The Room'&&roomPlayerId)setRoomPlayerId(null)
 },[page,roomPlayerId])
 useEffect(()=>{
   const onHash=()=>setRoute(parseHash(window.location.hash))
   window.addEventListener('hashchange',onHash)
   return()=>window.removeEventListener('hashchange',onHash)
 },[])
 const { value: roomConfig, set: setRoomConfig, undo: undoRoom, canUndo: canUndoRoom } = useUndoable<RoomConfig>(()=>normalizeRoom(readJson(KEYS.room,{})))
 const { saveOk, setSaveOk, skipWrite } = useArchivePersistence({ items, shelves, roomConfig })
 const { kindFilter, setKindFilter, statusFilter, setStatusFilter, tagFilter, setTagFilter, yearFilter, setYearFilter, genreFilter, setGenreFilter, shelfFilter, setShelfFilter, starsOnly, setStarsOnly, sort, setSort, filtersOpen, setFiltersOpen, showAll, setShowAll, activeFilters, viewState, scope, filtered, statusCounts } = useLibraryFilters({ items, shelves, route, page, navigate })
 const [customizing,setCustomizing]=useState(false)
 const [photo,setPhoto]=useState(false)
 const [sitting,setSitting]=useState(false)
 const [ambience,setAmbience]=useState<Ambience>(readAmbience)
 const [clock,setClock]=useState(()=>new Date())
 const moveStack=useRef<{items:Item[];shelves:Shelf[];room:RoomConfig}[]>([])
 const [zen,setZen]=useState(false)
 const [roomList,setRoomList]=useState(false)
 const [windowPeek,setWindowPeek]=useState(false)
 const [busyPhoto,setBusyPhoto]=useState(false)
 const [tour,setTour]=useState(false)
 const [updateReady,setUpdateReady]=useState(false)
 const [onboarding,setOnboarding]=useState(()=>readRaw(KEYS.onboarding)!=='done')
 /* a fresh profile opens on the sample archive: say so, and offer to start empty */
 const [sample,setSample]=useState(()=>readJson<Item[]|null>(KEYS.items,null)===null)
 const finishOnboarding=()=>{writeRaw(KEYS.onboarding,'done');setOnboarding(false)}
 /* first-run markers must be reversible without wiping the archive */
 const replayOnboarding=()=>{removeRaw(KEYS.onboarding);setOnboarding(true);notify(t('The guide will start again'))}
 const replayTour=()=>{removeRaw(KEYS.tour);setTour(true);notify(t('Room tour will start again'))}
 /* a focus session is a quiet rhythm, not a stopwatch you have to watch */
 const [focusPhase,setFocusPhase]=useState<'off'|'work'|'rest'>('off')
 const [focusUntil,setFocusUntil]=useState<number|null>(null)
 const [editCase,setEditCase]=useState<0|1>(0)
 const [collapsed,setCollapsed]=useState(()=>readRaw(KEYS.collapsed)==='1')
 const [query,setQuery]=useState(route.q)
 const [selecting,setSelecting]=useState(false)
 const [picked,setPicked]=useState<Set<string>>(new Set())
 const [confirm,setConfirm]=useState<ConfirmSpec|null>(null)
 const [shortcuts,setShortcuts]=useState(false)
 const [goal,setGoal]=useState<Goal>(()=>readGoal())
 const [backup,setBackup]=useState(()=>backupDue(0))
 const [noticeHidden,setNoticeHidden]=useState(false)
 const [tagDraft,setTagDraft]=useState('')
 const [trash,setTrash]=useState<TrashEntry[]>(()=>pruneTrash(readTrash()))
 /* local media blobs whose object or trash entry is gone are cleaned up on the next open */
 useEffect(()=>{
   const valid=new Set([...items,...trash.flatMap(entry=>entry.items)].flatMap(item=>(item.media??[]).map(media=>media.id)))
   void cleanupOrphanMedia(valid)
   // eslint-disable-next-line react-hooks/exhaustive-deps
 },[])
 const [views,setViews]=useState(()=>readViews())
 const [viewName,setViewName]=useState('')
 const [snapshotAt,setSnapshotAt]=useState(()=>readSnapshot()?.at??'')
 const [snapshots,setSnapshots]=useState(()=>readSnapshots())
 const [isbnBatch,setIsbnBatch]=useState('')
 const scanSupported=useMemo(()=>typeof window!=='undefined'&&'BarcodeDetector' in window,[])
 const mobile=useMedia('(max-width: 760px)')
 const [lang,setLang]=useState<Lang>(readLang)
 const [online,setOnline]=useState(()=>typeof navigator==='undefined'||navigator.onLine!==false)
 const [installPrompt,setInstallPrompt]=useState<{prompt:()=>Promise<void>}|null>(null)
 const [showDiagnostics,setShowDiagnostics]=useState(false)
 const [palette,setPalette]=useState(false)
 const [wishlist,setWishlist]=useState<Wish[]>(()=>readWishlist())
 const [profiles,setProfiles]=useState<Profile[]>(()=>readProfiles())
 const [focusLog,setFocusLog]=useState<FocusEntry[]>(()=>readFocusLog())
 const [challenges,setChallenges]=useState<Challenge[]>(()=>readChallenges())
 const [roomLooks,setRoomLooks]=useState<RoomPreset[]>(()=>readRoomPresets())
 const [a11y,setA11y]=useState<A11y>(()=>readA11y())
 const applyArchiveRef=useRef<(raw:unknown,merge:boolean)=>void>(()=>{})
 const [history,setHistory]=useState<string[]>(()=>readHistory())
 const [scale,setScale]=useState(()=>{const raw=readRaw(KEYS.fontScale);const n=Number(raw);return n>=90&&n<=120?n:100})
 const t=(text:string)=>tr(lang,text)
 setActiveLang(lang)
 const [view,setView]=useState<'shelf'|'gallery'>('shelf')
 const [modal,setModal]=useState<'add'|'edit'|'shelf'|'fill'|null>(null)
 const [pickQuery,setPickQuery]=useState('')
 const [sheetInitial,setSheetInitial]=useState<Partial<Item>>({})
 const [activeShelf,setActiveShelf]=useState('bookshelf')
 const [focusShelf,setFocusShelf]=useState<string|null>(null)
 const [peek,setPeek]=useState<string|null>(null)
 const [found,setFound]=useState<string|null>(null)
 const [toasts,setToasts]=useState<Toast[]>([])
 const toastId=useRef(0)
 const [newShelfName,setNewShelfName]=useState('')
 const [shelfDesc,setShelfDesc]=useState('')
 const [shelfEdit,setShelfEdit]=useState<string|null>(null)
 const [openCollection,setOpenCollection]=useState<string|null>(null)
 const searchRef=useRef<HTMLInputElement>(null)
 const detailRef=useRef<HTMLDivElement>(null)
 const formRef=useRef<HTMLDivElement>(null)
 const [theme,setTheme]=useState<'light'|'dark'>(()=>{
   const saved=readRaw(KEYS.theme)
   if(saved==='dark'||saved==='light')return saved
   try{return window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}catch{return 'light'}
 })
 const bumpProgress=(item:Item,by:number)=>{
   const counted=pagesProgress(item.pages)
   const next=Math.max(0,Math.min(100,(item.progress??0)+by))
   const patch:Partial<Item>={progress:next,status:next>=100?'Completed':item.status==='Want to read'?'Reading':item.status}
   if(counted&&item.pages)patch.pages=item.pages.replace(/\d+/,String(pageFromProgress(next,counted.total)))
   setItems(prev=>prev.map(i=>i.id===item.id?withStatus({...i,...patch},patch.status!,new Date().toISOString()):i))
   notify(next>=100?`${t('Finished')} ${item.title}`:`${by} ${tp('pages',by)} ${t('added to')} ${item.title}`)
 }
 const shareList=async()=>{
   const text=items.slice(0,40).map(i=>`${i.title} — ${i.creator}`).join('\n')
   try{
     if(navigator.share)await navigator.share({title:t('My Memento archive'),text})
     else if(navigator.clipboard){await navigator.clipboard.writeText(text);notify(t('List copied to clipboard'))}
     else notify(t('Sharing is not available in this browser'))
   }catch{notify(t('Sharing cancelled'))}
 }
 const notify=useCallback((text:string,action?:{label:string;run:()=>void},tone:ToastTone='info')=>{
   const id=++toastId.current
   /* three slots: a new message never pushes an older Undo out of reach */
   setToasts(prev=>[...prev.slice(-2),{id,text,action,tone}])
   window.setTimeout(()=>setToasts(prev=>prev.filter(entry=>entry.id!==id)),action?12000:tone==='error'?8000:2300)
 },[])
 const dropToast=(id:number)=>setToasts(prev=>prev.filter(entry=>entry.id!==id))
 const runToast=(entry:Toast)=>{dropToast(entry.id);entry.action?.run()}
/* a write the browser refused is reported at once, not only in the banner:
   the list keeps the change in memory, so a cheerful "Saved" would be a lie */
const kept=(ok:boolean)=>{if(!ok){setSaveOk(false);notify(t('Not saved — this browser is out of room'),undefined,'error')}return ok}
 const cuesOn=ambience!=='off'&&!roomConfig.calm
 const roomHour=roomConfig.hour??(clock.getHours()+clock.getMinutes()/60)
 const focusActive=focusPhase!=='off'
 const focusDim=focusPhase==='work'&&roomConfig.focus.dim?0.7:1
 const ambienceDuck=focusPhase==='work'&&roomConfig.focus.duck?0.45:1
 /* the room clock only matters while the room is on screen — other pages do not re-render every half minute */
 useEffect(()=>{
   if(page!=='The Room')return
   const refresh=()=>setClock(prev=>{const now=new Date();return Math.abs(now.getTime()-prev.getTime())>=1000?now:prev})
   refresh()
   const timer=window.setInterval(refresh,30000)
   return()=>window.clearInterval(timer)
 },[page])
 /* the timer keeps its own time, so switching pages never loses a session */
 useEffect(()=>{
   if(focusUntil===null)return
   /* one timer for the whole session, not four ticks a second for twenty-five minutes */
   const id=window.setTimeout(()=>{
     setFocusUntil(null)
     if(roomConfig.focus.bell)playCue('bell',cuesOn)
     if(focusPhase==='work'){
       setRoomConfig({...roomConfig,focus:{...roomConfig.focus,sessions:roomConfig.focus.sessions+1}},false)
       setFocusLog(prev=>{const next=addFocusSession(prev,roomConfig.focus.work);saveFocusLog(next);return next})
       setFocusPhase('rest')
       setFocusUntil(Date.now()+roomConfig.focus.rest*60000)
       notify(`${t('Well done')} — ${roomConfig.focus.rest} ${tp('minutes',roomConfig.focus.rest)} ${t('to breathe')}`)
     }else{
       setFocusPhase('off')
       notify(t('Break over — back to the room'))
     }
   },Math.max(0,focusUntil-Date.now()))
   return()=>window.clearTimeout(id)
 },[focusUntil,focusPhase,roomConfig,cuesOn,notify,setRoomConfig])
 /* after a while of doing nothing the controls step back and the room is simply there */
 useEffect(()=>{
   if(page!=='The Room'||photo||tour||modal||selected||customizing||sitting||zen||focusActive)return
   const idle=window.setTimeout(()=>setZen(true),20000)
   const wake=()=>{window.clearTimeout(idle);window.setTimeout(()=>setZen(false),0)}
   window.addEventListener('pointermove',wake,{passive:true})
   window.addEventListener('keydown',wake)
   return()=>{window.clearTimeout(idle);window.removeEventListener('pointermove',wake);window.removeEventListener('keydown',wake)}
 },[page,photo,tour,modal,selected,customizing,sitting,zen,focusActive])
 const finishTour=()=>{setTour(false);writeRaw(KEYS.tour,'done')}
 /* if a card or a dialog is already open the visitor is busy — the tour can wait */
 const busy = useRef(false)
 busy.current = !!modal || !!selectedId || customizing
 useFocusTrap(detailRef,!!selected)
 useFocusTrap(formRef,!!modal)
 useEffect(()=>{
   document.documentElement.dataset.theme=theme
   document.documentElement.style.colorScheme=theme
   document.getElementById('theme-color-active')?.setAttribute('content',theme==='dark'?'#1b1510':'#f1e7d9')
   writeRaw(KEYS.theme,theme)
 },[theme])
 const undoMove=()=>{
   const last=moveStack.current.pop()
   if(!last)return false
   setItems(last.items);setShelves(last.shelves);setRoomConfig(last.room);notify(t('Moved back one step'))
   return true
 }
 /* the search box promises ⌘K — so it should answer to it, and Escape should always step back */
 useHotkeys({
   page, query, modal, selectedId, customizing, sitting, zen, windowPeek, photo, tour, palette,
   confirm:!!confirm, shortcuts, searchRef,
   setPalette, setShortcuts, setPhoto, setZen, setWindowPeek, setModal, setSelected, setSitting, setCustomizing,
   finishTour, setQuery, setConfirm, navigate, undoMove, undoRoom, notify, t,
 })
 useEffect(()=>{writeRaw(KEYS.collapsed,collapsed?'1':'0')},[collapsed])
 useEffect(()=>{document.title=titleFor(page,query,t(page))},[page,query,lang])
 useEffect(()=>{document.documentElement.lang=lang;saveLang(lang);setDateLocale(lang)},[lang])
 useEffect(()=>{
   const up=()=>setOnline(true),down=()=>setOnline(false)
   window.addEventListener('online',up);window.addEventListener('offline',down)
   return()=>{window.removeEventListener('online',up);window.removeEventListener('offline',down)}
 },[])
 useEffect(()=>{
   const ready=(e:Event)=>{e.preventDefault();setInstallPrompt(e as unknown as {prompt:()=>Promise<void>})}
   const installed=()=>setInstallPrompt(null)
   window.addEventListener('beforeinstallprompt',ready);window.addEventListener('appinstalled',installed)
   return()=>{window.removeEventListener('beforeinstallprompt',ready);window.removeEventListener('appinstalled',installed)}
 },[])
 useEffect(()=>{
   if(!('serviceWorker' in navigator))return
   navigator.serviceWorker.getRegistration().then(reg=>{if(reg)void reg.update()}).catch(()=>{})
 },[])
 useEffect(()=>{document.documentElement.style.fontSize=`${scale}%`;writeRaw(KEYS.fontScale,String(scale))},[scale])
 useEffect(()=>{applyA11y(a11y);saveA11y(a11y)},[a11y])
 /* a link shared from another app arrives as ordinary query parameters */
 useEffect(()=>{
   if(typeof window==='undefined')return
   const shared=readShareQuery(window.location.search)
   if(!shared)return
   const parsed=sharedDraft(shared)
   setSheetInitial({kind:'Book',status:'Want to read',rating:0,title:parsed.title,creator:parsed.creator,detail:parsed.detail,isbn:parsed.isbn||undefined})
   setModal('add')
   window.history.replaceState(null,'',window.location.pathname+window.location.hash)
 },[])
 useEffect(()=>{setBackup(backupDue(items.length))},[items.length])
 /* one quiet emergency copy a day, kept beside the archive so a reset can be undone */
 useEffect(()=>{if(items.length>0&&snapshotDue()&&writeSnapshot(items,shelves,roomConfig)){const at=new Date().toISOString();setSnapshotAt(at);setSnapshots(readSnapshots())}},[items,shelves,roomConfig])
 useEffect(()=>{if(page==='Search'&&route.q!==query)setQuery(route.q)},[route.page,route.q,query])
 /* a query worth keeping is remembered after a short pause, not on every keystroke */
 useEffect(()=>{if(page!=='Search'||query.trim().length<2)return;const id=window.setTimeout(()=>{setHistory(prev=>{const next=pushHistory(query,prev);if(next!==prev)saveHistory(next);return next})},800);return()=>window.clearTimeout(id)},[page,query])
 useEffect(()=>{if(route.q&&page!=='Search')navigate('Search',{q:route.q,replace:true})},[route.q,route.page])
 useEffect(()=>{if(!found)return;const t=window.setTimeout(()=>setFound(null),3600);return()=>window.clearTimeout(t)},[found])
 const softwareRoom=useMemo(()=>isSoftwareRenderer(),[])
 const roomLite=useMemo(()=>lowPowerDevice()||softwareRoom,[softwareRoom])
 const bayCount=roomConfig.cabinets===2?roomConfig.caseA.compartments+roomConfig.caseB.compartments:roomConfig.caseA.compartments
 const baySlots=useMemo(()=>bayAssignments(roomConfig,shelves,bayCount),[roomConfig,shelves,bayCount])
 const bayPlans=useMemo(()=>plansFor(roomConfig,shelves,items),[roomConfig,shelves,items])
 const unhoused=useMemo(()=>shelves.filter(sh=>!baySlots.includes(sh.id)),[shelves,baySlots])
 const setBay=(i:number,value:string)=>{
   const next=Array.from({length:10},(_,k)=>k<bayCount?(k===i?value:baySlots[k]||''):'')
   /* a shelf can only stand in one bay, so picking one that is already there swaps the two */
   if(value&&value!=='none'){
     const from=next.findIndex((v,k)=>k!==i&&v===value)
     if(from>=0) next[from]=baySlots[i]||''
   }
   setRoomConfig({...roomConfig,bays:next})
 }
 const cab: Cabinet = editCase===0?roomConfig.caseA:roomConfig.caseB
 const patchCab=(patch:Partial<Cabinet>)=>setRoomConfig(editCase===0?{...roomConfig,caseA:{...roomConfig.caseA,...patch}}:{...roomConfig,caseB:{...roomConfig.caseB,...patch}})
 const resetRoom=()=>{setRoomConfig(DEFAULT_ROOM);setEditCase(0);notify(t('Room reset — ⌘Z brings it back'))}
 useEffect(()=>onUpdate(()=>setUpdateReady(true)),[])
 /* the room explains itself once; after that the little “?” in the corner brings it back */
 useEffect(()=>{
   let seen=''
   seen=readRaw(KEYS.tour)||''
   if(seen==='done'||onboarding||!hasWebGL())return
   const t=window.setTimeout(()=>{if(!busy.current)setTour(true)},1500)
   return ()=>window.clearTimeout(t)
 },[onboarding])
 const diagnosticsPayload=(full:boolean)=>{
   const base={version:BUILD.version,buildDate:BUILD.date}
   if(!full)return {...base,userAgent:navigator.userAgent,rates:latencyStats(),limited:rateLimitEvents()}
   const space=storageEstimate()
   return {...base,mode:BUILD.mode,userAgent:navigator.userAgent,online,lowPower:lowPowerDevice(),rates:{p50:latencyStats().p50,p95:latencyStats().p95,limited:rateLimitEvents()},slowThreshold:SLOW_REQUEST_MS,
     storage:space?{used:formatBytes(space.usage),quota:formatBytes(space.quota),percent:space.quota?Math.round(space.usage/space.quota*100):null}:'unavailable'}
 }
 const copyDiagnostics=()=>{refreshStorageEstimate();const text=JSON.stringify(diagnosticsPayload(false),null,2);void navigator.clipboard?.writeText(text).then(()=>notify(t('Diagnostics copied'))).catch(()=>notify(t('Copy failed')))}
 const takePhoto=async()=>{
   const canvas=document.querySelector<HTMLCanvasElement>('.room-page canvas')
   if(!canvas){notify(t('The room is still waking up — try again in a moment'));return}
   setBusyPhoto(true)
   try{
     const shot=composePhoto(canvas,{
       title:currentShelf?.name??'The room',
       sub:`${t(LIGHTS[roomConfig.light].label)} · ${formatMonth(today())}`,
     })
     if(!shot){notify(t('This browser cannot save a photo'));return}
     const result=await savePhoto(shot,photoFileName(currentShelf?.name??'the-room'))
     notify(result==='shared'?t('Photo shared'):result==='saved'?t('Photo saved'):t('Could not save the photo'))
   }finally{setBusyPhoto(false)}
 }
 const exportRoom=()=>{downloadText('memento-room.json',JSON.stringify(roomConfig,null,2),'application/json');notify(t('Room exported as JSON'))}
 const importRoom=async(e:ChangeEvent<HTMLInputElement>)=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;try{setRoomConfig(normalizeRoom(JSON.parse(await readFileText(file))));setEditCase(0);notify(t('Room imported'))}catch{notify(t('That file is not a room config'))}}
 const exportArchive=()=>{const payload={app:'memento',version:1,schemaVersion:readSchemaVersion(),exportedAt:new Date().toISOString(),items,shelves,room:roomConfig};downloadText('memento-archive.json',JSON.stringify(payload,null,2),'application/json');markExported();setBackup(false);writeSchemaVersion();notify(t('Archive exported as JSON'))}
 const exportCsv=()=>{downloadText('memento-library.csv',itemsToCsv(items),'text/csv;charset=utf-8');markExported();setBackup(false);notify(t('Archive exported as CSV'))}
 const exportReadings=()=>{downloadText('memento-readings.csv',readingsToCsv(items),'text/csv;charset=utf-8');notify(t('Reading history exported as CSV'))}
 const exportGoodreads=()=>{downloadText('memento-goodreads.csv',itemsToGoodreadsCsv(items),'text/csv;charset=utf-8');markExported();setBackup(false);notify(t('Goodreads CSV exported'))}
 const exportLetterboxd=()=>{downloadText('memento-letterboxd.csv',itemsToLetterboxdCsv(items),'text/csv;charset=utf-8');markExported();setBackup(false);notify(t('Letterboxd CSV exported'))}
 const applySnapshot=(at:string)=>{
   const snap=readSnapshots().find(entry=>entry.snapshot.at===at)?.snapshot??readSnapshot()
   if(!snap){notify(t('No snapshot to restore'));return}
   const label=new Date(snap.at).toLocaleDateString()
   setConfirm({
     title:t('Restore emergency snapshot?'),
     body:`${t('Your current library, shelves and room will be replaced with the copy saved on')} ${label}. ${t('Export first if you are not sure.')}`,
     confirmLabel:t('Restore snapshot'),
     onConfirm:()=>{
       setItems(normalizeItems(snap.items));setShelves(normalizeShelves(snap.shelves))
       if(snap.room)setRoomConfig(normalizeRoom(snap.room))
       notify(t('Snapshot restored'))
     },
   })
 }
 const restoreSnapshot=()=>applySnapshot(snapshots[0]?.snapshot.at??'')
 const addIsbnStubs=()=>{
   const {valid,invalid}=parseIsbnList(isbnBatch)
   if(valid.length===0){notify(t('No valid ISBNs found'));return}
   const fresh=valid.filter(code=>!items.some(i=>normalizeIsbn(i.isbn)===code)).map(code=>({
     id:`isbn-${code}`,title:`ISBN ${code}`,kind:'Book' as Kind,creator:'Unknown creator',year:'n.d.',
     cover:coverFallback,spine:'#9b7955',status:'Want to read',rating:0,detail:'',genre:'Unsorted',
     date:new Date().toLocaleDateString('en-US',{month:'short',day:'2-digit'}).replace(',',''),
     color:'#9b7955',isbn:code,addedAt:today(),
   }))
   setItems(prev=>[...fresh,...prev]);setIsbnBatch('')
   notify(`${fresh.length} ${t('added')}${invalid.length?` · ${invalid.length} ${t('skipped as invalid')}`:''}`)
 }
 const startEmpty=()=>{setItems([]);setSample(false);notify(t('Sample archive cleared'))}
 const clearLocal=()=>{
   DATA_KEYS.forEach(removeRaw)
   removeRaw(KEYS.onboarding)
   clearWishlist();clearProfiles();clearFocusLog();clearChallenges();clearRoomPresets()
   clearSnapshots()
   clearAllCaches()
   void clearMediaBlobs()
   /* service worker caches outlive localStorage — delete them too, don't wait for the next build */
   try{void caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('memento-')).map(key=>caches.delete(key)))).catch(()=>{})}catch{/* Cache API unavailable */}
   skipWrite.current=true
   setSample(false)
   setOnboarding(true)
   setItems([]);setShelves([]);setRoomConfig(DEFAULT_ROOM);setTheme('light');setGoal(readGoal());setBackup(false)
   setLang('en');setScale(100);setTrash([]);setViews([]);setSnapshotAt('');setSnapshots([]);setWishlist([]);setProfiles([]);setFocusLog([]);setChallenges([]);setRoomLooks([]);setA11y({contrast:false,readable:false});setHistory([])
   setModal(null);setSelected(null);setViewerId(null);setRoomPlayerId(null);setActiveShelf('')
   notify(t('Local data cleared — this browser is empty again'))
 }
 const askClearLocal=()=>{
   const all=t('Everything in this browser goes: the archive, the shelves, the room, settings, language, saved views, the trash and the three emergency copies. Language goes back to English.')
   const body=items.length?`${all} ${t('Export first if you might want it back.')}`:all
   setConfirm({
     title:t('Clear local data?'), body, confirmLabel:t('Clear local data'), danger:true,
     extraLabel:items.length?t('Export now'):undefined,
     onExtra:()=>exportArchive(),
     onConfirm:clearLocal,
   })
 }
 const changeGoal=(next:Goal)=>{saveGoal(next);setGoal(next);notify(`${t('Goal set to')} ${next.books} ${tp('books',next.books)} ${t('in')} ${next.year}`)}
 const backupLater=()=>{snoozeBackup(Date.now()+7*86400000);setBackup(false)}
 const togglePicked=useCallback((id:string)=>setPicked(prev=>{const next=new Set(prev);if(next.has(id))next.delete(id);else next.add(id);return next}),[])
 const bulkShelf=(shelfId:string)=>{if(!shelfId)return;const ids=picked;setShelves(prev=>prev.map(s=>s.id===shelfId?{...s,ids:[...new Set([...s.ids,...ids])]}:s));notify(`${ids.size} ${t('shelved on')} ${shelves.find(s=>s.id===shelfId)?.name??t('the shelf')}`)}
 const saveCurrentView=()=>{
   if(!viewName.trim())return
   const next=[...views.filter(v=>v.name!==viewName.trim()),makeView(viewName,viewState)]
   setViews(next)
   if(kept(saveViews(next))){setViewName('');notify(`${t('View')} “${viewName.trim()}” ${t('saved')}`)}
 }
 const applyView=(id:string)=>{
   const saved=views.find(v=>v.id===id);if(!saved)return
   setKindFilter(saved.kind);setStatusFilter(saved.status);setTagFilter(saved.tag)
   setYearFilter(saved.year);setGenreFilter(saved.genre);setShelfFilter(saved.shelf)
   setStarsOnly(saved.stars);if(SORTS.includes(saved.sort))setSort(saved.sort)
   navigate('Library',{...saved,replace:true})
   notify(`${t('View')} “${saved.name}” ${t('loaded')}`)
 }
 const deleteView=(id:string)=>{const next=views.filter(v=>v.id!==id);setViews(next);kept(saveViews(next))}
 const bulkPatch=(patch:Partial<Item>)=>{
   const ids=picked;const before=items;const at=new Date().toISOString()
   setItems(prev=>prev.map(i=>ids.has(i.id)?(patch.status?{...withStatus(i,patch.status,at),...patch}:{...i,...patch}):i))
   setPicked(new Set());setSelecting(false)
   notify(`${ids.size} ${t('updated')}`,{label:t('Undo'),run:()=>setItems(before)})
 }
 const doBulkRemove=()=>{
   const ids=picked;const doomed=items.filter(i=>ids.has(i.id))
   if(doomed.length===0)return
   const beforeItems=items;const beforeShelves=shelves
   setItems(prev=>prev.filter(i=>!ids.has(i.id)))
   setShelves(prev=>prev.map(s=>({...s,ids:s.ids.filter(x=>!ids.has(x))})))
   const next=pushTrash(trash,doomed,beforeShelves,`${doomed.length} ${tp('objects',doomed.length)}`)
   setTrash(next);saveTrash(next)
   setPicked(new Set());setSelecting(false)
   notify(`${doomed.length} ${t('removed')}`,{label:t('Undo'),run:()=>{setItems(beforeItems);setShelves(beforeShelves);setTrash(trash);saveTrash(trash)}})
 }
 const bulkRemove=()=>{
   const count=picked.size
   if(!count)return
   setConfirm({title:t('Remove these objects?'),body:t('They go to Recently removed and stay for 30 days, then are removed for good.'),confirmLabel:`${t('Remove')} ${count} ${tp('objects',count)}`,danger:true,onConfirm:doBulkRemove})
 }
 const restoreRemoved=(id:string)=>{
   const entry=findTrash(trash,id)
   if(!entry)return
   setItems(prev=>[...entry.items.filter(i=>!prev.some(p=>p.id===i.id)),...prev])
   entry.shelves.forEach(saved=>setShelves(prev=>prev.some(s=>s.id===saved.id)?prev:[...prev,saved]))
   const next=dropTrash(trash,id);setTrash(next);saveTrash(next)
   notify(`${t('Restored')} ${entry.items.length} ${tp('objects',entry.items.length)}`)
 }
 const emptyTrash=()=>{
   if(!trash.length)return
   const before=trash
   setConfirm({
     title:t('Empty Recently removed?'),
     body:`${trash.length} ${tp('objects',trash.length)} ${t('leave the archive now. Undo brings them back for 12 seconds.')}`,
     confirmLabel:t('Empty trash'), danger:true,
     onConfirm:()=>{
       setTrash([]);clearTrash()
       notify(t('Recently removed is empty'),{label:'Undo',run:()=>{setTrash(before);saveTrash(before)}})
     },
   })
 }
 const bulkTag=()=>{const tag=tagDraft.trim().toLowerCase();if(!tag)return;const ids=picked;setItems(prev=>prev.map(i=>ids.has(i.id)?{...i,tags:[...new Set([...(i.tags||[]),tag])].slice(0,12)}:i));setTagDraft('');notify(`${t('Tagged')} “${tag}”`)}
 const onSearch=(value:string)=>{
   setQuery(value)
   /* typing is not a journey through history — the first keystroke replaces the current address */
   navigate('Search',{q:value,replace:true})
 }
 const applyArchive=(raw:unknown,merge:boolean)=>{
   const checked=checkArchive(raw)
   if(!checked.ok){notify(checked.reason==='newer version'?t('This archive was made by a newer version of Memento'):t('That file is not a Memento archive'));return}
   const {archive,legacy}=checked
   const incoming=normalizeItems(archive.items)
   const incomingShelves=normalizeShelves(archive.shelves)
   const migrated=legacy?migrate(incoming,incomingShelves):{items:incoming,shelves:incomingShelves}
   if(merge){
     const result=mergeLibrary(items,migrated.items)
     setItems(result.items)
     const known=new Set(result.items.map(i=>i.id))
     setShelves(prev=>{
       const next=[...prev]
       migrated.shelves.forEach(shelf=>{
         const at=next.findIndex(s=>s.id===shelf.id)
         const cleaned={...shelf,ids:shelf.ids.filter(id=>known.has(id))}
         if(at>=0)next[at]=cleaned
         else next.push(cleaned)
       })
       return next
     })
     notify(`${t('Imported')} ${result.added} ${t('new')}, ${result.updated} ${t('updated')}${legacy?` — ${t('older archive migrated')}`:''}`)
   }else{
     const before={items,shelves,room:roomConfig}
     setItems(migrated.items)
     setShelves(migrated.shelves)
     if(archive.room)setRoomConfig(normalizeRoom(archive.room))
     notify(`${t('Imported')} ${migrated.items.length} ${tp('objects',migrated.items.length)}${legacy?` — ${t('older archive migrated')}`:''}`,{label:t('Undo'),run:()=>{setItems(before.items);setShelves(before.shelves);setRoomConfig(before.room)}})
   }
   setSample(false)
   writeSchemaVersion()
 }
 applyArchiveRef.current=applyArchive
 /* files handed over by the operating system open straight into the archive */
 useEffect(()=>{
   const queue=(window as unknown as {launchQueue?:{setConsumer:(cb:(params:{files:{getFile:()=>Promise<File>}[]})=>void)=>void}}).launchQueue
   if(!queue?.setConsumer)return
   queue.setConsumer(params=>{void (async()=>{
     for(const handle of params.files){
       const file=await handle.getFile()
       const read=await readHandedFile(file)
       if(!read)continue
       try{applyArchiveRef.current(JSON.parse(read.text),false)}catch{notify(t('That file is not a Memento archive'),undefined,'error')}
     }
   })()})
 },[])
 const importArchive=async(e:ChangeEvent<HTMLInputElement>)=>{
   const file=e.target.files?.[0];e.target.value='';if(!file)return
   let raw:unknown
   try{raw=JSON.parse(await readFileText(file))}catch{notify(t('That file is not a Memento archive'));return}
   const checked=checkArchive(raw)
   if(!checked.ok){applyArchive(raw,false);return}
   if(items.length===0){applyArchive(raw,false);return}
   setConfirm({
     title:t('Import over the current library?'),
     body:`${t('This browser already has')} ${count(items.length,'objects')}. ${t('Merge keeps both; replace discards the current library.')}`,
     confirmLabel:t('Replace library'),danger:true,
     extraLabel:t('Merge instead'),onExtra:()=>applyArchive(raw,true),
     onConfirm:()=>applyArchive(raw,false),
   })
 }
 const byId=useMemo(()=>new Map(items.map(i=>[i.id,i])),[items])
 const get=useCallback((id:string)=>byId.get(id),[byId])
 /* notes and tags save as you write them, so they do not need a confirmation toast each time */
 const patchItem=(patch:Partial<Item>)=>{if(!selectedId)return;setItems(prev=>prev.map(i=>{
   if(i.id!==selectedId)return i
   const next=patch.status?withStatus(i,patch.status,new Date().toISOString()):i
   return {...next,...patch}
 }))}
 const handleImport=(incoming:Item[],source:ImportSource)=>{
   const merged=mergeLibrary(items,incoming)
   setItems(normalizeItems(merged.items))
   const fresh=merged.items.slice(items.length).map(i=>i.id)
   if(fresh.length)setShelves(prev=>prev.map((shelf,index)=>index===0?{...shelf,ids:[...fresh,...shelf.ids]}:shelf))
   notify(`${merged.added} ${t('added to your archive')}`)
   return `${merged.added} ${t('added')} · ${merged.updated} ${t('already here')} · ${t('from')} ${source==='goodreads'?'Goodreads':source==='calibre'?'Calibre':'Letterboxd'}`
 }
 const removeItem=(id:string)=>{
   const item=items.find(i=>i.id===id);if(!item)return
   const before=shelves
   setItems(prev=>prev.filter(i=>i.id!==id))
   setShelves(prev=>prev.map(s=>({...s,ids:s.ids.filter(x=>x!==id)})))
   const next=pushTrash(trash,[item],before,item.title)
   setTrash(next);saveTrash(next)
   setSelected(null);setViewerId(null);setRoomPlayerId(null)
   notify(t('Removed from your archive'),{label:t('Undo'),run:()=>{setItems(prev=>prev.some(i=>i.id===id)?prev:[item,...prev]);setShelves(before);setTrash(trash);saveTrash(trash)}})
 }
 const openNewShelf=()=>{setShelfEdit(null);setNewShelfName('');setShelfDesc('');setModal('shelf')}
 const openEditShelf=(shelf:Shelf)=>{setShelfEdit(shelf.id);setNewShelfName(shelf.name);setShelfDesc(shelf.subtitle);setModal('shelf')}
 const saveShelf=()=>{if(!newShelfName.trim())return
   if(shelfEdit){setShelves(prev=>prev.map(sh=>sh.id===shelfEdit?{...sh,name:newShelfName,subtitle:shelfDesc||sh.subtitle}:sh));setModal(null);notify(t('Shelf updated'))}
   else{const shelf:Shelf={id:`shelf-${Date.now()}`,name:newShelfName,subtitle:shelfDesc||'A collection of your own',ids:[],tone:'walnut'};setShelves([...shelves,shelf]);setActiveShelf(shelf.id);setModal(null);notify(t('Your new shelf is ready'))}
   setNewShelfName('');setShelfDesc('')}
 const openAdd=()=>{setSheetInitial({kind:'Book',status:'Want to read',rating:0});setModal('add')}
 const saveItem=(entry:Item,isNew:boolean)=>{
   setItems(prev=>isNew?[entry,...prev]:prev.map(i=>i.id===entry.id?entry:i))
   if(isNew)setShelves(prev=>prev.map(s=>s.id==='bookshelf'?{...s,ids:[entry.id,...s.ids]}:s))
   setModal(null);setSelected(entry);if(isNew)setSample(false);notify(isNew?t('Added to your archive'):t('Item updated'))
 }
 const shelfItems=useCallback((s:Shelf)=>s.ids.map(get).filter(Boolean) as Item[], [get])
 const currentShelf=shelves.find(s=>s.id===activeShelf)||shelves[0]
 const currentShelfItems=useMemo(()=>currentShelf?shelfItems(currentShelf):[],[currentShelf,shelfItems])
 /* what a screen reader hears when the room turns to another shelf */
 const shelfSpoken=useMemo(()=>{
   const shelf=shelves.find(s=>s.id===(focusShelf??activeShelf))??currentShelf
   if(!shelf)return ''
   const onIt=shelf.ids.map(id=>byId.get(id)).filter(Boolean) as Item[]
   return onIt.length?`${shelf.name} — ${onIt.length} ${tp('objects',onIt.length)} · ${onIt[0].title}`:`${shelf.name} — ${tp('objects',0)}`
 },[shelves,focusShelf,activeShelf,currentShelf,byId])
 const openFill=()=>{setPickQuery('');setModal('fill')}
 const pickMatches=useMemo(()=>items.filter(i=>`${i.title} ${i.creator}`.toLowerCase().includes(pickQuery.toLowerCase())),[items,pickQuery])
 const toggleOnShelf=(id:string)=>{const shelf=currentShelf;if(!shelf)return;setShelves(prev=>prev.map(s=>s.id===shelf.id?{...s,ids:s.ids.includes(id)?s.ids.filter(x=>x!==id):[...s.ids,id]}:s))}
 const doRestoreSample=()=>{setItems(normalizeItems(initialItems));setStatusFilter('All');setShelves(starterShelves);setActiveShelf('bookshelf');setPeek(null);setSelected(null);setRoomPlayerId(null);setQuery('');setKindFilter('All');setModal(null);setSample(false);notify(t('Sample archive restored'))}
 const restoreSample=()=>{
   if(items.length===0){doRestoreSample();return}
   setConfirm({title:t('Restore the sample archive?'),body:t('Your current archive and shelves will be replaced by the sample collection. Export first if you want to keep them.'),confirmLabel:t('Restore sample'),danger:true,onConfirm:doRestoreSample})
 }
 const startEdit=(i:Item)=>{setSheetInitial({...i});setModal('edit')}
 const itemClick=useCallback((i:Item)=>{setPeek(null);setSelected(i);playCue('page',ambience!=='off'&&!roomConfig.calm)},[ambience,roomConfig.calm])
 /* dragging a book into another bay changes which shelf holds it, and is undoable */
 const moveBook=useCallback((id:string,target:number)=>{
   if(target<0||target>=bayCount)return
   const slots=bayAssignments(roomConfig,shelves,bayCount)
   const destination=slots[target]
   const from=shelves.find(shelf=>shelf.ids.includes(id))
   if(from?.id===destination)return
   moveStack.current.push({items,shelves,room:roomConfig})
   setShelves(prev=>{
     const next=prev.map(shelf=>({...shelf,ids:shelf.ids.filter(entry=>entry!==id)}))
     const at=next.findIndex(shelf=>shelf.id===destination)
     if(at>=0)next[at]={...next[at],ids:[id,...next[at].ids]}
     return next
   })
   setPeek(null)
   notify(destination&&destination!=='none'?`${t('Moved to')} ${shelves.find(shelf=>shelf.id===destination)?.name??t('the shelf')}`:t('Returned to the rest of the archive'))
 },[bayCount,roomConfig,shelves,notify])
 /* a little thing moved on the table or the sill — one undo step per drag */
 const moveItem=useCallback((name:SmallItem,shift:[number,number])=>{
   setRoomConfig({...roomConfig,itemShifts:{...roomConfig.itemShifts,[name]:shift}},false)
 },[roomConfig])
 const beginDrag=useCallback(()=>{moveStack.current.push({items,shelves,room:roomConfig})},[items,shelves,roomConfig])
 const onPurr=useCallback(()=>playCue('purr',cuesOn),[cuesOn])
 const onWindow=useCallback(()=>setWindowPeek(true),[])
 const onClearFocus=useCallback(()=>setPeek(null),[])
 const onMoveProp=useCallback((side:-1|1,shift:[number,number])=>setRoomConfig({...roomConfig,propShifts:{...roomConfig.propShifts,[side===-1?'left':'right']:shift}},false),[roomConfig,setRoomConfig])
 const onDragChange=useCallback((active:boolean)=>{if(active)beginDrag()},[beginDrag])
 const toggleWishItem=(item:Item)=>{const next=toggleWish(wishlist,item);setWishlist(next);if(kept(saveWishlist(next)))notify(next.some(w=>w.id===item.id)?t('Added to the wishlist'):t('Removed from the wishlist'))}
 const pickForMe=()=>{const picked=spin(rouletteOptions(items));if(picked)itemClick(picked);else notify(t('Nothing waiting on the shelves right now'))}
 const saveProfile=(name:string)=>{const next=upsertProfile(profiles,makeProfile(name,items,shelves,roomConfig));setProfiles(next);if(kept(saveProfiles(next)))notify(`${t('Saved library')} “${name}”`)}
 const loadProfile=(id:string)=>{
   const found=profiles.find(p=>p.id===id);if(!found)return
   const before={items,shelves,room:roomConfig}
   setItems(found.items);setShelves(normalizeShelves(found.shelves));if(found.room)setRoomConfig(normalizeRoom(found.room))
   notify(`${t('Opened library')} “${found.name}”`,{label:t('Undo'),run:()=>{setItems(before.items);setShelves(before.shelves);setRoomConfig(before.room)}})
 }
 const removeProfile=(id:string)=>{const next=profiles.filter(p=>p.id!==id);setProfiles(next);kept(saveProfiles(next))}
 const saveRoomLook=(name:string)=>{const next=upsertPreset(roomLooks,makeRoomPreset(name,roomConfig));setRoomLooks(next);if(kept(saveRoomPresets(next)))notify(`${t('Saved room look')} “${name}”`)}
 const applyRoomLook=(id:string)=>{const found=roomLooks.find(p=>p.id===id);if(!found)return;setRoomConfig(normalizeRoom(found.config));notify(`${t('Applied room look')} “${found.name}”`)}
 const removeRoomLook=(id:string)=>{const next=roomLooks.filter(p=>p.id!==id);setRoomLooks(next);kept(saveRoomPresets(next))}
 const updateChallenges=(next:Challenge[])=>{setChallenges(next);kept(saveChallenges(next))}
 const rememberSearch=(value:string)=>{const next=pushHistory(value,history);if(next!==history){setHistory(next);saveHistory(next)}}
 const startFocus=()=>{
   if(focusActive){
     setFocusPhase('off');setFocusUntil(null)
     notify(t('Focus timer stopped'))
     return
   }
   const seconds=roomConfig.focus.work*60
   setFocusPhase('work')
   setFocusUntil(Date.now()+seconds*1000)
   notify(`${t('Focusing for')} ${roomConfig.focus.work} ${tp('minutes',roomConfig.focus.work)}`)
 }
 /* rebuilt every render: a memo here once handed the palette a stale archive to export */
 const commands:PaletteCommand[]=[
   ...nav.map(entry=>({id:`nav-${entry.label}`,label:entry.label,hint:'Open',group:'Navigate',run:()=>openPage(entry.label)})),
   {id:'nav-settings',label:'Settings',hint:'Open',group:'Navigate',run:()=>openPage('Settings')},
   {id:'nav-about',label:'About',hint:'Open',group:'Navigate',run:()=>openPage('About')},
   {id:'add',label:'Add to archive',hint:'New object',group:'Actions',run:openAdd},
   {id:'pick',label:'Pick for me',hint:'Roulette',group:'Actions',run:pickForMe},
   {id:'focus',label:focusActive?'Stop focus timer':'Start focus',hint:'Focus',group:'Actions',run:startFocus},
   {id:'theme',label:theme==='light'?'Switch to the dark room':'Switch to the daylight room',hint:'Theme',group:'View',run:()=>setTheme(theme==='light'?'dark':'light')},
   {id:'export',label:'Export archive',hint:'Backup',group:'Actions',run:exportArchive},
   {id:'print',label:'Print',hint:'Paper',group:'View',run:()=>window.print()},
   {id:'shortcuts',label:'Keyboard shortcuts',hint:'Keys',group:'View',run:()=>setShortcuts(true)},
 ]
 const findOnShelf=(i:Item)=>{setSelected(null);setPeek(i.id);navigate('The Room');setCustomizing(false);notify(t('Lit up on the shelf'))}
 const shelfOf=(id:string)=>shelves.find(s=>s.ids.includes(id))
 const showOnShelf=(i:Item)=>{
   setSelected(null);setPeek(null)
   let shelf=shelfOf(i.id)
   if(!shelf){
     shelf=shelves[0]
     if(!shelf){notify(t('Create a shelf first'));return}
     setShelves(prev=>prev.map(s=>s.id===shelf!.id?{...s,ids:[i.id,...s.ids]}:s))
     notify(`${t('Added to')} ${shelf.name}`)
   } else notify(`${t('On')} “${shelf.name}”`)
   setActiveShelf(shelf.id);setView('shelf');setQuery('');setKindFilter('All');navigate('My Shelves');setCustomizing(false);setFound(i.id)
 }
 const genreRows=useMemo(()=>{const m=new Map<string,number>();items.forEach(i=>{for(const g of [i.genre,...(i.genres??[])])if(g)m.set(g,(m.get(g)||0)+1)});return [...m.entries()].sort((x,y)=>y[1]-x[1]).slice(0,5)},[items])
 const kindRows=useMemo(()=>{const m=new Map<string,number>();items.forEach(i=>m.set(i.kind,(m.get(i.kind)||0)+1));return [...m.entries()].sort((x,y)=>y[1]-x[1])},[items])
 const ratingRows=useMemo(()=>[5,4,3,2,1].map(n=>({n,count:items.filter(i=>i.rating===n).length})),[items])
 const maxRating=Math.max(1,...ratingRows.map(r=>r.count))
 const maxGenre=Math.max(1,...genreRows.map(r=>r[1]))
 const maxKind=Math.max(1,...kindRows.map(r=>r[1]))
 const ratedCount=useMemo(()=>items.filter(i=>i.rating>0).length,[items])
 const tagChips=useMemo(()=>topTags(items,10),[items])
 const yearChips=useMemo(()=>[...new Set(items.map(i=>i.year).filter(y=>/^\d{4}$/.test(y||'')))].sort().reverse(),[items])
 const genreChips=useMemo(()=>[...new Set(items.flatMap(i=>[i.genre,...(i.genres??[])]).filter(Boolean))].sort(compareText).slice(0,24),[items])
 const noteTotals=useMemo(()=>countNotes(items),[items])
 const seriesTotals=useMemo(()=>seriesStats(items),[items])
 const labelTotals=useMemo(()=>tagCounts(items),[items])
 const maxTag=labelTotals[0]?.[1]||1
 const collections=useMemo(()=>{
   const going=(i:Item)=>['Reading','Watching','Playing','In rotation'].includes(i.status||'')
   const done=(i:Item)=>i.status==='Completed'
   return [
     {id:'unstarted',title:'Not started yet',desc:'Still waiting for a first page or a first frame.',items:items.filter(i=>!i.progress&&!i.reads?.length&&!going(i)&&!done(i)&&i.status!=='Dropped')},
     {id:'five',title:'Five stars',desc:'The ones that stayed with you.',items:items.filter(i=>i.rating>=5)},
     {id:'dropped',title:'Dropped',desc:'Not for you, and that is fine.',items:items.filter(i=>i.status==='Dropped')},
   ].filter(c=>c.items.length>0)
 },[items])
 const openPage=(label:string)=>{
   setPeek(null);setQuery('');setTagFilter('All');setStatusFilter('All');setStarsOnly(false);setFiltersOpen(false);setYearFilter('All');setGenreFilter('All');setShelfFilter('All')
   setSelecting(false);setPicked(new Set());setShowAll(false)
   const kind=KIND_ALIASES[label]
   if(kind){setKindFilter(kind);navigate('Library',{kind});return}
   setKindFilter('All')
   navigate(label)
 }
 const pageItems=filtered
 const gridKey = `${page}|${kindFilter}|${sort}|${statusFilter}|${tagFilter}|${starsOnly}`
 const { shown: shownCards, sentinel: cardSentinel } = useIncremental(pageItems.length, gridKey, showAll?pageItems.length:36)
 /* only the rows near the viewport are mounted; the rest are held by spacers */
 const cardWindow = useCardWindow(shownCards, gridKey)
 /* the sections read the whole library, newest first — by the day it actually arrived */
 const heroItems=useMemo(()=>sortByAdded(items.filter(i=>i.kind==='Book')).slice(0,9),[items])
 const cinemaItems=useMemo(()=>sortByAdded(items.filter(i=>i.kind==='Movie'||i.kind==='TV Series')).slice(0,4),[items])
 const gamesItems=useMemo(()=>sortByAdded(items.filter(i=>i.kind==='Game')).slice(0,4),[items])
 const mangaItems=useMemo(()=>sortByAdded(items.filter(i=>i.kind==='Manga'||i.kind==='Comic')).slice(0,9),[items])
 const musicItems=useMemo(()=>sortByAdded(items.filter(i=>i.kind==='Music Album')).slice(0,4),[items])
 const recent=useMemo(()=>sortByAdded(items).slice(0,5),[items])
 const ongoing=useMemo(()=>items.filter(i=>['Reading','Playing','Watching'].includes(i.status)),[items])
 const finishedThisWeek=useMemo(()=>items.filter(i=>{
   const day=lastFinished(i)
   if(!day)return false
   const time=Date.parse(day)
   return Number.isFinite(time)&&Date.now()-time<=7*86400000
 }).slice(0,3),[items])
 const sectionTitle=(title:string,sub:string,action?:()=>void)=> <div className="section-heading"><div><h2>{t(title)}</h2><p>{t(sub)}</p></div>{action&&<button className="text-link" onClick={action}>{t('View all')} <ArrowRight size={14}/></button>}</div>
 const card=(item:Item)=><MediaCard key={item.id} item={item} onOpen={itemClick} onPick={togglePicked} onQuick={bumpProgress} selecting={selecting} picked={picked.has(item.id)}/>
 /* dialogs and the toast stay one beat after they close, so they can fade out */
 const detailView=usePresence(selected)
 const panelView=usePresence(customizing||null)
 const modalView=usePresence(modal)
 const openItem=detailView.shown
 const sheet=modalView.shown
 const makeShelf=(s:Shelf)=> <div className="shelf-block" key={s.id}><div className="shelf-block-head"><div><h3>{s.name}</h3><span>{s.subtitle}</span></div><button className="text-link" onClick={()=>{setActiveShelf(s.id);navigate('My Shelves')}}>{t('Explore shelf')} <ArrowRight size={14}/></button></div><BookShelf items={shelfItems(s)} onOpen={itemClick} compact decorVariant={shelfDecorFor(s)}/></div>
 return <div className="app-shell">
  <button className="skip-link" onClick={()=>document.getElementById('main')?.focus()}>{t('Skip to content')}</button>
  <aside className={`sidebar ${collapsed?'collapsed':''}`}>
   <div className="brand"><div className="brand-mark"><BrandMark size={20}/></div>{!collapsed&&<div><span>{t('MEMENTO')}</span><small>{t('PERSONAL ARCHIVE')}</small></div>}</div>
   <button className="collapse-btn" aria-label={collapsed?'Expand the sidebar':'Collapse the sidebar'} onClick={()=>setCollapsed(!collapsed)}>{collapsed?<PanelLeftOpen size={16}/>:<PanelLeftClose size={16}/>}</button>
   <div className="nav-caption">{!collapsed&&t('YOUR SPACE')}</div>
   <nav>{nav.map(n=><button key={n.label} className={`nav-item ${page===n.label?'active':''}`} onClick={()=>openPage(n.label)} title={t(n.label)} aria-label={collapsed?t(n.label):undefined} aria-current={page===n.label?'page':undefined}><n.icon size={16}/>{!collapsed&&<span>{t(n.label)}</span>}{!collapsed&&n.label==='My Shelves'&&<span className="nav-count" aria-hidden="true">{shelves.length}</span>}</button>)}</nav>
   <div className="sidebar-bottom"><button className={`nav-item ${page==='Settings'?'active':''}`} onClick={()=>openPage('Settings')} title={t('Settings')} aria-label={t('Settings')}><Settings size={16}/>{!collapsed&&<span>{t('Settings')}</span>}</button><div className="profile"><div className="avatar">M</div>{!collapsed&&<div><strong>{t('My Archive')}</strong><small>{t('Personal collection')}</small></div>}<MoreHorizontal size={16}/></div></div>
  </aside>
  <main className="main-area" id="main" tabIndex={-1}>
   <header className="topbar"><div className="breadcrumbs"><span>{t('YOUR ARCHIVE')}</span><ChevronRight size={14}/><b>{t(page).toUpperCase()}</b></div><div className="top-actions"><SearchField label={t('Search your collection')} ariaLabel={t('Search your collection')} placeholder={t('Search your universe...')} value={query} onChange={onSearch} shortcut="⌘ K" inputRef={searchRef}/><div className="top-group" role="group" aria-label={t('The room and its sound')}><AmbiencePlayer onKindChange={setAmbience} duck={ambienceDuck}/><button className="icon-btn theme-toggle" aria-label={t(theme==='light'?'Switch to the dark room':'Switch to the daylight room')} aria-pressed={theme==='dark'} title={t(theme==='light'?'Dark room':'Daylight room')} onClick={()=>setTheme(theme==='light'?'dark':'light')}><Sun size={14} className={theme==='light'?'lit':''}/><Moon size={14} className={theme==='dark'?'lit':''}/></button></div><button className="icon-btn" aria-label={t('Command palette')} title={`${t('Command palette')} (⌘P)`} onClick={()=>setPalette(true)}><Command size={16}/></button><button className="icon-btn" aria-label={t('Keyboard shortcuts')} title={`${t('Keyboard shortcuts')} (?)`} onClick={()=>setShortcuts(true)}><Keyboard size={16}/></button><button className="icon-btn" aria-label={t('About this archive')} title={t('About this archive')} onClick={()=>openPage('About')}><CircleHelp size={16}/></button><button className="add-btn" onClick={openAdd} title={t('Add an object to your archive')}><Plus size={16}/> {t('Add to archive')}</button></div></header>
    {(!saveOk||backup)&&!noticeHidden&&<div className="shell-notice compact" role="status">
      {!saveOk
        ? <><AlertTriangle size={14} aria-hidden="true"/><span>{t('This browser isn’t saving your changes — they live in this tab only.')}</span><button className="text-link" onClick={exportArchive}>{t('Export now')}</button></>
        : <><AlertTriangle size={14} aria-hidden="true"/><span>{t('No recent copy of your archive. A JSON or CSV file is the only backup there is.')}</span><button className="text-link" onClick={exportArchive}>{t('Export now')}</button><button className="text-link" onClick={()=>{backupLater();setNoticeHidden(true)}}>{t('Later')}</button></>}
    </div>}
    <UpdateBanner open={updateReady} onReload={applyUpdate} onDismiss={()=>setUpdateReady(false)}/>
   <div className={`page-scroll ${page==='The Room'?'room-scroll':''}`}>
    {page==='The Room'&&<div className={`room-page ${items.length===0?'is-empty':''} ${photo?'photo-mode':''} ${customizing?'panel-open':''} ${sitting?'sitting':''} ${zen?'zen':''} ${windowPeek?'peeking':''}`}>{items.length===0&&<FirstRun onAdd={openAdd} onRestore={restoreSample}/>}
      <RoomBoundary><Suspense fallback={<RoomLoading/>}><Room3D hour={Math.round(roomHour*12)/12} onPurr={onPurr} onWindow={onWindow} peeking={windowPeek} items={items} config={roomConfig} shelves={shelves} onOpen={itemClick} activeShelf={activeShelf} sheetOpen={customizing} focusShelf={focusShelf} focusItem={peek??selected?.id??null} onClearFocus={onClearFocus} onMoveProp={onMoveProp} onMoveBook={moveBook} onMoveItem={moveItem} onDragChange={onDragChange} focusDim={focusDim} weather={ambience} turntable={!!roomPlayerItem} sitting={sitting} lite={roomLite} software={softwareRoom}/></Suspense></RoomBoundary>
      {roomPlayerItem&&<RoomPlayer item={roomPlayerItem} autoPlay onClose={()=>setRoomPlayerId(null)} onOpenViewer={()=>{setRoomPlayerId(null);setViewerId(roomPlayerItem.id)}} onProgress={percent=>{setItems(prev=>prev.map(i=>i.id===roomPlayerItem.id?{...i,progress:Math.max(0,Math.min(100,Math.round(percent)))}:i))}}/>}
      {roomList&&<RoomList shelves={shelves} items={items} onOpen={item=>{setRoomList(false);itemClick(item)}} onClose={()=>setRoomList(false)}/>}
      <div className={`room-hud ${peek?'peeking':''}`}>
        <div className="sr-only" role="status" aria-live="polite">{shelfSpoken}</div>
        <div className="room-heading">
          <div className="eyebrow"><span className="eyebrow-line"/> {t('THE ROOM')} · {currentShelf?.name?.toUpperCase()??t('NO SHELVES YET')}</div>
          <h1>{t('Your little')} <em>{t('universe.')}</em></h1>
          <p>{t('Walk up to the shelf — every book is one click away.')}</p>
        </div>
        <div className="room-meta"><span className="room-hour" title={t('The hour the room is living in')}>{String(Math.floor(roomHour)%24).padStart(2,'0')}:{String(Math.floor((roomHour%1)*60)).padStart(2,'0')}</span><button className={`room-customize ${customizing?'on':''}`} onClick={()=>{setPeek(null);setCustomizing(!customizing)}}><SlidersHorizontal size={16}/>{customizing?t('Close'):t('Customize')}</button></div>
        <div className="room-bottom">
          <div className="room-chips">{shelves.map(s=><button key={s.id} className={activeShelf===s.id?'on':''} aria-pressed={activeShelf===s.id} title={`${s.name} — ${s.ids.length} ${tp('objects',s.ids.length)}`} onClick={()=>{setPeek(null);setActiveShelf(s.id);setFocusShelf(prev=>prev===s.id?null:s.id)}}><span>{s.name}</span><b aria-hidden="true">{s.ids.length}</b></button>)}</div>
          <div className="room-tools">
            <button className={`room-tool ${focusActive?'on':''}`} aria-label={focusActive?t('Stop focus timer'):`${t('Focus for')} ${roomConfig.focus.work} ${tp('minutes',roomConfig.focus.work)}`} title={focusActive?t('Stop focus timer'):`${t('Focus for')} ${roomConfig.focus.work} ${tp('minutes',roomConfig.focus.work)}`} onClick={startFocus}><Timer size={16}/></button>
            <button className={`room-tool ${roomList?'on':''}`} aria-label={t('Room as a list')} title={t('Room as a list')} aria-pressed={roomList} onClick={()=>setRoomList(v=>!v)}><List size={16}/></button>
            <button className="room-tool" aria-label={t('How the room works')} title={t('How the room works')} onClick={()=>setTour(true)}><Compass size={16}/></button>
            <button className={`room-tool ${zen?'on':''}`} aria-label={zen?t('Bring the controls back'):t('Just be here')} title={zen?t('Bring the controls back'):t('Just be here')} onClick={()=>setZen(!zen)}>{zen?<Eye size={16}/>:<EyeOff size={16}/>}</button>
            <button className={`room-tool ${sitting?'on':''}`} aria-label={sitting?t('Stand up'):t('Take a seat')} title={sitting?`${t('Stand up')} (S)`:`${t('Take a seat')} (S)`} onClick={()=>{if(!sitting)playCue('chair',cuesOn);setSitting(!sitting)}}><Armchair size={16}/></button>
            <button className="room-tool" aria-label={t('Take a photo')} title={t('Take a photo')} onClick={()=>{setCustomizing(false);setPhoto(true)}}><Camera size={16}/></button>
          </div>
        </div>
        {focusActive&&!photo&&focusUntil!==null&&<FocusPill phase={focusPhase==='work'?'work':'rest'} until={focusUntil} sessions={roomConfig.focus.sessions} onStop={startFocus}/>}
        {windowPeek&&!photo&&<div className="sit-pill"><Eye size={14}/><span>{t('Looking out of the window')}</span><button onClick={()=>setWindowPeek(false)}>{t('Back to the shelves')} <kbd>Esc</kbd></button></div>}
        {zen&&!photo&&!windowPeek&&<button className="wake-pill" aria-label={t('Show the controls')} onClick={()=>setZen(false)}><b>{t('Show the controls')}</b></button>}
        {sitting&&!photo&&<div className="sit-pill"><Armchair size={14}/><span>{t('Taking it all in')}</span><button onClick={()=>setSitting(false)}>{t('Stand up')} <kbd>Esc</kbd></button></div>}
        <RoomTour open={tour} onClose={finishTour} onFinish={finishTour}/>
        {photo&&<div className="photo-tray" role="dialog" aria-label={t('Photo mode')}>
          <div className="photo-tray-text"><b>{t('Photo mode')}</b><span>{currentShelf?.name??t('The room')} · {t(LIGHTS[roomConfig.light].label)}</span></div>
          <button className="add-btn" onClick={takePhoto} disabled={busyPhoto}><Camera size={14}/>{busyPhoto?t('Saving…'):t('Save photo')}</button>
          <button className="outline-btn" onClick={()=>setPhoto(false)}>{t('Done')}</button>
        </div>}
        {panelView.shown&&<div className={`panel-shell ${panelView.leaving?'leaving':''}`} aria-hidden={panelView.leaving||undefined}>
          <Suspense fallback={<div className="room-loading-shelf" aria-hidden="true"/>}><RoomPanel config={roomConfig} setConfig={setRoomConfig} editCase={editCase} setEditCase={setEditCase} cab={cab} patchCab={patchCab} shelves={shelves} items={items} baySlots={baySlots} bayPlans={bayPlans} setBay={setBay} unhoused={unhoused} onClose={()=>setCustomizing(false)} onUndo={()=>{if(undoRoom())notify(t('Stepped back one look'))}} canUndo={canUndoRoom} onExport={exportRoom} onImport={importRoom} onReset={resetRoom}/></Suspense>
        </div>}
      </div>
    </div>}
    {page==='Home'&&<div className={`home-page ${items.length===0?'is-empty':''}`}>{items.length===0&&<FirstRun onAdd={openAdd} onRestore={restoreSample}/>}
      {sample&&items.length>0&&<div className="sample-banner" role="status"><Sparkles size={14} aria-hidden="true"/><span>{t('This is a sample archive — {n} objects to look around. Clear it or make it yours.').replace('{n}',`${items.length} ${tp('objects',items.length)}`)}</span><button className="outline-btn" onClick={startEmpty}>{t('Start empty')}</button><button className="text-link" onClick={()=>setSample(false)}>{t('Keep exploring')}</button></div>}
      <section className="welcome"><div><div className="eyebrow"><span className="eyebrow-line"/> {formatDayHeading(new Date())}</div><h1>{t('A home for')} <em>{t('everything.')}</em></h1><p>{t('A soft place for the stories, worlds and sounds you carry with you.')}</p></div><div className="welcome-note"><Sparkles size={16} aria-hidden="true"/><span>{t('Every collection tells a story.')}</span></div></section>
      <GoalCard items={items} goal={goal} onSave={changeGoal} focusedMinutes={roomConfig.focus.sessions*roomConfig.focus.work}/>
      <Recommendations items={items} onOpen={itemClick}/>
      <div className="section-actions"><RouletteButton items={items} onPick={itemClick} onEmpty={()=>notify(t('Nothing waiting on the shelves right now'))}/></div>
      {ongoing.length>0&&<section className="featured-section continue-section"><div className="section-heading"><div><div className="eyebrow">{t('PICK UP WHERE YOU LEFT OFF')}</div><h2>{t('Still in progress.')}</h2><p>{t('A quiet nudge toward the things you have not finished yet.')}</p></div></div><div className="library-grid">{ongoing.slice(0,6).map(card)}</div></section>}
      <section className="featured-section"><div className="section-heading"><div><div className="eyebrow">{t('01 / THE READING ROOM')}</div><h2>{t('Freshly placed')}</h2><p>{t('A few new chapters, with room left for the rest.')}</p></div><button className="text-link" onClick={()=>openPage('My Shelves')}>{t('Explore all shelves')} <ArrowRight size={14}/></button></div><BookShelf items={heroItems} onOpen={itemClick} decorVariant="plant"/><div className="shelf-caption"><span><BookOpen size={14}/> {t('THE WALNUT BOOKCASE')}</span><span>{t('A LITTLE CORNER OF HOME')} <i/> {t('ROOM FOR MORE')}</span></div></section>
      <section className="display-section">{sectionTitle('A life in frames','Films that found a place on your wall.',()=>openPage('Movies & TV'))}<div className="poster-wall">{cinemaItems.map((i,idx)=><button key={i.id} className={`poster poster-${idx}`} onClick={()=>itemClick(i)}><Cover item={i}/><span className="poster-caption">{i.title}</span></button>)}</div></section>
      <section className="display-section">{sectionTitle('The game cabinet','Other worlds, just a save file away.',()=>openPage('Games'))}<div className="game-row">{gamesItems.map(i=><button key={i.id} className="game-box" onClick={()=>itemClick(i)}><Cover item={i}/><div><b>{i.title}</b><span>{i.creator}</span></div></button>)}</div></section>
      <section className="display-section">{sectionTitle('Manga, spine by spine','A growing archive of ink and imagination.',()=>openPage('Books & Manga'))}<BookShelf items={mangaItems} onOpen={itemClick} compact decorVariant="frame"/><div className="shelf-caption"><span><BookMarked size={14}/> {t('THE MANGA WALL')}</span><span>{String(mangaItems.length).padStart(2,'0')} {tp('volumes', mangaItems.length).toUpperCase()} <i/> {String(new Set(mangaItems.map(i=>i.creator)).size).padStart(2,'0')} {t('SERIES')}</span></div></section>
      <section className="display-section">{sectionTitle('The listening room','Records for every version of you.',()=>openPage('Music'))}<div className="vinyl-row">{musicItems.map((i,idx)=><button className="vinyl-item" key={i.id} onClick={()=>itemClick(i)}><div className={`vinyl-disc disc-${idx}`}><div className="vinyl-label"><Cover item={i}/></div></div><div><b>{i.title}</b><span>{i.creator}</span></div></button>)}</div></section>
      <section className="bottom-grid"><div className="recent-panel"><div className="section-heading"><div><h2>{t('Recently added')}</h2><p>{t('Freshly placed on your shelves.')}</p></div><button className="text-link" onClick={()=>openPage('My Shelves')}>{t('All activity')} <ArrowRight size={14}/></button></div><div className="recent-list">{recent.slice(0,4).map(i=><button key={i.id} onClick={()=>itemClick(i)}><Cover item={i}/><span><b>{i.title}</b><small>{i.kind} · {i.date}</small></span><ChevronRight size={14}/></button>)}</div></div><div className="enjoy-panel"><div className="section-heading"><div><h2>{t('Finished this week')}</h2><p>{t('Little by little.')}</p></div></div>{finishedThisWeek.map(i=><button className="progress-item" key={i.id} onClick={()=>itemClick(i)}><Cover item={i}/><span className="progress-info"><b>{i.title}</b><small>{t('Completed')} · {lastFinished(i)}</small><Check size={14}/></span></button>)}{finishedThisWeek.length===0&&<p className="empty-note">{t('Nothing finished this week yet.')}</p>}</div></section>
    </div>}
    {page==='My Shelves'&&(shelves.length===0?<div className="shelves-page"><div className="empty-state"><Library size={28}/><h3>{t('No shelves yet.')}</h3><p>{t('Create a shelf to give your collection a place to live.')}</p><button className="add-btn" onClick={openNewShelf}><Plus size={14}/> {t('Create your first shelf')}</button></div></div>:<div className="shelves-page"><div className="page-intro"><div className="eyebrow">{t('YOUR PERSONAL ARCHIVE')}</div><h1>{t('Rooms for')} <em>{t('everything.')}</em></h1><p>{t('Each shelf is a little world of its own. Arrange it just the way you like.')}</p></div><div className="shelf-toolbar"><div className="shelf-tabs">{shelves.map(s=><button key={s.id} className={`selected ${activeShelf===s.id?'is-active':''}`} aria-pressed={activeShelf===s.id} onClick={()=>setActiveShelf(s.id)}>{s.name}</button>)}</div><div className="toolbar-right"><button className={`view-toggle ${view==='shelf'?'chosen':''}`} aria-label={t('Shelf view')} aria-pressed={view==='shelf'} onClick={()=>setView('shelf')}><Library size={16}/></button><button className={`view-toggle ${view==='gallery'?'chosen':''}`} aria-label={t('Gallery view')} aria-pressed={view==='gallery'} onClick={()=>setView('gallery')}><LayoutGrid size={16}/></button><button className="outline-btn" onClick={openNewShelf}><Plus size={14}/> {t('New shelf')}</button></div></div><div className="active-shelf-info"><div><span className="eyebrow">{t('COLLECTION')} / {String(shelves.findIndex(s=>s.id===activeShelf)+1).padStart(2,'0')}</span><h2>{currentShelf.name}</h2><p>{subtitleOf(currentShelf.subtitle)}</p></div><div className="shelf-stats"><span><b>{currentShelf.ids.length.toString().padStart(2,'0')}</b> {tp('objects', currentShelf.ids.length).toUpperCase()}</span><button className="icon-btn" aria-label={t('Edit this shelf')} title={t('Edit this shelf')} onClick={()=>openEditShelf(currentShelf)}><SlidersHorizontal size={16}/></button></div></div>
      {view==='shelf'?<div className="large-shelf-wrap"><BookShelf items={currentShelfItems} onOpen={itemClick} onReorder={ids=>setShelves(prev=>prev.map(s=>s.id===currentShelf.id?{...s,ids}:s))} highlight={found} onFill={openFill} decorVariant={shelfDecorFor(currentShelf)}/><div className="shelf-caption"><span><Library size={14}/> {currentShelf.name.toUpperCase()}</span><span>{currentShelf.ids.length?<>{t('DRAG BOOKS TO REARRANGE')} <i/> {currentShelf.ids.length} {tp('objects', currentShelf.ids.length).toUpperCase()}</>:t('AN EMPTY SHELF — ROOM FOR WHAT COMES NEXT')}</span></div></div>:<div className="gallery-grid">{currentShelfItems.map(card)}</div>}{view==='gallery'&&currentShelfItems.length===0&&<div className="empty-state"><Library size={28}/><h3>{t('This shelf is empty.')}</h3><p>{t('Pick objects from your library to fill it.')}</p><button className="add-btn" onClick={openFill}><Plus size={14}/> {t('Choose from your archive')}</button></div>}
      <div className="shelf-edit-row"><span><Sparkles size={14} aria-hidden="true"/> {t('Take it with you — wherever home is next.')}</span><span className="shelf-edit-actions"><button className="text-link" onClick={openFill}><Library size={14}/> {t('Choose from your archive')}</button><button className="text-link" onClick={openAdd}>{t('Add an object')} <Plus size={14}/></button></span></div>
      <div className="all-shelves">{sectionTitle('Your other rooms','A different shelf for every kind of love.')}{shelves.filter(s=>s.id!==activeShelf).map(makeShelf)}</div>
     </div>)}
    {page==='Timeline'&&<div className="library-page"><Suspense fallback={<div className="room-loading-shelf"/>}><Timeline items={items} onOpen={itemClick}/></Suspense></div>}
    {page==='Notes'&&<div className="library-page"><Suspense fallback={<div className="room-loading-shelf"/>}><NotesBoard items={items} onOpen={itemClick}/></Suspense></div>}
    {page==='Search'&&<SearchPage items={items} query={query} onOpen={itemClick} renderCard={card} history={history} onQuery={value=>{onSearch(value);rememberSearch(value)}} onClear={()=>{setQuery('');navigate('Search',{q:'',replace:true})}}/>}
    {page==='About'&&<AboutPage onShortcuts={()=>setShortcuts(true)} count={items.length} version={BUILD.version} buildDate={BUILD.date}/>}
    {page!=='Home'&&page!=='My Shelves'&&page!=='The Room'&&page!=='Timeline'&&page!=='Notes'&&page!=='Search'&&page!=='About'&&<div className="library-page"><div className="page-intro"><div className="eyebrow">{t('THE ARCHIVE')} / {t(page).toUpperCase()}</div><h1>{t(introFor(page,kindFilter).title)}</h1><p>{t(introFor(page,kindFilter).sub)}</p></div>
     {page==='Statistics'?<div className="stats-page"><div className="stats-grid">{[['TOTAL OBJECTS',items.length,'objects kept'],['BOOKS READ',items.filter(i=>i.kind==='Book'&&i.status==='Completed').length,'books completed'],['MANGA VOLUMES',items.filter(i=>i.kind==='Manga').length,'volumes kept'],['MOVIES WATCHED',items.filter(i=>i.kind==='Movie'&&i.status==='Completed').length,'films completed'],['GAMES COMPLETED',items.filter(i=>i.kind==='Game'&&i.status==='Completed').length,'games completed'],['AVG. RATING',(items.filter(i=>i.rating).reduce((a,b)=>a+b.rating,0)/(items.filter(i=>i.rating).length||1)).toFixed(1),'across rated objects'],['NOTES KEPT',noteTotals.notes,'lines saved'],['SERIES',seriesTotals.series,'runs started']].map(([label,value,caption])=><div className="stat-card" key={label as string}><span>{t(label as string)}</span><b>{value}</b><small>{t(caption as string)}</small></div>)}</div>
      <YearReview items={items} focusMinutes={focusMinutes(focusLog)}/>
      <div className="activity-card"><div className="section-heading"><div><h2>{t('How you rate things')}</h2><p>{t('Every star you have given, counted.')}</p></div><span className="year-pill">{ratedCount} {t('RATED')}</span></div><div className="bar-list">{ratingRows.map(r=><div className="bar-row" key={r.n}><span>{r.n} &#9733;</span><div><i style={{width:`${Math.round(r.count/maxRating*100)}%`}}/></div><b>{r.count}</b></div>)}</div></div>
      <div className="genre-card"><h2>{t('Your favourite genres')}</h2>{genreRows.length>0?genreRows.map(([name,count])=><div className="genre-row" key={name}><span>{name}</span><div><i style={{width:`${Math.round(count/maxGenre*100)}%`}}/></div><b>{count}</b></div>):<p className="empty-note">{t('No genres recorded yet — add one when you edit an item.')}</p>}</div>
      <div className="genre-card"><h2>{t('What you collect')}</h2>{kindRows.map(([name,count])=><div className="genre-row" key={name}><span>{t(name)}</span><div><i style={{width:`${Math.round(count/maxKind*100)}%`}}/></div><b>{count}</b></div>)}</div><div className="genre-card"><h2>{t('Labels you reach for')}</h2>{labelTotals.length>0?<div className="tag-cloud">{labelTotals.slice(0,24).map(([tag,count])=><span key={tag} style={{fontSize:`${10+Math.round(count/maxTag*9)}px`}} title={`${count} ${tp('objects',count)}`}>{tag}</span>)}</div>:<p className="empty-note">{t('No tags yet — add a few when you edit an object, and they will gather here.')}</p>}</div>
      </div>:page==='Smart lists'?<div className="collection-wrap"><div className="collection-grid">{collections.map(c=><button className={`collection-card ${openCollection===c.id?'on':''}`} key={c.id} onClick={()=>{setOpenCollection(prev=>prev===c.id?null:c.id);window.setTimeout(()=>document.querySelector('.collection-items')?.scrollIntoView({behavior:'smooth',block:'nearest'}),60)}}><div className="collection-collage">{c.items.slice(0,4).map(it=><Cover key={it.id} item={it}/>)}</div><h3>{t(c.title)}</h3><p>{t(c.desc)}</p><span>{c.items.length} {tp('objects', c.items.length).toUpperCase()} <ArrowRight size={14}/></span></button>)}</div>{(()=>{const picked=collections.find(c=>c.id===openCollection);return picked?<div className="collection-items"><div className="section-heading"><div><h2>{t(picked.title)}</h2><p>{t(picked.desc)}</p></div><span className="year-pill">{picked.items.length} {tp('objects', picked.items.length).toUpperCase()}</span></div><div className="collection-list">{picked.items.map(it=><button className="collection-item" key={it.id} onClick={()=>setSelected(it)}><Cover item={it}/><div><b>{it.title}</b><small>{it.creator} · {it.year}</small></div></button>)}</div></div>:null})()}<Suspense fallback={<div className="room-loading-shelf"/>}><SeriesBoard items={items} onOpen={volume=>setSelected(volume)}/></Suspense><Challenges items={items} challenges={challenges} onChange={updateChallenges}/><WishlistPanel wishes={wishlist} onRemove={id=>{const next=wishlist.filter(w=>w.id!==id);setWishlist(next);saveWishlist(next)}} onPick={wish=>{const found=items.find(i=>i.id===wish.id);if(found)itemClick(found);else notify(`${t('A good pick')}: ${wish.title}`)}} onEmpty={()=>notify(t('Nothing on the wishlist yet — open anything and add it.'))}/></div>
      :page==='Settings'?<Suspense fallback={<div className="settings-card" aria-busy="true"/>}><SettingsPage t={t} theme={theme} setTheme={setTheme} lang={lang} setLang={setLang} scale={scale} setScale={setScale} items={items} shelves={shelves} roomConfig={roomConfig} focusSessions={roomConfig.focus.sessions} backup={backup} exportArchive={exportArchive} exportCsv={exportCsv} exportReadings={exportReadings} exportGoodreads={exportGoodreads} exportLetterboxd={exportLetterboxd} shareList={shareList} importArchive={importArchive} restoreSample={restoreSample} snapshotAt={snapshotAt} snapshots={snapshots} applySnapshot={applySnapshot} restoreSnapshot={restoreSnapshot} replayOnboarding={replayOnboarding} replayTour={replayTour} isbnBatch={isbnBatch} setIsbnBatch={setIsbnBatch} addIsbnStubs={addIsbnStubs} trash={trash} restoreRemoved={restoreRemoved} emptyTrash={emptyTrash} goal={goal} changeGoal={changeGoal} handleImport={handleImport} a11y={a11y} setA11y={setA11y} profiles={profiles} saveProfile={saveProfile} loadProfile={loadProfile} removeProfile={removeProfile} roomLooks={roomLooks} saveRoomLook={saveRoomLook} applyRoomLook={applyRoomLook} removeRoomLook={removeRoomLook} applyArchive={applyArchive} installPrompt={installPrompt} setInstallPrompt={setInstallPrompt} setShowDiagnostics={setShowDiagnostics} askClearLocal={askClearLocal}/></Suspense>
      :<>
        <div className="library-controls">
          <div className="filter-pills">{SECTIONS.map(k=><button key={k.value} className={(kindFilter===k.value||(k.value!=='All'&&sectionOfKind(kindFilter)===k.value))?'on':''} aria-pressed={kindFilter===k.value} onClick={()=>{setKindFilter(k.value);setShowAll(false);navigate('Library',{kind:k.value,replace:true})}}>{t(k.label)}</button>)}</div>
          {SUBKINDS[sectionOfKind(kindFilter)]&&<div className="filter-pills sub-pills">{SUBKINDS[sectionOfKind(kindFilter)].map(k=><button key={k.value} className={kindFilter===k.value?'on':''} aria-pressed={kindFilter===k.value} onClick={()=>{setKindFilter(k.value);setShowAll(false);navigate('Library',{kind:k.value,replace:true})}}>{t(k.label)}</button>)}</div>}
          <div className="library-tools">
            <button className={`stars-toggle ${starsOnly?'on':''}`} aria-pressed={starsOnly} onClick={()=>setStarsOnly(v=>!v)}><Star size={14} fill={starsOnly?'currentColor':'none'}/> {t('Rated 5★')}</button>
            <label className="sort-select"><ArrowDownUp size={14}/><select value={sort} aria-label={t('Sort by')} onChange={e=>setSort(e.target.value)}>{SORTS.map(o=><option key={o} value={o}>{t(o)}</option>)}</select></label>
            <button className={`outline-btn select-toggle ${selecting?'on':''}`} aria-pressed={selecting} onClick={()=>{setSelecting(v=>!v);setPicked(new Set())}}>{selecting?<CheckSquare size={14}/>:<Square size={14}/>} {selecting?t('Done'):t('Select')}</button>
            <button className="outline-btn filters-toggle" aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(v=>!v)}><ListFilter size={14}/> {t('Filters')}{activeFilters?` (${activeFilters})`:''}</button>
            <div className="view-presets">
              <select aria-label={t('Saved views')} value="" onChange={e=>{if(e.target.value)applyView(e.target.value);e.target.value=''}}>
                <option value="">{t('Saved views')}</option>{views.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
              <input aria-label={t('View name')} placeholder={t('View name')} value={viewName} onChange={e=>setViewName(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')saveCurrentView()}}/>
              <button className="text-link" onClick={saveCurrentView}>{t('Save this view')}</button>
              {views.length>0&&<button className="text-link" onClick={()=>{const last=views[views.length-1];deleteView(last.id)}}>{t('Remove last view')}</button>}
            </div>
          </div>
        </div>
        <div className={`library-filters ${filtersOpen?'open':''}`}>
          <div className="status-filters" role="group" aria-label={t('Filter by status')}><button className={statusFilter==='All'?'on':''} aria-pressed={statusFilter==='All'} onClick={()=>setStatusFilter('All')}>{t('Everything')}<b aria-hidden="true">{scope.length}</b></button>{STATUS_GROUPS.filter(g=>statusCounts[g.id]>0).map(g=><button key={g.id} className={statusFilter===g.id?'on':''} aria-pressed={statusFilter===g.id} title={t(g.hint)} onClick={()=>setStatusFilter(statusFilter===g.id?'All':g.id)}>{t(g.label)}<b aria-hidden="true">{statusCounts[g.id]}</b></button>)}</div>
          {tagChips.length>0&&<div className="tag-filters"><span>{t('TAGS')}</span>{tagChips.map(tag=><button key={tag} className={`on ${tagFilter===tag?'is-active':''}`} aria-pressed={tagFilter===tag} onClick={()=>setTagFilter(tagFilter===tag?'All':tag)}>{tag}</button>)}{tagFilter!=='All'&&<button className="tag-clear" onClick={()=>setTagFilter('All')}>{t('Clear')}</button>}</div>}
          <div className="filter-selects"><label>{t('Year')}<select aria-label={t('Filter by year')} value={yearFilter} onChange={e=>setYearFilter(e.target.value)}><option value="All">{t('Any year')}</option>{yearChips.map(y=><option key={y}>{y}</option>)}</select></label><label>{t('Genre')}<select aria-label={t('Filter by genre')} value={genreFilter} onChange={e=>setGenreFilter(e.target.value)}><option value="All">{t('Any genre')}</option>{genreChips.map(g=><option key={g}>{g}</option>)}</select></label><label>{t('Shelf')}<select aria-label={t('Filter by shelf')} value={shelfFilter} onChange={e=>setShelfFilter(e.target.value)}><option value="All">{t('Any shelf')}</option>{shelves.map(sh=><option key={sh.id} value={sh.id}>{sh.name}</option>)}</select></label>{(yearFilter!=='All'||genreFilter!=='All'||shelfFilter!=='All')&&<button className="text-link" onClick={()=>{setYearFilter('All');setGenreFilter('All');setShelfFilter('All')}}>{t('Clear all')}</button>}</div>
        </div>
        {pageItems.length>0&&<div className="library-count"><span>{t('Showing')} {Math.min(shownCards,pageItems.length)} {t('of')} {pageItems.length}</span>{shownCards<pageItems.length&&<button className="text-link" onClick={()=>setShowAll(true)}>{t('Show all')}</button>}{selecting&&<button className="text-link" onClick={()=>setPicked(new Set(pageItems.map(i=>i.id)))}>{t('Select all')} {pageItems.length}</button>}</div>}
        <div className="library-grid" ref={cardWindow.gridRef} onKeyDown={gridArrow}>
          {cardWindow.top>0&&<div className="card-window-pad" style={{height:cardWindow.top}} aria-hidden="true"/>}
          {pageItems.slice(cardWindow.start,cardWindow.end).map(card)}
          {cardWindow.bottom>0&&<div className="card-window-pad" style={{height:cardWindow.bottom}} aria-hidden="true"/>}
        </div>
        {shownCards<pageItems.length&&<div className="load-more" ref={cardSentinel}><span>{t('Loading more…')}</span></div>}
        {selecting&&picked.size>0&&<div className="bulk-bar" role="region" aria-label={t('Bulk actions')}>
          <span className="bulk-count">{picked.size} {t('selected')}</span>
          <select aria-label={t('Set status')} value="" onChange={e=>{if(e.target.value)bulkPatch({status:e.target.value});e.target.value=''}}><option value="">{t('Set status…')}</option>{['Want to read','Reading','Completed','Dropped','Want to watch','Watching','Playing','Backlog','In rotation'].map(s=><option key={s} value={s}>{t(s)}</option>)}</select>
          <select aria-label={t('Add to shelf')} value="" onChange={e=>{bulkShelf(e.target.value);e.target.value=''}}><option value="">{t('Add to shelf…')}</option>{shelves.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>
          <input className="bulk-tag" aria-label={t('New tag')} placeholder={t('Tag…')} value={tagDraft} onChange={e=>setTagDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')bulkTag()}}/>
          <button className="outline-btn" onClick={bulkTag}>{t('Tag')}</button>
          <button className="outline-btn" onClick={bulkRemove}>{t('Remove')}</button>
          <button className="outline-btn" onClick={()=>setPicked(new Set())}>{t('Clear')}</button>
        </div>}
        {pageItems.length===0&&<div className="empty-state">{starsOnly?<Star size={28}/>:<BookOpen size={28}/>}<h3>{starsOnly?t('Nothing rated five stars yet.'):kindFilter!=='All'?t('Nothing in this category yet.'):t('Nothing here yet.')}</h3><p>{starsOnly?t('Rate something five stars and it will gather here.'):t('Try another category, add something new, or bring back the sample archive.')}</p><div className="empty-state-actions">{starsOnly&&<button className="outline-btn" onClick={()=>setStarsOnly(false)}>{t('Show all items')}</button>}{kindFilter!=='All'&&<button className="outline-btn" onClick={()=>{setKindFilter('All');setStatusFilter('All');navigate('Library',{kind:'All',replace:true})}}>{t('Show all items')}</button>}<button className="add-btn" onClick={openAdd}><Plus size={14}/> {t('Add to archive')}</button><button className="outline-btn" onClick={restoreSample}><RotateCcw size={14}/> {t('Restore sample')}</button></div></div>}
        </>}
    </div>}
   </div>
  </main>
  {openItem&&<div className={`detail-backdrop ${page==='The Room'?'side-card':''} ${detailView.leaving?'leaving':''}`} aria-hidden={detailView.leaving||undefined} onClick={()=>setSelected(null)}><div ref={detailRef} role="dialog" aria-modal={page==='The Room'?undefined:true} aria-label={openItem.title} className={`detail-modal ${page==='The Room'?'room-card':''}`} onClick={e=>e.stopPropagation()}><button className="close-btn" aria-label={t('Close')} onClick={()=>setSelected(null)}><X size={20}/></button><div className="detail-art"><Cover item={openItem} full/><div className="detail-art-shade"/></div><div className="detail-content"><div className="eyebrow">{t(openItem.kind).toUpperCase()} / {yearOf(openItem)}</div><h2>{openItem.title}</h2><p className="detail-creator">{creatorOf(openItem)}</p><Stars value={openItem.rating}/><p className="detail-description">{openItem.detail}</p><div className="detail-tags"><span>{genreOf(openItem)}</span><span>{t(openItem.status)}</span></div><TagEditor tags={openItem.tags} library={items} onChange={next=>patchItem({tags:next})}/><SeriesLinks item={openItem} items={items} onOpen={volume=>setSelectedId(volume.id)}/>{(openItem.progress!==undefined||pagesProgress(openItem.pages))&&<Progress item={openItem} onChange={patch=>{
   /* the page count in the archive follows the slider too, so the two never drift apart */
   const counted=pagesProgress(openItem.pages)
   if(patch.progress!==undefined&&counted&&openItem.pages){
     const page=pageFromProgress(patch.progress,counted.total)
     patchItem({...patch,pages:openItem.pages.replace(/\d+/,String(page))})
   } else patchItem(patch)
 }}/>}<Readings item={openItem} onChange={next=>setItems(prev=>prev.map(entry=>entry.id===next.id?next:entry))} notify={notify}/><NotesPanel notes={openItem.notes} onChange={next=>patchItem({notes:next})} items={items} onOpen={item=>setSelectedId(item.id)}/><DetailFacts item={openItem} shelf={shelfOf(openItem.id)?.name}/>{statusLog(openItem).length>0&&<div className="status-history"><span className="eyebrow">{t('STATUS HISTORY')}</span>{statusLog(openItem).slice(-5).reverse().map((entry,idx)=><div key={`${entry.at}-${idx}`}><b>{t(entry.status)}</b><span>{new Date(entry.at).toLocaleDateString()}</span></div>)}</div>}<div className="quick-actions"><button className="outline-btn" onClick={()=>toggleWishItem(openItem)}>{wishlist.some(w=>w.id===openItem.id)?t('In the wishlist'):t('Add to wishlist')}</button><button className="outline-btn" onClick={()=>bumpProgress(openItem,10)}>{t('+10 pages')}</button><button className="outline-btn" onClick={()=>bumpProgress(openItem,100-(openItem.progress??0))}>{t('Mark finished')}</button></div><div className="detail-actions">{openItem.media?.length?<button className="add-btn media-open-btn" onClick={()=>setViewerId(openItem.id)}><Play size={14}/> {t(viewerActionLabel(viewerModeFor(openItem.media)))}</button>:null}{openItem.media?.length&&viewerModeFor(openItem.media)==='audio'?<button className="outline-btn" onClick={()=>openRoomPlayer(openItem)}><Disc3 size={14}/> {t('Listen in the room')}</button>:null}<button className="outline-btn find-btn" onClick={()=>findOnShelf(openItem)}><Armchair size={14}/> {t('Find on the shelf')}</button><button className="outline-btn" onClick={()=>showOnShelf(openItem)}><Library size={14}/> {shelfOf(openItem.id)?t('Show on My Shelves'):`${t('Add to')} ${shelves[0]?.name??t('a shelf')}`}</button><button className="outline-btn" onClick={()=>startEdit(openItem)}><Pencil size={14}/> {t('Edit details')}</button><button className="danger-btn" onClick={()=>removeItem(openItem.id)}><Trash2 size={14}/> {t('Remove')}</button></div></div></div></div>}
  {viewerItem&&<Suspense fallback={null}><MediaViewer item={viewerItem} onClose={()=>setViewerId(null)} onListenInRoom={()=>openRoomPlayer(viewerItem)} onProgress={percent=>{setItems(prev=>prev.map(i=>i.id===viewerItem.id?{...i,progress:Math.max(0,Math.min(100,Math.round(percent)))}:i))}}/></Suspense>}
  {sheet==='shelf'||sheet==='fill'?<SheetModal sheet={sheet} leaving={modalView.leaving} formRef={formRef} onClose={()=>setModal(null)} shelfEdit={shelfEdit} shelfName={newShelfName} onShelfName={setNewShelfName} shelfDesc={shelfDesc} onShelfDesc={setShelfDesc} onSaveShelf={saveShelf} pickQuery={pickQuery} onPickQuery={setPickQuery} currentShelf={currentShelf} pickMatches={pickMatches} onToggleOnShelf={toggleOnShelf} items={items}/>:sheet?<Suspense fallback={null}><ItemSheet key={`${sheet}-${sheetInitial.id??'new'}`} sheet={sheet} initial={sheetInitial} leaving={modalView.leaving} formRef={formRef} onClose={()=>setModal(null)} items={items} scanSupported={scanSupported} onSave={saveItem} onOpenDupe={item=>{setModal(null);setSelected(item)}} notify={(text,tone)=>notify(text,undefined,tone??'info')}/></Suspense>:null}
  {!online&&<div className="offline-pill" role="status">{t('Offline — covers come from the cache, the archive works as usual')}</div>}
  {showDiagnostics&&<div className="modal-backdrop" onClick={()=>setShowDiagnostics(false)}><div role="dialog" aria-modal="true" aria-label={t('Diagnostics')} className="form-modal diagnostics-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h2>{t('Diagnostics')}</h2><button className="close-btn" aria-label={t('Close')} onClick={()=>setShowDiagnostics(false)}><X size={20}/></button></div><pre>{JSON.stringify(diagnosticsPayload(true),null,2)}</pre><button className="outline-btn" onClick={copyDiagnostics}>{t('Copy diagnostics')}</button></div></div>}
  {toasts.length>0&&<div className="toast-stack">{toasts.map(entry=><div key={entry.id} className={`toast ${entry.tone==='error'?'is-error':''}`} role={entry.tone==='error'?'alert':'status'}>{entry.tone==='error'?<AlertTriangle size={16} aria-hidden="true"/>:<Check size={16}/>}<span>{entry.text}</span>{entry.action&&<button className="toast-action" onClick={()=>runToast(entry)}>{entry.action.label}</button>}</div>)}</div>}
  <Confirm spec={confirm} onCancel={()=>setConfirm(null)}/>
  <Shortcuts open={shortcuts} onClose={()=>setShortcuts(false)}/>
  <CommandPalette open={palette} commands={commands} onClose={()=>setPalette(false)}/>
  {mobile&&<MobileNav page={page} onGo={openPage}/>}
  <Onboarding open={onboarding} sample={sample&&items.length>0} onClose={finishOnboarding} onFinish={finishOnboarding} onAdd={()=>{finishOnboarding();openAdd()}} onImport={()=>{finishOnboarding();openPage('Settings');window.setTimeout(()=>{document.getElementById('bring-a-shelf')?.scrollIntoView({block:'center'});document.querySelector<HTMLInputElement>('#bring-a-shelf input[type=file]')?.focus()},80)}} onBackup={()=>{exportArchive()}} onGoal={()=>{finishOnboarding();openPage('Home');window.setTimeout(()=>document.getElementById('reading-goal')?.scrollIntoView({block:'center'}),80)}}/>
  <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{toasts[toasts.length-1]?.text??''}</div>
 </div>
}
export default function App(){return <AppBoundary><AppInner/></AppBoundary>}
