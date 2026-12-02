// Smoke test for the built app. Start it first:  npm run build && npm run serve
// Then:  node scripts/smoke.mjs [http://localhost:3100]
const base = process.argv[2] ?? 'http://localhost:3100'
const checks = [
  ['/', 'Agent Engineer Course'],
  ['/roadmap/', 'Roadmap'],
  ['/labs/', 'Module labs'],
  ['/cheatsheets/', 'Cheat sheets'],
  ['/cheatsheets/2/', 'Cheat sheet'],
  ['/cards/', 'Interview cards'],
  ['/search/', 'Search'],
  ['/progress/', 'Progress'],
  ['/settings/', 'Export progress'],
  ['/about/who/', 'The starting point'],
  ['/about/how/', 'What went wrong'],
  ['/topic/1.1/lesson/', 'Python working environment'],
  ['/topic/2.2/solution/', 'The solution is locked'],
  ['/topic/2.2/quiz/', 'Show the answer'],
  ['/topic/2.2/interview/', 'Show the strong-answer notes'],
  ['/topic/2.2/rubric/', 'Must-have'],
  ['/topic/lab-1/lab/', 'Lab 1'],
  ['/topic/project-1/readme/', 'Project 1'],
  ['/topic/7.1/brief/', 'Project 1'],
]
let failed = 0
for (const [path, needle] of checks) {
  try {
    const res = await fetch(base + path)
    const html = await res.text()
    const ok = res.status === 200 && html.includes(needle)
    if (!ok) { failed++; console.log(`FAIL ${path} (status ${res.status}, missing "${needle}")`) } else console.log(`ok   ${path}`)
  } catch (e) { failed++; console.log(`FAIL ${path}: ${e.message}`) }
}
for (const path of ['/search-index.json', '/cards.json']) {
  const res = await fetch(base + path)
  const body = await res.text()
  const ok = res.status === 200 && body.length > 10000
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${path} (${Math.round(body.length / 1024)} KB)`)
}
console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed')
process.exit(failed ? 1 : 0)
