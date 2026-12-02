# Course app

A study app for the Agent Engineer course. It reads the Markdown in `../lessons/` and `../curriculum/` when it is built and turns it into a guided path: a dashboard, a roadmap, a page per topic with study-path tabs, a solution gate, an interactive quiz, rubric self-grading, interview cards, cheat sheets, search, notes and a revision queue.

It is a static site. There is no server, no account and no database. Your progress is saved in your browser and can be exported to a file. Nothing is sent anywhere.

## What you need

- Node.js 20.9 or newer (built and tested with Node 25) and npm.
- The whole course folder: this `app/` folder must sit next to `lessons/` and `curriculum/` (the app reads its parent folder).

## Run it

```bash
cd app
npm install
npm run build
npm run serve
```

Then open http://localhost:3100. `npm run build` reads the course and writes the site to `out/` (about 1,300 pages, 20 to 30 seconds, about 480 MB because every file of every topic is its own page). `npm run serve` serves `out/`.

For editing the app itself, `npm run dev` starts a development server on http://localhost:3000.

## After you change a lesson

The content is read at build time. Edit a Markdown file in `lessons/`, run `npm run build` again and restart `npm run serve`. Your progress stays in the browser and is not affected.

If the app folder is somewhere else, set `COURSE_ROOT` to the course folder: `COURSE_ROOT=/path/to/course npm run build`.

## What each screen does

| Screen | What it does |
|---|---|
| Dashboard | Continue where you left off, topics and hours done, revision due today, progress per module, recent notes. |
| Roadmap | 16 modules and every step in build order, with status, estimated hours, job-description tags and which earlier topics each builds on. Filter by title, id or tag (for example `R3`). |
| Topic page | Tabs for each file in the taught order (lesson, lab, exercise, debug, solution, rubric, quiz, interview, cheat sheet, sources, review, code check), a study-path stepper, a table of contents, notes, a bookmark, and the completion boxes. |
| Solution gate | The solution stays hidden until you tick that you attempted the exercise and the debug task. |
| Quiz | One question at a time. Reveal the answer, mark yourself right or wrong. The score is saved with the date. Below 70% puts the topic in the revision queue. |
| Rubric | The rubric items become a checklist you tick as you grade your own work. |
| Interview cards | Per topic, or across all topics with a module filter, a “Weak only” filter and shuffle. Keys: Space reveals, 1 / 2 / 3 rates, arrows move. A Weak rating puts the topic in the revision queue. |
| Cheat sheets | One page per topic, a grid by module, and a print page for each module (each sheet starts on a new page). |
| Search | Full-text search over lessons, cheat sheets, interview questions, labs and exercises (section titles and the start of each section). |
| Labs and projects | Module labs, and the three projects with their milestones. |
| Progress | Per-module progress, the revision queue, quiz scores over time, weak areas, skipped topics and bookmarks. |
| Settings | Export, import and delete your progress. The Theme button in the menu cycles system, dark and light. |

**Completion rule.** A topic is complete only when you tick both “I explained it back” and “My exercise passed”. Labs and milestones have one “passed” box. Reading never completes anything.

**Revision queue.** A Weak interview rating or a quiz below 70% starts a cycle. The topic comes back after 1, 3, 7 and 21 days. “I reviewed it” moves it to the next interval.

**Content honesty labels.** Each topic shows its review status (from the status block at the top of its `review.md`) and how many items are open. Pages with code carry a note that the content team did not run the code and what the small-model check covered, with a link to the topic's code-check file.

## Where your progress is

In your browser's local storage under `course-app:progress:v1`. It stays on this device and browser. To move to another device or keep a backup, use Settings → Download progress file, then Import on the other side. If you clear the browser's site data, the progress is gone, so export now and then.

## Tests

```bash
npm test            # unit tests: parsers, progress rules, the revision schedule, content loading, link rewriting
npm run typecheck   # TypeScript
npm run build && npm run serve   # in one terminal
node scripts/smoke.mjs           # in another: checks that every screen and the data files load
```

The unit tests read the real course folder, so they also catch a content change that breaks the app (for example a topic with no cheat sheet or a prerequisite that points nowhere).

## How it is built

- Next.js (App Router, static export) with TypeScript. Tailwind CSS is installed; most styling is plain CSS with design tokens in `src/app/globals.css`.
- `src/lib/content.ts` reads the course at build time: the topic list from `curriculum/TOPICS.md`, hours from `ROADMAP.md`, files from the lesson folders.
- `src/lib/markdown.ts` renders Markdown (remark and rehype), highlights code and rewrites links between course files to app routes. Diagrams (Mermaid) and copy buttons are added in the browser.
- `src/lib/parse.ts` turns quiz, interview and rubric files into interactive pieces. If a file does not match a known layout, the app shows the whole file as normal text instead. Today that is 3 of 87 quizzes, 1 of 87 interview files and 6 of 109 rubrics.
- `src/lib/progress.ts` holds all progress rules. Storage sits behind a small `StorageAdapter` interface, so a database and sign-in can replace the browser storage later without touching the rest.

## Known limits

- **Search** covers section titles and the first part of each section, not the full text of every file, to keep the index at about 6 MB.
- **Raw HTML** inside a Markdown file is dropped. A few lessons use it in tables and the text around it still shows.
- **Interactive quiz, interview and rubric** depend on the layout of those files. New files that follow a different layout fall back to plain text until the parsers in `src/lib/parse.ts` learn them.
- **One browser, one device.** There is no sync. Use export and import.
- **Narrow screens.** The module list is hidden and the side panel (completion boxes, notes, contents) moves below the page. Checked at about 440 px wide, not on a real phone.
- **No code runner and no AI tutor.** Code in the lessons runs in your own terminal.
- **Accessibility** was designed for (keyboard navigation, a skip link, visible focus, landmarks, labels on form controls) but has not been audited with a screen reader or an automated checker, and colour contrast was not measured.

## Going public later

This version is for personal use. A public version would need sign-in and a database behind `StorageAdapter`, a privacy policy and terms, a check of how the quoted documentation may be reused, rate limits, error monitoring and backups. Deploying anywhere is a separate step that needs your approval; nothing here deploys.
