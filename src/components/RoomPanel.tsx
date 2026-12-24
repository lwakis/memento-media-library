import { Fragment, useState, type ChangeEvent } from 'react'
import './RoomPanel.css'
import { Coffee, Download, Flame, Moon, Move, RotateCcw, Sun, Timer, Undo2, Upload, Wind, X } from 'lucide-react'
import type { Item, Shelf } from '../types'
import { t, tp } from '../lib/i18n'
import {
  BOARDS, BOOK_SHAPES, DRINKS, FACE_OUT_COUNTS, FIGURE_LABELS, FIGURE_VARIANTS, FINISHES, LIGHTS, MAX_COMPARTMENTS, ORDERS, PRESETS, PROPS,
  SHELF_GLOW, SHELF_PLANS, SHELF_SETS, SIDE_ART, SMALL_ITEM_KEYS, SMALL_ITEMS, STACKS, STYLES, WALLS, hourFor, moodForHour, normalizeRoom, seasonFor,
  type BoardTone, type BookOrder, type BookShape, type Cabinet, type CabinetStyle, type Drink, type FigureChoice, type RoomConfig,
  type SeasonChoice, type ShelfGlow, type ShelfKind, type SideArt, type SideProp, type StackMode,
} from '../room/config'

type Tab = 'case' | 'room' | 'shelves' | 'rituals'

const TABS: { id: Tab; label: string; hint: string }[] = [
  { id: 'case', label: 'The bookcase', hint: 'Presets, style, colour, height' },
  { id: 'room', label: 'The room', hint: 'Walls, light, furniture' },
  { id: 'shelves', label: 'The shelves', hint: 'What stands where' },
  { id: 'rituals', label: 'The rituals', hint: 'Shelf light, the cup, paw prints, focus' },
]

type Props = {
  config: RoomConfig
  setConfig: (next: RoomConfig) => void
  editCase: 0 | 1
  setEditCase: (n: 0 | 1) => void
  cab: Cabinet
  patchCab: (patch: Partial<Cabinet>) => void
  shelves: Shelf[]
  items: Item[]
  baySlots: string[]
  bayPlans: ShelfKind[]
  setBay: (i: number, value: string) => void
  unhoused: Shelf[]
  onClose: () => void
  onUndo: () => void
  canUndo: boolean
  onExport: () => void
  onImport: (e: ChangeEvent<HTMLInputElement>) => void
  onReset: () => void
}

/**
 * The customiser used to be one 15-section scroll, so finding "wall colour" meant
 * hunting through everything above it. It is now three tabs with a fixed head,
 * fixed tab bar and a body that is the only thing that scrolls.
 */
export function RoomPanel({
  config, setConfig, editCase, setEditCase, cab, patchCab, shelves, items,
  baySlots, bayPlans, setBay, unhoused, onClose, onUndo, canUndo, onExport, onImport, onReset,
}: Props) {
  const [tab, setTab] = useState<Tab>('case')
  const [atmosphere, setAtmosphere] = useState(false)
  const active = TABS.find(t => t.id === tab)!
  /* every bay in the case, top shelf first, named the way the rows below are */
  const displayBays = [0, 1].slice(0, config.cabinets).flatMap((c) => {
    const count = (c === 0 ? config.caseA : config.caseB).compartments
    return Array.from({ length: count }, (_, k) => count - 1 - k).map((shelf) => ({
      i: c * MAX_COMPARTMENTS + shelf,
      label: `${config.cabinets === 2 ? (c === 0 ? 'L' : 'R') : ''}${shelf + 1}`,
    }))
  })

  return (
    <div className="customize-panel" role="dialog" aria-label={t('Make it yours')}>
      <div className="panel-head">
        <div>
          <div className="eyebrow">{t('MAKE IT YOURS')}</div>
          <h3>{t('The room')}</h3>
        </div>
        <div className="panel-head-actions">
          <button
            className="panel-icon-btn"
            aria-label={t('Undo the last change')}
            title={t('Undo (⌘Z)')}
            disabled={!canUndo}
            onClick={onUndo}
          >
            <Undo2 size={16} />
          </button>
          <button className="close-btn" aria-label={t('Close')} onClick={onClose}><X size={16} /></button>
        </div>
      </div>

      <button className={`atmosphere-toggle ${atmosphere?'on':''}`} aria-pressed={atmosphere} onClick={()=>{setAtmosphere(v=>{if(v&&tab==='rituals')setTab('case');return !v})}}><Coffee size={14}/> {atmosphere?t('Hide the rituals'):t('Atmosphere mode')}</button>
      <div className="panel-tabs" role="tablist" aria-label={t('Room settings')}>
        {TABS.filter(entry => atmosphere || entry.id !== 'rituals').map(entry => (
          <button
            key={entry.id}
            role="tab"
            id={`room-tab-${entry.id}`}
            aria-selected={tab === entry.id}
            aria-controls={`room-panel-${entry.id}`}
            tabIndex={tab === entry.id ? 0 : -1}
            className={tab === entry.id ? 'on' : ''}
            onClick={() => setTab(entry.id)}
          >
            {t(entry.label)}
          </button>
        ))}
      </div>

      <div className="panel-body" role="tabpanel" id={`room-panel-${tab}`} aria-labelledby={`room-tab-${tab}`}>
        <p className="panel-tab-hint">{t(active.hint)}</p>

        {tab === 'case' && <>
          <div className="panel-section">
            <span className="panel-label">{t('START FROM A PRESET')}</span>
            <div className="preset-grid">
              {PRESETS.map(p => (
                <button key={p.id} className="preset-card" onClick={() => { setConfig(normalizeRoom(p.config)); setEditCase(0) }}>
                  <b>{t(p.label)}</b><small>{t(p.note)}</small>
                </button>
              ))}
            </div>
          </div>

          <div className="panel-section">
            <span className="panel-label">{t('HOW MANY BOOKCASES')}</span>
            <div className="segmented two">
              <button className={config.cabinets === 1 ? 'on' : ''} onClick={() => { setConfig({ ...config, cabinets: 1 }); setEditCase(0) }}>{t('One bookcase')}</button>
              <button className={config.cabinets === 2 ? 'on' : ''} onClick={() => setConfig({ ...config, cabinets: 2 })}>{t('Two bookcases')}</button>
            </div>
            <small className="panel-value">{config.cabinets === 2 ? t('Two bookcases side by side, each set up on its own.') : t('Everything shares one bookcase.')}</small>
          </div>

          {config.cabinets === 2 && <div className="panel-section">
            <span className="panel-label">{t('EDITING')}</span>
            <div className="segmented two">
              <button className={editCase === 0 ? 'on' : ''} onClick={() => setEditCase(0)}>{t('Left bookcase')}</button>
              <button className={editCase === 1 ? 'on' : ''} onClick={() => setEditCase(1)}>{t('Right bookcase')}</button>
            </div>
            <small className="panel-value">{t('Style, colour, boards, height and shelf count below apply to this bookcase only.')}</small>
          </div>}

          <div className="panel-section">
            <span className="panel-label">{t('BOOKCASE STYLE')}</span>
            <div className="style-row">
              {(Object.keys(STYLES) as CabinetStyle[]).map(k => (
                <button key={k} className={`style-card ${cab.style === k ? 'on' : ''}`} onClick={() => patchCab({ style: k })}>
                  <i className={`style-thumb thumb-${k}`} /><b>{t(STYLES[k].label)}</b>
                </button>
              ))}
            </div>
            <small className="panel-value">{t(STYLES[cab.style].note)}</small>
          </div>

          <div className="panel-section">
            <span className="panel-label">{t('FRAME COLOUR')}</span>
            <div className="swatch-row finishes">
              {(Object.keys(FINISHES) as (keyof typeof FINISHES)[]).map(k => (
                <button key={k} className={`swatch ${cab.finish === k ? 'on' : ''}`} onClick={() => patchCab({ finish: k })} title={t(FINISHES[k].label)} aria-label={t(FINISHES[k].label)}>
                  <i style={{ background: `linear-gradient(135deg,${FINISHES[k].light},${FINISHES[k].base} 55%,${FINISHES[k].dark})` }} />
                </button>
              ))}
            </div>
            <small className="panel-value">{t(FINISHES[cab.finish].label)}</small>
          </div>

          <div className="panel-section">
            <span className="panel-label">{t('SHELF BOARDS')}</span>
            <div className="segmented four">
              {(Object.keys(BOARDS) as BoardTone[]).map(k => (
                <button key={k} className={cab.board === k ? 'on' : ''} onClick={() => patchCab({ board: k })}>{t(BOARDS[k].label)}</button>
              ))}
            </div>
          </div>

          <div className="panel-section">
            <span className="panel-label">{t('SHAPE')}</span>
            <div className="segmented three">
              {Array.from({ length: MAX_COMPARTMENTS - 2 }, (_, k) => k + 3).map(n => (
                <button key={n} className={cab.compartments === n ? 'on' : ''} onClick={() => patchCab({ compartments: n })}>{n} {t('shelves')}</button>
              ))}
            </div>
            <div className="range-row">
              <span>{t('HEIGHT')}</span>
              <input type="range" min={0.78} max={1.14} step={0.02} value={cab.height} onChange={e => patchCab({ height: Number(e.target.value) })} aria-label={t('Bookcase height')} />
              <b>{Math.round(cab.height * 100)}%</b>
            </div>
          </div>
        </>}

        {tab === 'room' && <>
          <div className="panel-section">
            <span className="panel-label">{t('WALL COLOUR')}</span>
            <div className="swatch-row walls">
              {(Object.keys(WALLS) as (keyof typeof WALLS)[]).map(k => (
                <button key={k} className={`swatch ${config.wall === k ? 'on' : ''}`} onClick={() => setConfig({ ...config, wall: k })} title={t(WALLS[k].label)} aria-label={t(WALLS[k].label)}>
                  <i style={{ background: WALLS[k].color }} />
                </button>
              ))}
            </div>
            <small className="panel-value">{t(WALLS[config.wall].label)}</small>
          </div>

          <div className="panel-section">
            <span className="panel-label">{t('LIGHT')}</span>
            <div className="segmented">
              {(Object.keys(LIGHTS) as (keyof typeof LIGHTS)[]).map(k => (
                <button key={k} className={config.light === k ? 'on' : ''} onClick={() => setConfig({ ...config, light: k, hour: null })}>
                  {k === 'candle' ? <Flame size={14} /> : k === 'daylight' ? <Sun size={14} /> : <Moon size={14} />}{t(LIGHTS[k].label)}
                </button>
              ))}
            </div>
            <div className="panel-inline">
              <span>{t('Light for this hour')}</span>
              <button onClick={() => setConfig({ ...config, light: moodForHour(config.hour ?? new Date().getHours()), hour: null })}>
                {t('Match the clock')}
              </button>
            </div>
            <label className="hour-slider">
              <span>{t('Hour')} <b>{String(Math.floor(hourFor(config.hour))).padStart(2, '0')}:{String(Math.floor((hourFor(config.hour) % 1) * 60)).padStart(2, '0')}</b></span>
              <input aria-label={t('Hour in the room')} type="range" min="0" max="23" step="1"
                value={Math.floor(hourFor(config.hour))}
                onChange={(e) => { const hour = Number(e.target.value); setConfig({ ...config, hour, light: moodForHour(hour) }) }} />
            </label>
            <small className="panel-value">{t('Move the hour and the sky crosses from night through dawn into golden evening — the light follows.')}</small>
          </div>

          <div className="panel-section">
            <span className="panel-label">{t('OUTSIDE THE WINDOW')}</span>
            <div className="segmented four">
              {(['date', 'spring', 'summer', 'autumn', 'winter'] as SeasonChoice[]).map((season) => (
                <button key={season} className={config.season === season ? 'on' : ''} onClick={() => setConfig({ ...config, season })}>
                  {season === 'date' ? `${t('By date')} · ${t(seasonFor(config.season))}` : t(season[0].toUpperCase() + season.slice(1))}
                </button>
              ))}
            </div>
            <small className="panel-value">{t('The trees outside follow the calendar unless you choose a season yourself.')}</small>
          </div>

          <div className="panel-section">
            <span className="panel-label">{t('ON THE SIDE PANELS')}</span>
            <div className="segmented three">
              {(Object.keys(SIDE_ART) as SideArt[]).map(k => (
                <button key={k} className={config.sideArt === k ? 'on' : ''} onClick={() => setConfig({ ...config, sideArt: k })}>{t(SIDE_ART[k].label)}</button>
              ))}
            </div>
          </div>

          <div className="panel-section">
            <span className="panel-label">{t('BESIDE THE BOOKCASE')}</span>
            <div className="prop-pair">
              <label>{t('Left side')}
                <select value={config.leftProp} onChange={e => setConfig({ ...config, leftProp: e.target.value as SideProp })}>
                  {(Object.keys(PROPS) as SideProp[]).map(k => <option key={k} value={k}>{t(PROPS[k].label)}</option>)}
                </select>
              </label>
              <label>{t('Right side')}
                <select value={config.rightProp} onChange={e => setConfig({ ...config, rightProp: e.target.value as SideProp })}>
                  {(Object.keys(PROPS) as SideProp[]).map(k => <option key={k} value={k}>{t(PROPS[k].label)}</option>)}
                </select>
              </label>
            </div>
            <small className="panel-value">{t(PROPS[config.leftProp].note)} {t(PROPS[config.rightProp].note)}</small>
            <div className="move-row">
              <Move size={14} />
              <span>{t('Drag a piece of furniture in the room to move it.')}</span>
              <button onClick={() => setConfig({ ...config, propShifts: { left: [0, 0], right: [0, 0] } })}>{t('Tidy up')}</button>
            </div>
          </div>

          <div className="panel-section">
            <span className="panel-label">{t('THE LITTLE THINGS')}</span>
            <div className="comfort-row">
              <button className={`comfort-toggle ${config.cat ? 'on' : ''}`} aria-pressed={config.cat} onClick={() => setConfig({ ...config, cat: !config.cat })}>
                <span className="comfort-face" aria-hidden="true">=^･ｪ･^=</span>
                <span><b>{t('A cat on the rug')}</b><small>{config.cat ? t('She is asleep. Click her and she will look up.') : t('The rug is all yours.')}</small></span>
                <i />
              </button>
              <button className={`comfort-toggle ${config.calm ? 'on' : ''}`} aria-pressed={config.calm} onClick={() => setConfig({ ...config, calm: !config.calm })}>
                <Wind size={16} />
                <span><b>{t('Calm the room')}</b><small>{config.calm ? t('Fewer effects, no drifting, no flicker.') : t('Turns off the effects and the gentle motion.')}</small></span>
                <i />
              </button>
            </div>
            <small className="panel-value">{t('Pick Rain from the sound menu up top and it rains outside the window too.')}</small>
          </div>

          <div className="panel-section">
            <span className="panel-label">{t('SPACE')}</span>
            <div className="segmented two">
              <button className={config.scene === 'room' ? 'on' : ''} onClick={() => setConfig({ ...config, scene: 'room' })}>{t('Full room')}</button>
              <button className={config.scene === 'wall' ? 'on' : ''} onClick={() => setConfig({ ...config, scene: 'wall' })}>{t('Wall only')}</button>
            </div>
          </div>
        </>}

        {tab === 'shelves' && <>
          <div className="panel-section">
            <span className="panel-label">{t('HOW THE BOOKS SIT')}</span>
            <div className="segmented two">
              <button className={config.arrangement === 'airy' ? 'on' : ''} onClick={() => setConfig({ ...config, arrangement: 'airy' })}>{t('Airy')}</button>
              <button className={config.arrangement === 'collected' ? 'on' : ''} onClick={() => setConfig({ ...config, arrangement: 'collected' })}>{t('Packed')}</button>
            </div>
            <div className="segmented three gap-top">
              {(Object.keys(ORDERS) as BookOrder[]).map(k => (
                <button key={k} className={config.order === k ? 'on' : ''} onClick={() => setConfig({ ...config, order: k })}>{t(ORDERS[k].label)}</button>
              ))}
            </div>
          </div>

          <div className="panel-section">
            <span className="panel-label">{t('THE SHAPE OF A BOOK')}</span>
            <div className="segmented two">
              {(Object.keys(BOOK_SHAPES) as BookShape[]).map(k => (
                <button key={k} className={config.bookShapes === k ? 'on' : ''} onClick={() => setConfig({ ...config, bookShapes: k })}>{t(BOOK_SHAPES[k].label)}</button>
              ))}
            </div>
            <small className="panel-value">{t(BOOK_SHAPES[config.bookShapes].note)}</small>
            <div className="segmented three gap-top">
              {(Object.keys(STACKS) as StackMode[]).map(k => (
                <button key={k} className={config.bookStacks === k ? 'on' : ''} onClick={() => setConfig({ ...config, bookStacks: k })}>{t(STACKS[k].label)}</button>
              ))}
            </div>
            <small className="panel-value">{t(STACKS[config.bookStacks].note)}</small>
          </div>

          <div className="panel-section">
            <span className="panel-label">{t('A SHELF OF COVERS')}</span>
            <div className="display-picks">
              {displayBays.map(({ i, label }) => (
                <button
                  key={i}
                  className={config.faceOut[i] ? 'on' : ''}
                  aria-pressed={config.faceOut[i] === true}
                  aria-label={`${t('Turn shelf')} ${label} ${t('into a display')}`}
                  title={`${t('Shelf')} ${label}`}
                  onClick={() => setConfig({ ...config, faceOut: config.faceOut.map((v, k) => (k === i ? !v : v)) })}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="segmented three gap-top">
              {FACE_OUT_COUNTS.map(n => (
                <button key={n} className={config.faceOutCount === n ? 'on' : ''} onClick={() => setConfig({ ...config, faceOutCount: n })}>
                  {n} {t('covers')}
                </button>
              ))}
            </div>
            <small className="panel-value">
              {t('A bay turned into a display stands its best covers face to the room and lays the rest of that shelf in a pile. The covers come from the shelf already standing there.')}
            </small>
          </div>

          <div className="panel-section">
            <span className="panel-label">{t('SHELF LAYOUT')}</span>
            <div className="shelf-set-row">
              {SHELF_SETS.map(s => (
                <button key={s.id} className="shelf-set" title={t(s.note)} onClick={() => setConfig({ ...config, bays: s.bays(shelves, items) })}>
                  <b>{t(s.label)}</b><small>{t(s.note)}</small>
                </button>
              ))}
            </div>
            <small className="panel-value">{t('Chooses which of your shelves stand in the bookcase, and in what order. The furniture stays as it is.')}</small>
          </div>

          <div className="panel-section">
            <span className="panel-label">{t('WHAT GOES WHERE')}</span>
            <div className="shelf-plan">
              {[0, 1].slice(0, config.cabinets).map(c => {
                const count = (c === 0 ? config.caseA : config.caseB).compartments
                return <Fragment key={c}>
                  {config.cabinets === 2 && <b className="shelf-plan-head">{c === 0 ? t('Left bookcase') : t('Right bookcase')}</b>}
                  {Array.from({ length: count }, (_, k) => count - 1 - k).map(shelf => {
                    const i = c * MAX_COMPARTMENTS + shelf
                    return <div className="shelf-row" key={i}>
                      <span className="shelf-name">{shelf + 1}</span>
                      <select value={baySlots[i] || ''} onChange={e => setBay(i, e.target.value)} aria-label={`${t('Shelf')} ${shelf + 1} — ${t('contents')}`}>
                        <option value="">{t('Rest of the archive')}</option>
                        {shelves.map(sh => <option key={sh.id} value={sh.id}>{sh.name}</option>)}
                        <option value="none">{t('Empty')}</option>
                      </select>
                      <em className="shelf-kind">{t(SHELF_PLANS[bayPlans[i]].short)}</em>
                      <div className="stepper">
                        <button title={t('Fewer figurines')} aria-label={`${t('Fewer figurines')} — ${shelf + 1}`} onClick={() => setConfig({ ...config, figurines: config.figurines.map((v, k) => k === i ? Math.max(0, v - 1) : v) })}>−</button>
                        <b>{config.figurines[i]}</b>
                        <button title={t('More figurines')} aria-label={`${t('More figurines')} — ${shelf + 1}`} onClick={() => setConfig({ ...config, figurines: config.figurines.map((v, k) => k === i ? Math.min(3, v + 1) : v) })}>+</button>
                      </div>
                      <button
                        className="figure-pick"
                        aria-label={`${t('Figure')} ${shelf + 1}${c === 1 ? ` (${t('right bookcase')})` : ''}`}
                        title={t('Choose the figure on this shelf')}
                        onClick={() => setConfig({
                          ...config,
                          figureVariants: config.figureVariants.map((v, k) => {
                            if (k !== i) return v
                            const choices: FigureChoice[] = ['auto', ...FIGURE_VARIANTS]
                            const at = choices.indexOf(v)
                            return choices[(at + 1) % choices.length]
                          }),
                        })}
                      >
                        {config.figureVariants[i] === 'auto' ? '✦' : t(FIGURE_LABELS[config.figureVariants[i] as keyof typeof FIGURE_LABELS])}
                      </button>
                    </div>
                  })}
                </Fragment>
              })}
            </div>
            <small className="panel-value">{t('Each bay holds one of your shelves; the kind beside it is read from what is on that shelf. The stepper is how many figurines stand in front; the little button beside it picks one, or leaves the shelf to choose.')}</small>
            {unhoused.length > 0 && <small className="panel-warn">{t('No room in the bookcase for:')} {unhoused.map(sh => sh.name).join(', ')}</small>}
          </div>
        </>}

        {tab === 'rituals' && <>
          <div className="panel-section">
            <span className="panel-label">{t('LIGHT UNDER THE BOARDS')}</span>
            <div className="segmented three">
              {(Object.keys(SHELF_GLOW) as ShelfGlow[]).map((k) => (
                <button key={k} className={config.shelfGlow === k ? 'on' : ''} onClick={() => setConfig({ ...config, shelfGlow: k })}>{t(SHELF_GLOW[k].label)}</button>
              ))}
            </div>
            <small className="panel-value">{t(SHELF_GLOW[config.shelfGlow].note)}</small>
          </div>

          <div className="panel-section">
            <span className="panel-label">{t('WHAT IS IN THE CUP')}</span>
            <div className="segmented three">
              {(Object.keys(DRINKS) as Drink[]).map((k) => (
                <button key={k} className={config.drink === k ? 'on' : ''} onClick={() => setConfig({ ...config, drink: k })}>
                  <i className="drink-dot" style={{ background: DRINKS[k].color }} />{t(DRINKS[k].label)}
                </button>
              ))}
            </div>
            <small className="panel-value">{t(DRINKS[config.drink].note)}</small>
            <div className="comfort-row gap-top">
              <button className={`comfort-toggle ${config.steam ? 'on' : ''}`} aria-pressed={config.steam} onClick={() => setConfig({ ...config, steam: !config.steam })}>
                <Coffee size={16} />
                <span><b>{t('Steam')}</b><small>{config.steam ? t('A soft breath above the cup.') : t('The cup is still, with no steam.')}</small></span><i />
              </button>
              <button className={`comfort-toggle ${config.morningSteam ? 'on' : ''}`} aria-pressed={config.morningSteam} onClick={() => setConfig({ ...config, morningSteam: !config.morningSteam })}>
                <Sun size={16} />
                <span><b>{t('Morning breath')}</b><small>{config.morningSteam ? t('Thicker steam between six and ten.') : t('The same steam all day.')}</small></span><i />
              </button>
            </div>
          </div>

          <div className="panel-section">
            <span className="panel-label">{t('ON THE TABLE AND THE SILL')}</span>
            <button className={`comfort-toggle ${config.itemsMovable ? 'on' : ''}`} aria-pressed={config.itemsMovable} onClick={() => setConfig({ ...config, itemsMovable: !config.itemsMovable })}>
              <Move size={16} />
              <span><b>{t('Move them by hand')}</b><small>{config.itemsMovable ? t('Drag the cup, vase, photograph and notebook. ⌘Z steps back.') : t('Everything stays where you put it.')}</small></span><i />
            </button>
            <div className="move-row">
              <Move size={14} />
              <span>{SMALL_ITEM_KEYS.map((key) => t(SMALL_ITEMS[key].label)).join(' · ')}</span>
              <button onClick={() => setConfig({ ...config, itemShifts: Object.fromEntries(SMALL_ITEM_KEYS.map((key) => [key, [0, 0]])) as RoomConfig['itemShifts'] })}>{t('Put back')}</button>
            </div>
          </div>

          <div className="panel-section">
            <span className="panel-label">{t("THE CAT'S PRINTS")}</span>
            <button className={`comfort-toggle ${config.pawPrints ? 'on' : ''}`} aria-pressed={config.pawPrints} onClick={() => setConfig({ ...config, pawPrints: !config.pawPrints })}>
              <span className="comfort-face" aria-hidden="true">=^･ｪ･^=</span>
              <span><b>{t('Paw prints on the rug')}</b><small>{config.pawPrints ? t('A stroke leaves a pair of prints that fade away.') : t('The rug stays clean.')}</small></span><i />
            </button>
            <div className="range-row">
              <span>{t('FADE')}</span>
              <input type="range" min={8} max={60} step={2} value={config.pawFade} aria-label={t('How long paw prints stay')} onChange={(e) => setConfig({ ...config, pawFade: Number(e.target.value) })} />
              <b>{config.pawFade}s</b>
            </div>
          </div>

          <div className="panel-section">
            <span className="panel-label">{t('A QUIET RHYTHM')}</span>
            <div className="focus-steps">
              <label>{t('Focus')}
                <span className="stepper">
                  <button title={t('Shorter focus')} aria-label={t('Shorter focus')} onClick={() => setConfig({ ...config, focus: { ...config.focus, work: Math.max(5, config.focus.work - 5) } })}>−</button>
                  <b>{config.focus.work} min</b>
                  <button title={t('Longer focus')} aria-label={t('Longer focus')} onClick={() => setConfig({ ...config, focus: { ...config.focus, work: Math.min(90, config.focus.work + 5) } })}>+</button>
                </span>
              </label>
              <label>{t('Break')}
                <span className="stepper">
                  <button title={t('Shorter break')} aria-label={t('Shorter break')} onClick={() => setConfig({ ...config, focus: { ...config.focus, rest: Math.max(1, config.focus.rest - 1) } })}>−</button>
                  <b>{config.focus.rest} min</b>
                  <button title={t('Longer break')} aria-label={t('Longer break')} onClick={() => setConfig({ ...config, focus: { ...config.focus, rest: Math.min(30, config.focus.rest + 1) } })}>+</button>
                </span>
              </label>
            </div>
            <div className="comfort-row gap-top">
              <button className={`comfort-toggle ${config.focus.dim ? 'on' : ''}`} aria-pressed={config.focus.dim} onClick={() => setConfig({ ...config, focus: { ...config.focus, dim: !config.focus.dim } })}>
                <Moon size={16} />
                <span><b>{t('Dim the light')}</b><small>{t('Lower the lamps while you focus.')}</small></span><i />
              </button>
              <button className={`comfort-toggle ${config.focus.duck ? 'on' : ''}`} aria-pressed={config.focus.duck} onClick={() => setConfig({ ...config, focus: { ...config.focus, duck: !config.focus.duck } })}>
                <Wind size={16} />
                <span><b>{t('Quiet the sound')}</b><small>{t('Let the rain and the music step back.')}</small></span><i />
              </button>
              <button className={`comfort-toggle ${config.focus.bell ? 'on' : ''}`} aria-pressed={config.focus.bell} onClick={() => setConfig({ ...config, focus: { ...config.focus, bell: !config.focus.bell } })}>
                <Timer size={16} />
                <span><b>{t('A soft bell')}</b><small>{t('A small chime when the time is up.')}</small></span><i />
              </button>
            </div>
            <div className="move-row">
              <Timer size={14} />
              <span>{config.focus.sessions} {tp('sessions', config.focus.sessions)} {t('completed')}</span>
              <button onClick={() => setConfig({ ...config, focus: { ...config.focus, sessions: 0 } })}>{t('Reset count')}</button>
            </div>
            <small className="panel-value">{t("Start it from the timer in the room's corner. The count travels with your exported room.")}</small>
          </div>
        </>}
      </div>

      <div className="panel-foot">
        <p className="panel-note">{t('Changes are saved to this browser.')}</p>
        <div className="panel-io">
          <button onClick={onExport}><Download size={14} /> {t('Export')}</button>
          <label><Upload size={14} /> {t('Import')}<input type="file" accept="application/json,.json" onChange={onImport} /></label>
        </div>
        <button className="panel-reset" onClick={onReset}><RotateCcw size={14} /> {t('Reset the room')}</button>
      </div>
    </div>
  )
}
