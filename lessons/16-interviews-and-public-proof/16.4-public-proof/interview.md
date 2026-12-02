# 16.4 Interview questions

Ten questions on publishing a project and presenting it: five original (1 to 5) and five senior-level ones added 2026-11 (6 to 10, after the first five). For each: what a strong answer contains, and a common weak answer.

---

## 1. "You are about to make a project public. Walk me through what you do first."

**Strong answer contains**
- Start from a fresh repository with a new history, copying only what should be public, because old commits can hold secrets, real data or client names.
- Run gitleaks over the repository and read the exit code (only `0` is clean).
- A manual search for what scanners cannot know: hostnames, employer and client names, real tickets, personal data. Confirm test data is invented.
- Rotate any key that ever touched the repository.
- Check pipeline logs, because they become public too.
- Create the repository private, run the reviewer test, then make the change yourself after an explicit decision.

**Common weak answer:** "I run a secret scanner and then click make public." It trusts one tool, ignores history, and has no gate.

---

## 2. "A key was committed and later deleted. Is it safe?"

**Strong answer contains**
- No. The key is still in the old commit and publishing publishes it.
- Rotate or revoke first, because once rotated it can no longer be used, and this is the only step that works on copies and forks you cannot reach.
- Then use a fresh repository, or rewrite history with `git-filter-repo`, force push and contact GitHub Support.
- Knows the limits: other people's clones cannot be cleaned, and an old clone pushed back can restore the data.

**Common weak answer:** "Delete the line and commit." Or "rewrite history", with no mention of rotation.

---

## 3. "GitHub has secret scanning and push protection. Why do more?"

**Strong answer contains**
- Scanners match known patterns, not meaning. A client's name is not a secret format.
- Secret scanning on a public repository runs once it is public, so the secret is already visible.
- User push protection applies only on GitHub.com and to public repositories, so it is no net for a private push.
- The local scan before publishing is the one safeguard you control. Add a pre-commit hook so mistakes are caught before they enter history.

**Common weak answer:** "They are enough." Or "I do not trust GitHub" with no reasons.

---

## 4. "How do you know a reviewer can run your project?"

**Strong answer contains**
- Clone into an empty folder, follow only the README, and time it. Aim for a first passing test in under 10 minutes.
- Offers a mock, no-key route and says in the README that a real run needs the reviewer's own `ANTHROPIC_API_KEY`.
- Names the curse of knowledge: the places you get stuck are what you forgot to write.
- README has specific numbered steps, named variables, and real expected output. Links are relative.
- Evidence, not claims: measured numbers, cost, number of runs, and a limits section naming one real failure.

**Common weak answer:** "It works on my machine, and the README says to install the requirements."

---

## 5. "Give me the 10-minute version of your project."

**Strong answer contains**
- One idea the listener keeps, said in one sentence before building any slide.
- A shape that fits the time: about 1 minute on the problem, 2 on design with one diagram, 3 on a demo, 2 on results plus one real failure, 1 on a decision and its trade-off, 1 on next steps. (This shape is the content team's suggestion, not from a source. A candidate may use another that fits ten minutes.)
- Measured numbers and one honest failure, which show judgement.
- Rehearsed aloud with a timer, and a recorded fallback demo because live demos fail.
- Willing to say what they gave up for a decision.

**Common weak answer:** a tour of every feature, no numbers, no failure, and a live demo with no fallback that runs over time.

---

## Senior-level questions (added 2026-11, deepening)

## 6. "Your agent project is public and strangers can open pull requests. Design its CI."

**Strong answer contains**
- Triggers are `push` and `pull_request`. No `pull_request_target`, which runs in the base repository context and may have write access and secrets. If it is truly needed (labelling or commenting), it must never check out or run the pull request's code.
- Know the baseline: apart from `GITHUB_TOKEN`, secrets are not passed to runners for fork-triggered workflows, and the token is read-only on fork pull requests. Fork runs may need maintainer approval. Admits the page did not say which contributors need it.
- `permissions: contents: read` at the top, raised per job only when needed.
- No `ANTHROPIC_API_KEY` in any public workflow. Tests run in mock mode (`USE_MOCK=1`), with real-model tests marked `live` and skipped.
- `uv sync --locked` so a stale lockfile fails.
- Untrusted input such as a pull request title goes through an `env:` variable, not inline in a `run` script.
- Badge added only when green, using the workflow file name. Logs are public, so nothing sensitive may be printed.
- Labels the mock-mode design as the candidate's own practice, not a documented standard.

**Common weak answer:** "Put the API key in secrets and run the real tests on every pull request." It ignores that forks do not get secrets, that logs are public, and that a stranger's code would be running next to the key.

---

## 7. "How do you stop your public agent repository from costing a reviewer, or you, money by surprise?"

**Strong answer contains**
- Default to mock mode. Live runs need an explicit `--live` flag.
- A hard call or token cap in code, and a printed worst-case cost estimate before a live run, using a current price the candidate looked up.
- Tell reviewers to set their own Console spend limit before running evals. The candidate sets their own too, below the tier cap (Start $500, Build $1,000, Scale $200,000 a month).
- Knows the two failures. A limit you set returns 400 `invalid_request_error`. The tier cap returns 429 `rate_limit_error` with `enforced_spend_limit_reached` and no `retry-after`, so SDK retries fail. So a retry wrapper must not loop on that error.
- Honest about limits: nothing in the docs read protects a third party's key, API-set spend limits are an early-access preview, and the cap design is the candidate's own advice.

**Common weak answer:** "I put a note in the README saying it costs money." No default safety, no cap, and no knowledge of how the limits fail.

---

## 8. "Pick a licence for this repository and defend it. What would change your answer?"

**Strong answer contains**
- Starts from the three routes on choosealicense.com: use the community's licence if there is one, MIT if you want simple and permissive, GPL-3.0 if you care about sharing improvements.
- Defends a choice with specifics. MIT: short, permissive, only licence and copyright notice as a condition, no patent grant listed. Apache-2.0: express patent grant from contributors, "state changes" condition, patent licences end for a user who sues over the Work. GPL-3.0: strong copyleft, same licence for larger works, disclose source.
- Says what would change it: wanting an explicit patent grant (Apache-2.0), wanting derived works to stay open (GPL), an employer or community rule that overrides the choice.
- Knows the no-licence default: all rights reserved, others may not copy, distribute or make derivative works, and public is not the same as open source.
- Notes it is not legal advice, and that employer rules are checked first.

**Common weak answer:** "MIT because everyone uses it", with no reasoning about patents or conditions, or "no licence, so it is free for all".

---

## 9. "Your reviewer says your project 'doesn't run'. How do you make reproducibility a property of the repository and not of your laptop?"

**Strong answer contains**
- Commit `uv.lock` and `.python-version` (with a version number, not "latest"). Do not commit `.venv`.
- One setup command and one test command in the README, with the real expected output.
- CI runs `uv sync --locked`, so a stale lockfile becomes an error. Explains `--locked` against `--frozen`, and that a lockfile goes stale when metadata changes, not when new versions appear.
- Understands that a lockfile pins packages, not the model: a live model's answers are not repeatable, so a mock mode gives the reviewer a deterministic run.
- Names a tag or commit for the reviewer to check out. Optionally a minimal `devcontainer.json` (`image`, maybe `postCreateCommand`) with no keys in `containerEnv` or `remoteEnv`.
- Tests it by cloning into an empty folder, following only the README, and timing it.
- Is honest that Dockerfile routes and mock-mode patterns have no official source here.

**Common weak answer:** "Pin requirements.txt and it works on my machine." No lockfile check, no model caveat, no test from an empty clone.

---

## 10. "Ten minutes, a mixed audience, and your demo breaks on stage. How do you handle it?"

**Strong answer contains**
- One idea in a sentence, built before the slides. Opens with motivation and an example, never an outline slide, and ends on the summary slide, which stays up during questions, not on future work.
- Paces by a range, because the sources disagree (one slide per minute against about two minutes per slide): roughly 5 to 10 slides, a long demo counting as one. Rehearsal with a timer decides.
- Slide hygiene: six or seven lines at most, fonts at least 16 pt, numbered slides, a backup copy of the slides.
- Demo risk: a recorded fallback ready to play, laptop screen blanker off, not relying on the battery.
- Adapts to audience: a hiring manager wants the problem and result, an engineer wants the design and failure.
- Questions: repeat the question, answer cost, failure and "why not X" in two sentences, and say "I don't know" rather than inventing.
- Labels the 10-minute split as their own suggestion, not from a source.

**Common weak answer:** a talk that tours every feature, starts with an agenda, has no fallback, and makes up answers under pressure.
