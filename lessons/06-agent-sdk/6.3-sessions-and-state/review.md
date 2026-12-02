# Review — 6.3 Sessions and state: saving, resuming, recovering

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 1
- Open items: 2 (Blockers: 0)
- New problems from the fixes: none

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/resources.md: Fact 27, lesson.md section 6 'Duplicates' bullet and lab.md Step 19 MiniStore.append: the dedupe rule leaves out 'keep every entry that has no uuid' and 'a call that times out isn't retried'. MiniStore indexes e["uuid"] directly, so an entry without a uuid raises KeyError. Step 19 also labels the dropped-batch point 'our reasoning', but the session-storage page states it. Left alone on purpose because it is Minor. FIX: Add both rules to fact 27 and to lesson section 6. In Step 19, use e.get("uuid") and skip the dedupe check when there is no uuid. Replace the 'our reasoning' label with the documented quote: 'On a run resumed from the store, a dropped batch has no surviving copy once the run ends.' Cite https://code.claude.com/docs/en/agent-sdk/session-storage.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/lab.md: The Step 19 intro says the team did not see the Python key and entry types, or whether the methods are async. The session-storage page shows `class SessionStore(Protocol)` with async `append` and `load`, and `SessionKey` as a TypedDict. The learner is not told that the real interface is async. Left alone on purpose because it is Minor. FIX: Replace the sentence with: the real SessionStore is a Protocol whose append and load are async def; SessionKey is a TypedDict (project_key, session_id, optional subpath); MiniStore is synchronous to keep the demo simple. Add the signatures to resources fact 25 with the session-storage URL.

## History
### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 3 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 21 run, 10 passed, 0 reported failures before fixes; not run: Of 21 tagged Python blocks, 11 were not run to completion. Block 7 (lab Step 11) ran in an empty folder and stopped at max() on zero sessions; its prerequisite (sessions from lab steps 1 to 9) is missing, so it is not a code failure. Blocks 1, 2, 3, 6, 8, 9, 10 and 11 call the live SDK or a model: py_compile OK only, not run. Block 20 is a fragment using undefined ask/client: py_compile OK, not run. Block 21 (cheatsheet fragment with top-level await) fails py_compile as a snippet, not a runnable file. No API key was used and no package was installed. Results and per-block details are appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/code-check.md under "## Deepening run (2026-11-27)". Work folders: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/6.3/
- Links checked: 1) https://code.claude.com/docs/en/agent-sdk/python matched. Read both halves (chars 0-100000 and 100000 to the end). Confirmed: resume_session_at text and the 0.2.137 requirement; the fork_session() signature, with ForkSessionResult documenting only session_id; the fork not including file checkpoints; interrupt() not clearing the buffer, with aborted_streaming/aborted_tools; the max_budget_usd text 'totals restored from a resumed session don't count'; the ResultError attributes and the 0.2.140 requirement; the triage order 'check data["stop_reason"] first, then terminal_reason, then subtype'; subtype "success" on a failed final request and on a refusal; PostToolUseFailure is_interrupt and interrupt() not firing it. 2) https://code.claude.com/docs/en/agent-sdk/session-storage matched. Confirmed: two required and four optional methods; dual-write; 3 attempts then mirror_error; the startup throw with checkpointing or persistSession:false; resume-from-store temp config dir and the empty-store behaviours; Python apiKeyHelper 'Not logged in'; 503 raw entries / 18 messages; fork rewriting sessionId and remapping UUIDs; the conformance suite usage; the store-backed Python helpers. The brief omits 'keep every entry that has no uuid', 'a timed-out call isn't retried' and the async Python Protocol (items 2 and 3). 3) https://code.claude.com/docs/en/agent-sdk/troubleshooting matched. Confirmed: the ProcessError text and the fixed 'Error output' line plus the stderr callback; ResultError subclassing ProcessError, so it must be caught first; the plain Exception before 0.2.140; the 'Claude Code returned an error result: <the CLI's own error report>' form; the TypeScript exit/signal messages; 'Not connected. Call connect() first.'; the CLIJSONDecodeError pickup steps (disconnect first, then resume with the init data["session_id"], continue_conversation only for one-conversation apps).

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/lesson.md — Section 5 run.py and its 'What this prototype does not do' list; also exercise.md R4/R5/R6 and solution.md A.1 job_runner.py and A.4 'Known limits': The older and newer parts of the topic contradict each other. The new section 3.14 and the section 4 decision table say a ResultError can carry subtype "success": a refusal has stop_reason "refusal", and a failed final request has its cause in terminal_reason, e.g. "api_error". Both are confirmed on the Python reference: "A failed final request has subtype "success" and its cause in terminal_reason". Section 3.14 even warns: "If your run.py saves status=subtype, a failed run could be recorded as "success" and never resumed." But run.py still does exactly that and then returns 'Task already finished.' on the next start. The exercise also requires status = subtype and an early return on "success". Neither the 'does not do' list nor solution A.4 names this limit. A learner who follows the main sample can never resume such a failed run, which works against the stated outcome ('continue correctly'). FIX: Add a bullet to 'What this prototype does not do' in lesson section 5 and to solution.md A.4: 'A run that ends on a refusal or a failed final request can still have subtype "success"; this script saves it as done. Check stop_reason and terminal_reason (3.14) before saving success.' Optionally, in exercise R4, have the except ResultError branch overwrite the status when data["stop_reason"] == "refusal" or terminal_reason == "api_error". Cite the Python reference ResultError section.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/resources.md — Fact 27 (store writes best-effort); lesson.md section 6 'Duplicates' bullet; lab.md Step 19 MiniStore.append and its 'Why' paragraph: The session-storage page's dedupe rule is incomplete in the brief and the lesson. The page says to "deduplicate by entry.uuid in your append() implementation, and keep every entry that has no uuid", and that "A call that times out isn't retried". The lab's MiniStore indexes e["uuid"] directly, so an entry with no uuid would raise KeyError. Real adapters copied from this pattern would be wrong. Step 19 also calls 'a later resume from the store could miss part of the conversation' 'our reasoning, not a documented sentence'. The page states it: "On a run resumed from the store, a dropped batch has no surviving copy once the run ends." FIX: In fact 27 and lesson section 6, add 'keep every entry that has no uuid' and 'a timed-out append is not retried'. In Step 19, change the dedupe line to skip the check when 'uuid' is not in the entry (e.g. use e.get("uuid")). Replace the 'our reasoning' label with the documented quote and the session-storage URL.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/lab.md — Step 19 intro ('The content team did not see the exact Python types of the key and the entries, or whether the real methods are async'); resources.md section 8: resources.md says the session-storage page was re-read in full. That page shows the Python interface: class SessionStore(Protocol) with async def append(self, key: SessionKey, entries: list[SessionStoreEntry]) -> None and async def load(...) -> list[SessionStoreEntry] | None, plus SessionKey as a TypedDict with project_key, session_id and NotRequired subpath. So the 'not seen' statement is out of date, and the learner is not told that the real methods are async. The synchronous MiniStore is fine as a stand-in, but it should say how it differs from the real interface. FIX: Replace the sentence with: 'The real Python SessionStore is a Protocol whose append and load are async def; SessionKey is a TypedDict (project_key, session_id, optional subpath). MiniStore is synchronous to keep the demo offline-simple.' Add the signatures to resources fact 25 with the session-storage URL.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/resources.md by adding. Key facts went from 30 to 78 (new subsections 1b-1h). I also added 3 reference code samples (D, E, F), setup facts, version-gated facts, 6 resources, extra team advice and could-not-verify items. Existing facts are unchanged. The Grep tool was disabled, so I read DEPTH_AUDIT.md directly. The 6.3 audit bullets are in section 2b of that file.

Audit bullets:
- File checkpointing (enable_file_checkpointing, rewind_files): VERIFIED
- resume_session_at, fork_session() helper, session helper return types: PARTLY VERIFIED. `ForkSessionResult` shows only `session_id`, and the `SDKSessionInfo`/`SessionMessage` field tables were seen but not the dataclass bodies. The TypeScript reference was not opened.
- Graceful shutdown (SIGTERM/SIGINT, interrupt(), what a killed process leaves): PARTLY VERIFIED. `interrupt()`, the process-exit errors and the CLI's "tool not re-run" statement are documented. Signal handling and what a hard-killed process leaves in the JSONL are not documented.
- Idempotency of side-effecting tools on resume: NOT VERIFIED. No official page covers it; section 7 is our advice, plus a vendor statement.
- Concurrency and per-tenant session directories: VERIFIED
- Durable-execution alternatives: PARTLY VERIFIED. Only the Diagrid vendor page was opened; no official Temporal plugin for the Claude Agent SDK was found.
- Hosting sessions in containers/serverless: PARTLY VERIFIED. Containers are covered by the hosting page; serverless has no dedicated page.
- Compaction and resume (PreCompact hook): VERIFIED
- Shallow: session store adapters: VERIFIED from the docs page. The adapter source files were not opened.
- Shallow: ClaudeSDKClient: VERIFIED
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/. Each added heading is marked "(added 2026-11, deepening)". Nothing was run.

**What I added:** Every audit item is covered, with names, parameters, samples and failure modes.
- Concept sections 3.9–3.17: checkpointing and rewind, `resume_session_at`, `fork_session()`, helper types, `ClaudeSDKClient`, interrupt, crash and errors, idempotency and durable execution, compaction, concurrency and retention.
- Seven new code samples (5.2–5.7 and a tenant-isolation snippet).
- Subprocess model, store adapters, hosting and multi-tenant material in sections 4 and 6.
- Sections 7–10: new limits and alternatives, mistakes 13–23, three explain-it-back prompts, and new sources.

**Changed:** I replaced "not covered/not documented" statements where resources.md now has the material. Cheatsheet gets sections 6b plus two one-liners.

**Code check:** Neither the folder's code-check.md nor the CODE_CHECK.md 6.3 row lists a failure, so I changed nothing for it. Grep was disabled, so I read DEPTH_AUDIT.md by line ranges.

**Unverified or my own:**
- SIGTERM handling and the bytes a hard kill leaves in the JSONL.
- Serverless specifics and adapter source code.
- Idempotency and durable-execution engines (Diagrid is a vendor page only).
- Samples 5.4 (graceful shutdown) and 5.5 (idempotency ledger) are our designs.
- `add_signal_handler` in 5.4 is ordinary asyncio, not from resources.md.
- The "Emerging" label on the added features is mine.
- Practice Builder: Practice set extended for 6.3 in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/. Nothing was run. Grep was disabled, so I read files directly.

lesson.md and resources.md already covered the audit bullets, so I only extended the practice files. They had no code-check failures. The lab already had Steps 11 to 18.

Added, all marked "(added 2026-11, deepening)":
- lab.md: Step 19, an offline session-store dedupe demo with expected output.
- exercise.md: Part 2, `hardening.py` with an offline checker (21 checks).
- debug.md: Part 2, a fourth fault (no drain after `interrupt()`) with an offline repro.
- solution.md: reference answers A.5 and B.7.
- rubric.md: must-haves M17 to M21, quality items Q11 to Q13, and gaps under all four headings.
- quiz.md: questions 11 to 15.
- interview.md: senior questions 6 to 9.

Not verified: the real SDK type of the store key and whether its methods are async. The Step 19 `MiniStore` is labelled a stand-in.


## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 21 run, 10 passed, 0 reported failures before fixes; not run: Of 21 tagged Python blocks, 11 were not run to completion. Block 7 (lab Step 11) ran in an empty folder and stopped at max() on zero sessions; its prerequisite (sessions from lab steps 1 to 9) is missing, so it is not a code failure. Blocks 1, 2, 3, 6, 8, 9, 10 and 11 call the live SDK or a model: py_compile OK only, not run. Block 20 is a fragment using undefined ask/client: py_compile OK, not run. Block 21 (cheatsheet fragment with top-level await) fails py_compile as a snippet, not a runnable file. No API key was used and no package was installed. Results and per-block details are appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/code-check.md under "## Deepening run (2026-11-27)". Work folders: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/6.3/
- Links checked: 1) https://code.claude.com/docs/en/agent-sdk/hosting matched. Checked: subprocess model, the three kinds of state on local disk, the four session patterns, the Hybrid quote and code, 1 GiB/5 GiB/1 CPU, the agents-per-host formula, consistent hashing on sessionId, about $0.05/hour, the known-limitations table including CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS, the multi-tenant recipe and per-tenant key prefix, TypeScript env replaces vs Python env merges, and the OTEL variables. The CLAUDE_CODE_PROJECT_DIR_NAME conditions are on the page but missing from resources.md (item 1). 2) https://code.claude.com/docs/en/agent-sdk/file-checkpointing matched. Checked: Write/Edit/NotebookEdit tracking, conversation not rewound, replay-user-messages, the tool-result UUID filter, the ProcessTransport error, both error messages and their causes, the CLI form and its success text, the limitations table, and skippedLinks with v2.1.216. Reference code D is copied verbatim. 3) https://code.claude.com/docs/en/sessions matched. Checked: "saved continuously", interrupted tools not rerun, background-work notes, background Bash/monitor tasks not restored, what loads after compaction, -p/SDK sessions left out of the picker and --continue, cross-project lookup with exactly one match and the "No conversation found with session ID" text, two concurrent resumes losing messages plus --fork-session, 30-day retention and cleanupPeriodDays, CLAUDE_CODE_TRANSCRIPT_LOCAL_GC, CLAUDE_CODE_SKIP_PROMPT_HISTORY, --no-session-persistence, 200-character truncation plus hash, and the CLAUDE_CODE_PROJECT_DIR_NAME rules (1-64 characters, needs CLAUDE_CONFIG_DIR, read from the shell environment so a settings env block cannot set it, v2.1.234). Audit bullets checked one by one, all closed or honestly marked as unverifiable: checkpointing (3.9, 5.2, lab 13); resume_session_at, fork_session() and helper types (3.10, 3.11, lab 11-12, ForkSessionResult fields marked unseen); graceful shutdown and kills (3.13, 5.4, lab 7 and 15, SIGTERM handling marked undocumented); idempotency (3.15, 5.5, lab 16, exercise H2); concurrency and per-tenant directories (3.17, section 6, lab 18, exercise H3); durable execution (3.15, vendor only, Temporal marked unverified); containers and serverless (section 6, serverless marked as no dedicated page); compaction and PreCompact (3.16, 5.6, lab 17); store adapters (section 6 in depth, adapter sources marked unopened); ClaudeSDKClient (3.12).

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/resources.md — Section 1f, fact 64 (multi-tenant isolation recipe): Section 6 of the lesson ("One session directory per tenant") gives two conditions for CLAUDE_CODE_PROJECT_DIR_NAME: use it only when each config directory serves one working directory, and only when you do not pass a SessionStore. Fact 64 does not record either condition. The hosting page does say this ("When each config directory serves one working directory and you don't pass a SessionStore, you can also set CLAUDE_CODE_PROJECT_DIR_NAME in env to keep the transcript paths under it short"), so the claim is true, but the brief does not back it. FIX: Add that sentence, quoted, to fact 64 with the hosting URL. Also add the stated purpose: keeping transcript paths short.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/debug.md — Part 2, repro_stop.py FakeClient.interrupt(); also exercise.md check_part2.py consume() (S1): The fakes give the interrupted turn's ResultMessage the subtype "error_during_execution". No page in resources.md says which subtype an interrupted turn has. The lesson documents only terminal_reason (aborted_streaming / aborted_tools), and lab Step 15 says outright that "the docs do not say which subtype goes with it". This is a small contradiction between the old and new parts, although it does not change the outcome of either check. FIX: Add a comment at both places: "subtype is illustrative; the docs give only terminal_reason for interrupted turns, see lab notes row 6". Or use a neutral placeholder subtype.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/lesson.md — Section 5.4, graceful-shutdown sample: ClaudeAgentOptions(max_turns=20): The sample sets no max_budget_usd. The lesson's own advice (section 6, and resources section 7) is to set both max_turns and max_budget_usd on every run so cost stays bounded. The lab's term.py adds the budget, so the lesson and the lab differ. FIX: Use ClaudeAgentOptions(max_turns=20, max_budget_usd=0.50), matching lab Step 15.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/lesson.md — Section 3.17, 'Concurrent resume' bullet; also mistake 20: The bullet credits the advice "Add fork_session=True (CLI: --fork-session) to each" to the CLI sessions page. That page only describes the CLI flag --fork-session for two terminals or two claude -p runs. Applying it to the SDK option is an inference, and the lesson does not label it as one. FIX: Add "(the SDK equivalent fork_session=True is our mapping; the page names the CLI flag)" to 3.17 and to mistake 20.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/resources.md by adding. Key facts went from 30 to 78 (new subsections 1b-1h). I also added 3 reference code samples (D, E, F), setup facts, version-gated facts, 6 resources, extra team advice and could-not-verify items. Existing facts are unchanged. The Grep tool was disabled, so I read DEPTH_AUDIT.md directly. The 6.3 audit bullets are in section 2b of that file.

Audit bullets:
- File checkpointing (enable_file_checkpointing, rewind_files): VERIFIED
- resume_session_at, fork_session() helper, session helper return types: PARTLY VERIFIED. `ForkSessionResult` shows only `session_id`, and the `SDKSessionInfo`/`SessionMessage` field tables were seen but not the dataclass bodies. The TypeScript reference was not opened.
- Graceful shutdown (SIGTERM/SIGINT, interrupt(), what a killed process leaves): PARTLY VERIFIED. `interrupt()`, the process-exit errors and the CLI's "tool not re-run" statement are documented. Signal handling and what a hard-killed process leaves in the JSONL are not documented.
- Idempotency of side-effecting tools on resume: NOT VERIFIED. No official page covers it; section 7 is our advice, plus a vendor statement.
- Concurrency and per-tenant session directories: VERIFIED
- Durable-execution alternatives: PARTLY VERIFIED. Only the Diagrid vendor page was opened; no official Temporal plugin for the Claude Agent SDK was found.
- Hosting sessions in containers/serverless: PARTLY VERIFIED. Containers are covered by the hosting page; serverless has no dedicated page.
- Compaction and resume (PreCompact hook): VERIFIED
- Shallow: session store adapters: VERIFIED from the docs page. The adapter source files were not opened.
- Shallow: ClaudeSDKClient: VERIFIED
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/. Each added heading is marked "(added 2026-11, deepening)". Nothing was run.

**What I added:** Every audit item is covered, with names, parameters, samples and failure modes.
- Concept sections 3.9–3.17: checkpointing and rewind, `resume_session_at`, `fork_session()`, helper types, `ClaudeSDKClient`, interrupt, crash and errors, idempotency and durable execution, compaction, concurrency and retention.
- Seven new code samples (5.2–5.7 and a tenant-isolation snippet).
- Subprocess model, store adapters, hosting and multi-tenant material in sections 4 and 6.
- Sections 7–10: new limits and alternatives, mistakes 13–23, three explain-it-back prompts, and new sources.

**Changed:** I replaced "not covered/not documented" statements where resources.md now has the material. Cheatsheet gets sections 6b plus two one-liners.

**Code check:** Neither the folder's code-check.md nor the CODE_CHECK.md 6.3 row lists a failure, so I changed nothing for it. Grep was disabled, so I read DEPTH_AUDIT.md by line ranges.

**Unverified or my own:**
- SIGTERM handling and the bytes a hard kill leaves in the JSONL.
- Serverless specifics and adapter source code.
- Idempotency and durable-execution engines (Diagrid is a vendor page only).
- Samples 5.4 (graceful shutdown) and 5.5 (idempotency ledger) are our designs.
- `add_signal_handler` in 5.4 is ordinary asyncio, not from resources.md.
- The "Emerging" label on the added features is mine.
- Practice Builder: Practice set extended for 6.3 in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/. Nothing was run. Grep was disabled, so I read files directly.

lesson.md and resources.md already covered the audit bullets, so I only extended the practice files. They had no code-check failures. The lab already had Steps 11 to 18.

Added, all marked "(added 2026-11, deepening)":
- lab.md: Step 19, an offline session-store dedupe demo with expected output.
- exercise.md: Part 2, `hardening.py` with an offline checker (21 checks).
- debug.md: Part 2, a fourth fault (no drain after `interrupt()`) with an offline repro.
- solution.md: reference answers A.5 and B.7.
- rubric.md: must-haves M17 to M21, quality items Q11 to Q13, and gaps under all four headings.
- quiz.md: questions 11 to 15.
- interview.md: senior questions 6 to 9.

Not verified: the real SDK type of the store key and whether its methods are async. The Step 19 `MiniStore` is labelled a stand-in.


- Status: PASS with minor items
- Review rounds: 1
- Open items: 5 (Blockers: 0)
- Links checked by reviewer: 1) https://code.claude.com/docs/en/agent-sdk/sessions matched (continue/resume/fork, session_id capture, storage path, v2.1.223 lookup, persistSession/CLAUDE_CODE_SKIP_PROMPT_HISTORY, "often more robust", V2 API removal in 0.3.142). 2) https://code.claude.com/docs/en/agent-sdk/agent-loop matched (result subtypes, raise after error result, cost fields, prompt_suggestion trailing, compact_boundary and CLAUDE.md, Stop hook); one small discrepancy, init is not always first (item 1). 3) https://code.claude.com/docs/en/agent-sdk/session-storage matched (SessionStore methods, dual-write, 3 attempts then mirror_error, no deletes, startup throw, InMemorySessionStore, copy-in examples). Also confirmed: Python SDK reference (query vs ClaudeSDKClient, interrupts, fork_session wording, model/max_budget_usd text, list_sessions signatures, SystemMessage.data is a dict, init key undocumented as the lesson admits), models overview (claude-sonnet-5-5 at $2 / $10 per MTok and other IDs and prices), and PyPI (claude-agent-sdk 0.2.189, 25 Nov 2026, Python 3.10+). I also traced the reference job_runner.py against check_offline.py (30 checks) and the debug scenarios by hand, and they pass as stated.

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/lesson.md — Section 3.3 ("The first message in the stream is an init SystemMessage"); also lab.md Step 3 ("before anything else"): The agent-loop page says hook lifecycle messages from SessionStart/Setup hooks arrive BEFORE the init message, so init is not always the first message. FIX: Say "an early init SystemMessage" and in lab Step 3 change "before anything else" to "before any AssistantMessage or the result".
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/resources.md — Section 2 (budget bullet) and Section 8 / lesson.md Section 7 'Undocumented' list: The Python reference says of max_budget_usd: "Counts only the call's own spend; totals restored from a resumed session don't count." The resources and lesson never record this, so a resumed run gets a fresh budget. It is documented, but the lesson treats limit carry-over as wholly unknown and uses 0.50 for both runs. FIX: Add this as a sourced fact (Python SDK reference, max_budget_usd row). In lesson.md Section 7, narrow the undocumented item to turn counts only. Optionally note that the budget does not carry over on resume.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/lab.md — Step 1 (SESSION_DIR command) and lesson.md 3.4: The sessions page says that when the encoded working-directory name is over 200 characters, Claude Code truncates it and appends a hash. The lesson and lab omit this, so the shell one-liner fails for a deeply nested folder. The "If ls finds nothing" note only partly covers it. FIX: Add one sentence to 3.4 and to the Step 1 troubleshooting note: for names over 200 characters, match the first 200 characters of the encoded name.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/lab.md — Step 5, "You should see": The step says "No function has two docstrings", but the commands (grep -c "def " and counting triple quotes) cannot prove that. 16 triple quotes could come from a mix of single and double docstrings. FIX: Tell the learner to read utils.py (already instructed) and check by eye that each def has exactly one docstring. Or add `grep -c '^    """' utils.py` expecting 8, if the docstrings are one-liners.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/lab.md — Step 0, item 3 ("the way you learned in topic 1.6"): Topic 1.6 is not in 6.3's listed prerequisites (6.1 only). The lesson's Section 2 says nothing else is assumed. FIX: Either say "as in 6.1", or state in one line how to export the key (`export ANTHROPIC_API_KEY=...` in the shell, per the quickstart) so nothing outside 6.1 is assumed.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/resources.md with all 8 sections and 30 key facts. The TOPICS.md notes had nothing for 6.3. Could not verify: npm page (403), so the TypeScript version (v0.3.332) comes from GitHub releases with no year shown. I read only the first 100,000 of 165,705 characters of the Python SDK reference, and did not open the TypeScript reference or the example session-store adapter repos. Not documented in the pages I read: how max_turns counts after a resume, and what a mid-tool-call kill leaves in the session file.
- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/lesson.md

  Missing from the brief:
  - Exact key for the session ID inside Python `SystemMessage.data`.
  - What a hard kill leaves in the session file.
  - Whether `max_turns` carries over on resume.
  - JD.md was not an input; the R1 wording is copied from the 2.2 lesson.

  Unsure of:
  - `message.data.get("session_id")` in the example is my reading, flagged in the lesson.
  - `max_budget_usd=0.50` is illustrative.
  - The example is exactly 40 lines.
  - The 6.1 lesson.md does not exist yet; I used its resources.md.
- Practice Builder: Wrote rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/. lab.md, exercise.md, debug.md and solution.md were already in the folder. I read them, found them consistent with lesson.md and resources.md, and left them unchanged.

The rubric's 16 must-haves follow the 30 offline checks in exercise.md.

I did not re-check the exercise code or the offline check kit, and none of it was run. Facts the sources leave open (the key holding the ID in `SystemMessage.data`, `num_turns` after a resume, state after a hard kill) are handled as lab notes and called out as undocumented.
