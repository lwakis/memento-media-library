import { Fragment, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Plus, RotateCcw, Star } from 'lucide-react'
import type { Item, Shelf } from '../types'
import { coverFallback } from '../data/collection'
import { localSpine } from '../lib/coverFallback'
import { needsLiteImages } from '../lib/device'
import { t } from '../lib/i18n'
import { creatorOf } from '../lib/display'

/** Small covers for shelves: Open Library and TMDB both expose a thumb variant. */
export function coverThumb(url?: string): string {
  if (!url) return coverFallback
  return url
    .replace(/-L\.jpg(\?|$)/, '-M.jpg$1')
    .replace(/\/t\/p\/w500\//, '/t/p/w185/')
}

export function Cover({item,className='',full=false}:{item:Item;className?:string;full?:boolean}) {
 const [bad,setBad]=useState(false)
 /* shelves show small covers; only the detail view needs the full image, and Save-Data always gets the thumb */
 const src = bad || !item.cover ? localSpine(item.title,item.spine||item.color||'#6d5438') : (full && !needsLiteImages() ? item.cover : coverThumb(item.cover))
 return <img className={`cover-image ${className}`} src={src} onError={()=>setBad(true)} alt={`${item.title} — ${t('cover')}`} loading="lazy" decoding="async" />
}
export function Stars({value}:{value:number}) { return <span className="stars">{[1,2,3,4,5].map(n=><Star key={n} size={12} fill={n<=value?'currentColor':'none'} />)}</span> }
export function FirstRun({onAdd,onRestore}:{onAdd:()=>void;onRestore:()=>void}) {
 return <div className="first-run"><div className="first-run-spines" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div><div className="eyebrow">{t('WELCOME TO MEMENTO')}</div><h1>{t('A room for the things')} <em>{t('you love.')}</em></h1><p>{t('Your archive is empty. Add the first book, film, game or record — or begin with the sample archive and make it yours.')}</p><div className="first-run-actions"><button className="add-btn" onClick={onAdd}><Plus size={16}/> {t('Add your first object')}</button><button className="outline-btn" onClick={onRestore}><RotateCcw size={14}/> {t('Restore sample')}</button></div><small>{t('Everything stays in this browser. Nothing is uploaded.')}</small></div>
}
export type DecorVariant = 'plant' | 'frame' | 'candle' | 'stack'
const DECOR_BY_SHELF: Record<string, DecorVariant> = { bookshelf: 'plant', 'manga-shelf': 'frame', cinema: 'frame', games: 'candle', music: 'stack' }
export const shelfDecorFor = (s: Shelf): DecorVariant => DECOR_BY_SHELF[s.id] ?? (['plant', 'frame', 'candle', 'stack'] as const)[s.id.length % 4]
const TRAILING_DECOR: Record<DecorVariant, DecorVariant> = { plant: 'frame', frame: 'plant', candle: 'stack', stack: 'candle' }
function ShelfDecor({variant,item}:{variant:DecorVariant;item?:Item}) {
 if(variant==='plant') return <div className="decor decor-plant" aria-hidden="true"><span className="plant-leaf leaf-a"/><span className="plant-leaf leaf-b"/><span className="plant-leaf leaf-c"/><span className="plant-leaf leaf-d"/><span className="plant-pot"/></div>
 if(variant==='frame') return <div className="decor decor-frame" aria-hidden="true"><div className="frame-mat">{item&&<Cover item={item}/>}</div></div>
 if(variant==='candle') return <div className="decor decor-candle" aria-hidden="true"><span className="candle-flame"/><span className="candle-wax"/><span className="candle-holder"/></div>
 return <div className="decor decor-stack" aria-hidden="true"><i/><i/><i/></div>
}
export function BookShelf({items,onOpen,compact=false,onReorder,highlight=null,onFill,decorVariant}:{items:Item[];onOpen:(i:Item)=>void;compact?:boolean;onReorder?:(ids:string[])=>void;highlight?:string|null;onFill?:()=>void;decorVariant?:DecorVariant}) {
 const moveBook=(from:string,to:string)=>{if(!onReorder||from===to)return;const next=items.map(i=>i.id);const a=next.indexOf(from),b=next.indexOf(to);if(a<0||b<0)return;next.splice(a,1);next.splice(b,0,from);onReorder(next)}
 /* Touch devices have no HTML5 drag: long-press picks a book, arrows move it. */
 const [pickedId,setPickedId]=useState<string|null>(null)
 const hold=useRef<number|undefined>(undefined)
 const pickedIndex=pickedId?items.findIndex(i=>i.id===pickedId):-1
 const shift=(delta:number)=>{if(pickedIndex<0)return;const to=pickedIndex+delta;if(to<0||to>=items.length)return;moveBook(pickedId!,items[to].id);setPickedId(items[to].id)}
 const beginHold=(id:string)=>{hold.current=window.setTimeout(()=>setPickedId(id),450)}
 const endHold=()=>window.clearTimeout(hold.current)
 const heights=compact?[138,124,146,130,141,128,136,142,132]:[178,160,190,168,184,154,172,164,186]
 const widths=compact?[45,41,48,43,46,42,44,47,43]:[45,41,47,43,46,42,44,45,43]
 const kind=items[0]?.kind
 const decor: DecorVariant = decorVariant ?? (kind==='Movie'||kind==='TV Series'?'frame':kind==='Game'?'candle':kind==='Music Album'?'stack':'plant')
 return <div className={`physical-shelf ${compact?'compact':''}`}>
   <div className="shelf-backlight" />
   {pickedId&&onReorder&&<div className="touch-reorder" role="toolbar" aria-label={t('Reorder on touch')}>
     <span>{t('Move')}: {items[pickedIndex]?.title}</span>
     <button aria-label={t('Move left')} onClick={()=>shift(-1)} disabled={pickedIndex<=0}><ArrowLeft size={16}/></button>
     <button aria-label={t('Move right')} onClick={()=>shift(1)} disabled={pickedIndex>=items.length-1}><ArrowRight size={16}/></button>
     <button aria-label={t('Done reordering')} onClick={()=>setPickedId(null)}>✓</button>
   </div>}
   <div className="books-row">
     {items.length===0&&<div className="empty-shelf-note"><span>{t('A quiet shelf, waiting for its first story.')}</span>{onFill&&<button className="shelf-fill-btn" onClick={onFill}><Plus size={14}/> {t('Choose from your archive')}</button>}</div>}
     {items.map((item,index)=><Fragment key={item.id}>
       <button draggable={!!onReorder} onDragStart={e=>e.dataTransfer.setData('text/plain',item.id)} onDragOver={e=>{if(onReorder)e.preventDefault()}} onDrop={e=>{e.preventDefault();moveBook(e.dataTransfer.getData('text/plain'),item.id)}} onPointerDown={e=>{if(e.pointerType==='touch'&&onReorder)beginHold(item.id)}} onPointerUp={endHold} onPointerLeave={endHold} onPointerCancel={endHold} className={`book-object ${item.id===highlight?'is-found':''} ${item.id===pickedId?'is-picked':''}`} ref={item.id===highlight?(el)=>{if(el)setTimeout(()=>el.scrollIntoView({block:'nearest',inline:'center',behavior:'smooth'}),90)}:undefined} style={{'--book-color':item.spine,'--book-height':`${heights[index%heights.length]}px`,'--book-width':`${widths[index%widths.length]}px`,'--lean':index%5===2?'-3deg':index%5===4?'2deg':'0deg'} as React.CSSProperties} onClick={()=>onOpen(item)} title={onReorder?`${item.title} — ${t('drag to rearrange')}`:item.title}>
         <span className="book-cover"><Cover item={item}/></span>
         <span className="book-spine"><span className="spine-title">{item.title}</span>{item.rating>=5&&<span className="spine-star">✦</span>}<span className="spine-author">{creatorOf(item)}</span></span>
         <span className="book-edge"/>
       </button>
       {(index===1||index===4)&&index<items.length-1&&<span className="breathing-space" aria-hidden="true"/>}
     </Fragment>)}
     {items.length>0&&<>
       <ShelfDecor variant={decor} item={items[0]}/>
       {!compact&&<div className="decor-trailing"><ShelfDecor variant={TRAILING_DECOR[decor]} item={items[1]||items[0]}/></div>}
       <div className="reserved-slot" title={t('Room for whatever you find next')}><span className="reserved-book"/><span className="reserved-text">{t('saved for')}<br/>{t('the next one')}</span></div>
     </>}
   </div>
   <div className="wood-plank"><span className="wood-grain" /></div>
   <div className="shelf-shadow"/>
 </div>
}
