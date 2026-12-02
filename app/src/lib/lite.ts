// Small, serialisable view of the catalogue for client pages (no file text).
import { allItems, allModules, reviewOf } from './content'
import type { FileKey } from './types'

export interface LiteItem {
  id: string; kind: 'topic' | 'milestone' | 'lab' | 'project'; moduleNum: number; title: string
  hours: number | null; prereqs: string[]; jd: string[]; review: string; hasCheatsheet: boolean; firstFile: FileKey
}
export interface LiteModule { num: number; title: string; isProject: boolean; itemIds: string[] }

export function liteCatalogue(): { items: LiteItem[]; modules: LiteModule[] } {
  return {
    items: allItems().map(i => ({
      id: i.id, kind: i.kind, moduleNum: i.moduleNum, title: i.kind === 'lab' ? `Lab ${i.id.slice(4)}` : i.title,
      hours: i.hours?.total ?? null, prereqs: i.prereqs, jd: i.jd, review: reviewOf(i).status,
      hasCheatsheet: i.files.includes('cheatsheet'), firstFile: i.files[0],
    })),
    modules: allModules().map(m => ({ num: m.num, title: m.title, isProject: m.isProject, itemIds: m.itemIds })),
  }
}
