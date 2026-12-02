import { describe, expect, it } from 'vitest'
import path from 'node:path'
import { rewriteHref } from '@/lib/markdown'

process.env.COURSE_ROOT = path.resolve(__dirname, '..', '..')

describe('rewriteHref', () => {
  it('keeps external links, anchors and absolute paths', () => {
    expect(rewriteHref('https://docs.example.com/a', '2.2')).toBe('https://docs.example.com/a')
    expect(rewriteHref('#section', '2.2')).toBe('#section')
  })
  it('maps same-folder files to the current topic', () => {
    expect(rewriteHref('resources.md', '2.2')).toBe('/topic/2.2/resources/')
    expect(rewriteHref('lab.md#step-3', '2.2')).toBe('/topic/2.2/lab/#step-3')
  })
  it('maps other topics and module labs', () => {
    expect(rewriteHref('../1.4-async-python/lesson.md', '2.5')).toBe('/topic/1.4/lesson/')
    expect(rewriteHref('../../01-foundations/module-lab/lab.md', '2.5')).toBe('/topic/lab-1/lab/')
  })
  it('maps the two About pages', () => {
    expect(rewriteHref('WHO_IS_THIS_FOR.md', '')).toBe('/about/who/')
    expect(rewriteHref('../HOW_THIS_WAS_BUILT.md#what-went-wrong', '')).toBe('/about/how/#what-went-wrong')
  })
  it('returns null for files that have no page', () => {
    expect(rewriteHref('../../../ROADMAP.md', '2.2')).toBeNull()
    expect(rewriteHref('../07-project-1/notes.md', '2.2')).toBeNull()
  })
})

describe('catalogue (reads the real course folder)', async () => {
  const content = await import('@/lib/content')
  it('finds every topic, milestone, lab and project', () => {
    const kinds = content.allItems().reduce<Record<string, number>>((m, i) => ({ ...m, [i.kind]: (m[i.kind] ?? 0) + 1 }), {})
    expect(kinds).toEqual({ topic: 87, milestone: 9, lab: 13, project: 3 })
  })
  it('has 16 modules with real titles', () => {
    const mods = content.allModules()
    expect(mods).toHaveLength(16)
    expect(mods.find(m => m.num === 2)!.title).toMatch(/Claude API/)
  })
  it('gives topic 2.2 hours, prerequisites and files', () => {
    const t = content.getItem('2.2')!
    expect(t.hours?.total).toBeGreaterThan(0)
    expect(t.prereqs.length).toBeGreaterThan(0)
    expect(t.files).toContain('lesson')
    expect(t.files).toContain('cheatsheet')
  })
  it('every prerequisite points to an existing item', () => {
    const ids = new Set(content.allItems().map(i => i.id))
    for (const i of content.allItems()) for (const p of i.prereqs) expect(ids.has(p), `${i.id} needs ${p}`).toBe(true)
  })
  it('every topic has a cheat sheet and a lesson', () => {
    for (const i of content.allItems().filter(x => x.kind === 'topic')) {
      expect(i.files, i.id).toContain('lesson')
      expect(i.files, i.id).toContain('cheatsheet')
    }
  })
})
