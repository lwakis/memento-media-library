import type { Kind, Shelf } from '../types'
import { initialItems } from './collection'

/** the first few of a kind, so a shelf on the flat pages holds what fits */
const shelfPick = (kinds: Kind[], take = 9): string[] => initialItems.filter((i) => kinds.includes(i.kind)).slice(0, take).map((i) => i.id)
export const starterShelves: Shelf[] = [
 {id:'bookshelf',name:'The reading room',subtitle:'Stories that stay with you',ids:shelfPick(['Book']),tone:'walnut'},
 {id:'manga-shelf',name:'Manga archive',subtitle:'Ink, panels & other worlds',ids:shelfPick(['Manga','Comic']),tone:'dark'},
 {id:'cinema',name:'The cinema wall',subtitle:'Frames worth remembering',ids:shelfPick(['Movie','TV Series','Anime']),tone:'gallery'},
 {id:'games',name:'Game cabinet',subtitle:'Worlds to get lost in',ids:shelfPick(['Game']),tone:'walnut'},
 {id:'music',name:'Listening room',subtitle:'A soundtrack for everything',ids:shelfPick(['Music Album'],8),tone:'dark'}
]
