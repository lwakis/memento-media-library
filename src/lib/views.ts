import { KEYS } from './keys'
import { readList, saveList } from './listStore'

/** the whole state of a library screen, in a form that fits in localStorage */
export type ViewState = {
  kind: string
  status: string
  tag: string
  year: string
  genre: string
  shelf: string
  stars: boolean
  sort: string
}

export type SavedView = ViewState & { id: string; name: string }

export const VIEWS_KEY = KEYS.views

const isView = (view: unknown): view is SavedView => !!view && typeof view === 'object' && !Array.isArray(view)
  && typeof (view as SavedView).id === 'string' && typeof (view as SavedView).name === 'string'
  && typeof (view as SavedView).kind === 'string' && typeof (view as SavedView).status === 'string'
  && typeof (view as SavedView).tag === 'string' && typeof (view as SavedView).year === 'string'
  && typeof (view as SavedView).genre === 'string' && typeof (view as SavedView).shelf === 'string'
  && typeof (view as SavedView).sort === 'string' && typeof (view as SavedView).stars === 'boolean'

export function readViews(): SavedView[] {
  return readList(VIEWS_KEY, isView)
}

export function saveViews(views: SavedView[]): boolean {
  return saveList(VIEWS_KEY, views)
}

export function makeView(name: string, state: ViewState, id = `view-${Date.now()}`): SavedView {
  return { id, name: name.trim().slice(0, 40), ...state }
}
