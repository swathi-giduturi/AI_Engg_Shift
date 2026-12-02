import { describe, expect, it } from 'vitest'
import { parseInterview, parseQuiz, parseReview, parseRubric, reviewTone, tocFromHtml } from '@/lib/parse'

describe('parseReview', () => {
  it('reads the status block above History and ignores older blocks', () => {
    const md = '# Review\n\n## Current status (x)\n\n- Status: USABLE (items open, no blockers)\n- Open items: 4 (Blockers: 0)\n\n## History\n\n- Status: NEEDS FIX (blockers open)\n- Open items: 9\n'
    expect(parseReview(md)).toEqual({ status: 'USABLE (items open, no blockers)', openItems: 4 })
  })
  it('falls back when there is no status', () => {
    expect(parseReview('# nothing').status).toBe('Not reviewed')
  })
  it('maps tones', () => {
    expect(reviewTone('PASS with minor items')).toBe('good')
    expect(reviewTone('USABLE (items open, no blockers)')).toBe('ok')
    expect(reviewTone('NEEDS FIX (blockers open)')).toBe('bad')
  })
})

describe('parseQuiz', () => {
  const base = '# Quiz\n\n## Questions\n\n**1. (easy)** First?\n\n- a) x\n\n**2. (hard, added 2026-11)** Second?\n\n---\n\n## Answers\n\n**1.** One.\n\n**2. (added 2026-11)** Two.\n'
  it('pairs questions and answers, keeping lists and levels', () => {
    const q = parseQuiz(base)!
    expect(q).toHaveLength(2)
    expect(q[0]).toMatchObject({ n: 1, level: 'easy', a: 'One.' })
    expect(q[0].q).toContain('- a) x')
    expect(q[1]).toMatchObject({ n: 2, level: 'hard', a: 'Two.' })
  })
  it('handles the Q1 / A1 style', () => {
    const q = parseQuiz('**Q1 (easy).** Why?\n\n**Q2.** How?\n\n## Answers\n\n**A1.** Because.\n\n**A2.** Like this.\n')!
    expect(q.map(x => x.a)).toEqual(['Because.', 'Like this.'])
  })
  it('returns null when it cannot find pairs', () => {
    expect(parseQuiz('# Quiz\nno answers here')).toBeNull()
  })
})

describe('parseInterview', () => {
  it('handles "Question N — title" headings', () => {
    const q = parseInterview('## Question 1 — Walk me through it\n\nbody one\n\n---\n\n## Question 2 — Second?\n\nbody two\n')!
    expect(q.map(x => x.title)).toEqual(['Walk me through it', 'Second?'])
    expect(q[0].body).toBe('body one')
  })
  it('handles numbered quoted headings and added prefixes, and stops at other h2 headings', () => {
    const q = parseInterview('## 1. "First?"\n\nA\n\n## Senior-level questions\n\nintro\n\n## 6. (added 2026-11) "Sixth?"\n\nF\n')!
    expect(q.map(x => x.title)).toEqual(['First?', 'Sixth?'])
    expect(q[0].body).toBe('A')
  })
  it('does not treat headings inside code fences as questions', () => {
    const q = parseInterview('## 1. A?\n\n```\n## 9. not a question\n```\n\n## 2. B?\n\nx\n')!
    expect(q).toHaveLength(2)
  })
})

describe('parseRubric', () => {
  it('reads table rows and checkbox lines by group', () => {
    const g = parseRubric('## 1. Must-have\n\n| # | Item | How |\n|---|---|---|\n| M1 | Runs | Run it |\n| M2 | Has `x` | Read |\n| MB1 | Two-letter id | Read |\n\n## Quality\n\n- [ ] Clear names\n')
    expect(g).toHaveLength(2)
    expect(g[0].items[0]).toEqual({ key: 'M1', text: 'Runs', proof: 'Run it' })
    expect(g[0].items.map(i => i.key)).toEqual(['M1', 'M2', 'MB1'])
    expect(g[1].items[0].text).toBe('Clear names')
  })
})

describe('tocFromHtml', () => {
  it('lists h2 and h3 with ids and strips tags', () => {
    expect(tocFromHtml('<h2 id="a">One <code>x</code></h2><h3 id="b">Two</h3><h4 id="c">No</h4>')).toEqual([
      { depth: 2, id: 'a', text: 'One x' }, { depth: 3, id: 'b', text: 'Two' },
    ])
  })
})
