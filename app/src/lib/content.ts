// Server-side content loader. Runs at build time and reads the Markdown in ../lessons and ../curriculum.
import fs from 'node:fs'
import path from 'node:path'
import type { FileKey, Hours, Item, Module, ReviewInfo } from './types'
import { parseReview } from './parse'

/** The course folder (the parent of app/). Override with COURSE_ROOT when the app lives elsewhere. */
export const COURSE_ROOT = process.env.COURSE_ROOT
  ? path.resolve(process.env.COURSE_ROOT)
  : path.resolve(process.cwd(), '..')

const FILE_NAMES: Record<string, FileKey> = {
  'lesson.md': 'lesson', 'lab.md': 'lab', 'exercise.md': 'exercise', 'debug.md': 'debug',
  'solution.md': 'solution', 'rubric.md': 'rubric', 'quiz.md': 'quiz', 'interview.md': 'interview',
  'cheatsheet.md': 'cheatsheet', 'resources.md': 'resources', 'review.md': 'review',
  'code-check.md': 'code-check', 'README.md': 'readme', 'starter.md': 'starter',
  'brief.md': 'brief', 'design-review.md': 'design-review',
}
const FILE_ORDER: FileKey[] = [
  'lesson', 'lab', 'exercise', 'debug', 'solution', 'rubric', 'quiz', 'interview', 'cheatsheet',
  'resources', 'review', 'code-check', 'readme', 'brief', 'starter', 'design-review',
]
const TOPIC_FILES: FileKey[] = ['lesson', 'lab', 'exercise', 'debug', 'solution', 'rubric', 'quiz', 'interview', 'cheatsheet', 'resources', 'review', 'code-check']
const LAB_FILES: FileKey[] = ['readme', 'lab', 'starter', 'solution', 'rubric', 'review', 'code-check']
const PROJECT_FILES: FileKey[] = ['readme', 'design-review', 'review']
const MILESTONE_FILES: FileKey[] = ['brief', 'rubric']

function read(rel: string): string {
  try { return fs.readFileSync(path.join(COURSE_ROOT, rel), 'utf8') } catch { return '' }
}

function filesIn(dir: string, allowed: FileKey[]): FileKey[] {
  let names: string[] = []
  try { names = fs.readdirSync(path.join(COURSE_ROOT, dir)) } catch { return [] }
  const present = new Set(names.map(n => FILE_NAMES[n]).filter(Boolean) as FileKey[])
  return FILE_ORDER.filter(k => allowed.includes(k) && present.has(k))
}

function cells(line: string): string[] {
  return line.split('|').slice(1, -1).map(c => c.trim())
}
/** Cleans a title from TOPICS.md and splits it into a short title and a longer description. */
export function splitTitle(raw: string): { title: string; description?: string } {
  const clean = raw
    .replace(/\*Built early[^*]*\*/g, '').replace(/\*\*New\.?\*\*\s*/i, '')
    .replace(/\(Extended:[^()]*(?:\([^()]*\)[^()]*)*\)/g, '').replace(/\*\*/g, '')
    .replace(/\s+/g, ' ').replace(/\s+\./g, '.').trim()
  const short = clean.split(':')[0].trim()
  return short && short.length < clean.length ? { title: short, description: clean.slice(short.length + 1).trim() } : { title: clean }
}
const strip = (s: string) => s.replace(/`/g, '').trim()
const ids = (s: string) => s.split(',').map(x => x.trim()).filter(x => /^\d+\.\d+$/.test(x))

function parseRoadmap(md: string) {
  const hours = new Map<string, Hours>()
  const moduleTitles = new Map<number, { title: string; hours?: number }>()
  for (const line of md.split('\n')) {
    const h = /^## Module (\d+) — (.+)$/.exec(line)
    if (h) {
      const hrs = /\((\d+(?:\.\d+)?) h/.exec(h[2])?.[1]
      moduleTitles.set(Number(h[1]), { title: h[2].replace(/\s*\(\d+(?:\.\d+)? h.*$/, '').trim(), hours: hrs ? Number(hrs) : undefined })
      continue
    }
    const c = line.startsWith('|') ? cells(line) : []
    if (c.length >= 11 && /^\d+\.\d+$/.test(c[0])) {
      const n = c.slice(4, 10).map(Number)
      if (n.every(x => Number.isFinite(x))) hours.set(c[0], { learn: n[0], lab: n[1], solo: n[2], debug: n[3], doubts: n[4], total: n[5] })
    }
  }
  return { hours, moduleTitles }
}

interface Catalogue { items: Item[]; modules: Module[] }
let memo: Catalogue | null = null

const titleCase = (slug: string) => slug.split('-').map(w => (w === 'qa' ? 'QA' : w[0]?.toUpperCase() + w.slice(1))).join(' ')

export function catalogue(): Catalogue {
  if (memo) return memo
  const topicsMd = read('curriculum/TOPICS.md')
  const { hours, moduleTitles } = parseRoadmap(read('ROADMAP.md'))
  const lessonsDir = path.join(COURSE_ROOT, 'lessons')
  const folders = fs.readdirSync(lessonsDir).filter(f => /^\d{2}-/.test(f)).sort()
  const folderByNum = new Map(folders.map(f => [Number(f.slice(0, 2)), f]))

  const items: Item[] = []
  const lines = topicsMd.split('\n')
  const labsAt = lines.findIndex(l => /^## Module labs/.test(l))
  const notesAt = lines.findIndex(l => /^## Notes for the content team/.test(l))

  // Topics and milestones, in build order.
  for (const line of lines.slice(0, labsAt < 0 ? lines.length : labsAt)) {
    if (!line.startsWith('|')) continue
    const c = cells(line)
    if (c.length < 8 || !/^\d+\.\d+$/.test(c[0])) continue
    const [id, type, mod, topic, title, outcome, pre, jd] = c
    const dir = `lessons/${strip(mod)}/${strip(topic)}`
    const milestone = type.includes('project')
    items.push({
      id, kind: milestone ? 'milestone' : 'topic', moduleNum: Number(id.split('.')[0]),
      ...splitTitle(title), outcome, prereqs: ids(pre),
      jd: jd.split(',').map(x => x.trim()).filter(Boolean), hours: hours.get(id),
      files: filesIn(dir, milestone ? MILESTONE_FILES : TOPIC_FILES), dir,
    })
  }

  // Module labs.
  for (const line of lines.slice(labsAt < 0 ? 0 : labsAt, notesAt < 0 ? lines.length : notesAt)) {
    if (!line.startsWith('|')) continue
    const c = cells(line)
    const m = /^Lab (\d+)$/.exec(c[0] ?? '')
    if (!m || c.length < 6) continue
    const dir = `lessons/${strip(c[1])}/${strip(c[2])}`
    items.push({
      id: `lab-${m[1]}`, kind: 'lab', moduleNum: Number(strip(c[1]).slice(0, 2)),
      title: `Lab ${m[1]}`, outcome: c[3], prereqs: ids(c[4]), jd: [],
      hours: Number.isFinite(Number(c[5])) ? { learn: 0, lab: Number(c[5]), solo: 0, debug: 0, doubts: 0, total: Number(c[5]) } : undefined,
      files: filesIn(dir, LAB_FILES), dir,
    })
  }

  // Project overviews (README, design review, review).
  for (const f of folders) {
    const pm = /^(\d{2})-project-(\d)-(.+)$/.exec(f)
    if (!pm) continue
    const dir = `lessons/${f}`
    items.push({
      id: `project-${pm[2]}`, kind: 'project', moduleNum: Number(pm[1]),
      title: `Project ${pm[2]}: ${titleCase(pm[3])}`, outcome: '', prereqs: [], jd: [],
      files: filesIn(dir, PROJECT_FILES), dir,
    })
  }

  const modules: Module[] = []
  for (const [num, folder] of [...folderByNum.entries()].sort((a, b) => a[0] - b[0])) {
    const isProject = /-project-/.test(folder)
    const mt = moduleTitles.get(num)
    const own = items.filter(i => i.moduleNum === num)
    modules.push({
      num, folder, isProject,
      title: isProject ? titleCase(folder.replace(/^\d+-/, '')).replace(/^Project (\d) /, 'Project $1: ') : (mt?.title ?? titleCase(folder.replace(/^\d+-/, ''))),
      itemIds: own.map(i => i.id),
    })
  }
  memo = { items: items.filter(i => i.files.length > 0), modules }
  return memo
}

export function allItems(): Item[] { return catalogue().items }
export function allModules(): Module[] { return catalogue().modules }
export function getItem(id: string): Item | undefined { return allItems().find(i => i.id === id) }
export function getModule(num: number): Module | undefined { return allModules().find(m => m.num === num) }

const textCache = new Map<string, string>()
export function readItemFile(item: Item, file: FileKey): string {
  const name = Object.entries(FILE_NAMES).find(([, k]) => k === file)?.[0]
  if (!name || !item.files.includes(file)) return ''
  const rel = `${item.dir}/${name}`
  if (!textCache.has(rel)) textCache.set(rel, read(rel))
  return textCache.get(rel) ?? ''
}

export function reviewOf(item: Item): ReviewInfo {
  return item.files.includes('review') ? parseReview(readItemFile(item, 'review')) : { status: 'Not reviewed', openItems: null }
}

export function defaultFile(item: Item): FileKey { return item.files[0] }

/** The item to open after this one in module order, for the "next" link. */
export function neighbours(item: Item): { prev?: Item; next?: Item } {
  const order = allItems().filter(i => i.kind === 'topic' || i.kind === 'milestone')
  const idx = order.findIndex(i => i.id === item.id)
  return idx < 0 ? {} : { prev: order[idx - 1], next: order[idx + 1] }
}
