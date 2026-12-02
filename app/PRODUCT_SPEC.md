# Course App — Product Spec (v1 draft)

Status: **v1 built (2026-12-01). See `README.md` for how to run it, what it does and its known limits.** The text below is the original spec; where it differs from the README, the README is what exists.
Decisions already made by you: web app; personal use first, built so it can go public later.

## 1. What the app is

A study app for this course. It reads the content already in `lessons/` and `curriculum/` and turns it into a guided path: you always know what to study next, you can practise and self-grade, and your progress is saved.

**Not in v1:** accounts, payments, other learners, an in-browser code runner, an AI tutor. These are in section 6 with what each would need.

## 2. Who it is for

| User | Needs |
|---|---|
| You, the learner (v1) | See the next step, read a lesson comfortably, do the practice in order, track what is done, revise quickly before interviews |
| Other learners (later) | The same, plus sign-up and their own saved progress |
| You, as course owner (later) | Update content without redeploying by hand, see which topics learners get stuck on |

## 3. Features

### Must have (v1)

| # | Feature | What it does |
|---|---|---|
| 1 | **Dashboard** | "Continue where you left off", overall and per-module progress, hours done against the roadmap estimate, revision items due today |
| 2 | **Roadmap view** | All 16 modules and 87 topics in build order, with prerequisites. A topic is locked-looking (but still openable) until its prerequisites are done |
| 3 | **Topic page with a study path** | Tabs in the taught order: Lesson → Lab → Exercise → Debug → Solution → Rubric → Quiz → Interview → Cheat sheet → Sources. A stepper shows where you are |
| 4 | **Good reading experience** | Rendered Markdown, code highlighting with a copy button, Mermaid diagrams, tables that scroll on phones, a table of contents per page, light and dark themes |
| 5 | **Solution gate** | `solution.md` stays hidden until you tick "I attempted the exercise and the debug task" |
| 6 | **Interactive quiz** | Questions shown one at a time, answer revealed on demand, you mark right or wrong, score saved with date |
| 7 | **Self-grading with the rubric** | The rubric becomes a checklist. Topic completion follows the course rule: explained it back + exercise passed |
| 8 | **Interview practice** | Flashcard mode per topic and per module: question, think, reveal the strong-answer notes, rate yourself Weak / OK / Strong |
| 9 | **Cheat sheets** | One-page view per topic, printable, plus an "all cheat sheets for this module" page |
| 10 | **Search** | Full-text search across lessons, cheat sheets and interview questions |
| 11 | **Notes and bookmarks** | A note box on every topic; bookmark any topic |
| 12 | **Revision queue** | Topics you rated Weak, or quizzes below 70%, come back after 1, 3, 7 and 21 days |
| 13 | **Content honesty labels** | Shows each topic's review status and open items, the "code not run by the content team" notes, and the code-check result once it exists |
| 14 | **Module labs and projects** | Their own pages, with milestone checklists for the three projects |
| 15 | **Progress export and import** | Download your progress as a file and load it on another device |

### Should have (v1.1)

- Job-description coverage view: each JD line with the topics that cover it and your progress on them.
- Study planner: pick hours per week, see the projected finish date.
- Mock-interview mode: a timed, mixed set of questions across modules.
- Streaks and a weekly summary.
- Install as an app on phone or desktop, with offline reading.

## 4. Screens

1. **Dashboard** — continue card, progress rings per module, revision due, recent notes.
2. **Roadmap** — modules as collapsible sections, topics as rows with status, hours and JD tags.
3. **Topic** — left: module's topic list; centre: content with the study-path tabs; right: page contents, notes, status.
4. **Quiz / Interview** — focused single-card view, keyboard-friendly.
5. **Cheat sheets** — grid by module, print view.
6. **Search results**.
7. **Progress** — tables and charts: topics done, quiz scores over time, weak areas.
8. **Settings** — theme, export/import, reset.

On phones the left and right columns collapse into drawers.

## 5. Design direction

- Calm, reading-first. One accent colour; status colours only for status (done, in progress, due, blocked).
- Text column about 70 characters wide; code blocks may run wider.
- Everything usable by keyboard; contrast meets WCAG AA; works from 360px wide.
- No decorative animation. The only motion is progress filling in.

Visual mock-ups come as the first build step, so you approve the look before the rest is built.

## 6. How it is built

| Part | Choice | Why |
|---|---|---|
| Framework | Next.js with TypeScript | Pre-renders all content pages, so they are fast and can be hosted anywhere; can add server features later without a rewrite |
| Content | Read from `lessons/` and `curriculum/` at build time | The Markdown files stay the single source of truth. Edit a lesson, rebuild, done |
| Styling | Tailwind CSS | Consistent design with little custom CSS |
| Progress storage, v1 | Saved in the browser on your device, behind one small storage interface | No server, no account, no cost |
| Progress storage, public | Swap that interface for a hosted database plus sign-in | Only this layer changes |
| Search | Index built at build time, searched in the browser | No search server |
| Tests | Unit tests for logic, browser tests for the main flows | "Production-ready" needs proof |
| Hosting | Runs locally first. Deploying to a public or private URL is a separate step that needs your approval | Nothing leaves your machine until you say so |

**What "production-ready" means for v1:** it builds with no errors or type errors, tests pass, all 87 topics and 13 labs render with no broken links or diagrams, it handles missing files without crashing, it is accessible and works on a phone, and it has a README with setup and deploy steps.

**What going public adds later (not in v1):** sign-in, a database, privacy policy and terms, content licensing check (lessons quote and link official docs), rate limits, error monitoring, backups, and payments if you charge.

## 7. Build plan

| Step | Output | You review |
|---|---|---|
| 1 | Visual mock-ups of Dashboard, Roadmap, Topic | Look and layout |
| 2 | App skeleton: content loader, roadmap, topic pages rendering all files | Reading experience |
| 3 | Progress, solution gate, quiz, rubric, interview cards | Study flow |
| 4 | Search, notes, bookmarks, revision queue, cheat-sheet views | Daily use |
| 5 | Tests, accessibility pass, phone layout, README | Final check |

## 8. Open questions for you

1. App name?
2. Should the app live in this folder (`app/`) or in its own repository? (No Git here yet, by your earlier choice. A public app will need it.)
3. Any feature above you do not want, or one that is missing?
