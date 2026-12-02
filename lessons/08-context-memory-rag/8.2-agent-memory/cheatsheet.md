# 8.2 Cheat sheet: Agent memory

**What it is:** memory is information the agent writes outside the context window (working notes, or files a handler serves across sessions) so it survives a restart. Nothing is stored inside the model. Maturity: memory tool and file pattern **Established** (stable); type labels **Established** vocabulary; automatic extraction, consolidation and memory quality **Emerging**.

## 1. Key terms

| Term | Meaning |
|---|---|
| Working notes | Notes written outside the context window during one task (`NOTES.md`, to-do list). Lasts one task. |
| Cross-session memory | Durable files later conversations read. Lasts until deleted. |
| Transcript / session | Saved conversation history. "Sessions persist the conversation, not the filesystem." |
| Memory tool | Client-side Claude API tool: create, read, update, delete files under `/memories`. |
| Handler | Your code that maps `/memories` to real storage and runs the six commands. |
| Path traversal | `../` style path escaping the memory folder. Main security risk. |
| Semantic memory | Facts and concepts (facts about a user). |
| Episodic memory | Past events or actions, often few-shot examples. |
| Procedural memory | Rules for doing tasks (weights, code, prompt; often the system prompt). |
| Profile / collection | One continuously updated doc per entity / many narrow docs. |
| Hot path / background | Write during the run / write in a separate task. |
| Extraction / consolidation | Pull memories from a conversation / reconcile new facts with stored ones. |
| Memory poisoning | Injected text saved to memory, read back every later run. Lesson's advice, not in docs. |
| Memory expiration | Periodically delete files not accessed for a long time. |

Type words come from LangChain/LangMem, not Anthropic. Claude Code files use `user`, `feedback`, `project`, `reference`.

## 2. How it works

1. Send request with `{"type": "memory_20250818", "name": "memory"}` in `tools`.
2. API adds to the system prompt: "IMPORTANT: ALWAYS VIEW YOUR MEMORY DIRECTORY BEFORE DOING ANYTHING ELSE." and "ASSUME INTERRUPTION: Your context window might be reset at any moment, so you risk losing any progress that is not recorded in your memory directory."
3. Claude sends `tool_use` `command: "view"`, `path: "/memories"` (empty store is not an error).
4. Handler validates the path (every path, every command).
5. Handler maps `/memories` to real storage and runs the command.
6. Handler returns text in `tool_result`; on failure `is_error: true`.
7. Claude does the task, writes what must survive (`create`, `insert`, `str_replace`).
8. Process ends, files stay. A new process with the same `tools` entry and same store resumes at step 1.

```text
Conversation ends/idles -> consolidator call (separate model call; backup first)
  reads all files -> proposes merge/delete/rewrite
  -> same path-validated handler applies -> before/after diff shown
```

## 3. Syntax and commands

Six commands (`command` field of tool_use input):

| Command | Params |
|---|---|
| `view` | `path`; optional `view_range` `[start, end]` (`-1` = to end). Dir = 2 levels deep. |
| `create` | `path`, `file_text` |
| `str_replace` | `path`, `old_str`, `new_str` (omit = delete `old_str`) |
| `insert` | `path`, `insert_line` (`0` = start), `insert_text` |
| `delete` | `path` (recursive) |
| `rename` | `old_path`, `new_path` |

```python
import anthropic
from anthropic.tools import BetaLocalFilesystemMemoryTool
client = anthropic.Anthropic()
memory = BetaLocalFilesystemMemoryTool(base_path="./memory")
runner = client.beta.messages.tool_runner(
    model="claude-opus-5-5", max_tokens=1024,
    messages=[{"role": "user", "content": "Remember that customer Acme Corp prefers email follow-ups."}],
    tools=[memory])
final_message = runner.until_done()
```

Docs-run status: not run by the content team; you run it in the lab. Helpers are in the SDK beta namespace. `BetaAbstractMemoryTool` (subclass for own handler): method names not verified.

Correction (raw block) and error result:

```json
{"command": "str_replace", "path": "/memories/preferences.txt",
 "old_str": "Favorite color: blue", "new_str": "Favorite color: green"}
{"type": "tool_result", "tool_use_id": "toolu_01C4D5E6F7G8H9I0J1K2L3M4",
 "content": "Error: The path /memories/notes.txt does not exist", "is_error": true}
```

Path check (docs safeguards, on every path in every command): paths must start with `/memories`; resolve to canonical form with `pathlib.Path.resolve()` and verify it stays inside the memory directory with `relative_to()`; reject `../` and `..\\`; watch for URL-encoded `%2e%2e%2f`. Example attack: `/memories/../../secrets.env`.

Reference strings (recommended, not required): `File created successfully at: {path}`; `The memory file has been edited.`; `Successfully deleted {path}`; `Error: File {path} already exists`; `No replacement was performed, old_str ... did not appear verbatim in {path}.`; multiple matches: `No replacement was performed. Multiple occurrences ...`.

Memory plus context editing (beta header `anthropic-beta: context-management-2025-06-27`). Learning prototype, not run by the content team, and the lab does not send this request. Check it against the context editing docs before use:

```json
"tools": [{"type": "memory_20250818", "name": "memory"}],
"context_management": {"edits": [{
  "type": "clear_tool_uses_20250919",
  "trigger": {"type": "input_tokens", "value": 50000},
  "keep": {"type": "tool_uses", "value": 5}}]}
```

Claude Code auto memory: `~/.claude/projects/<project>/memory/`, `MEMORY.md` index, `/memory` to browse, `autoMemoryEnabled: false`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, `autoMemoryDirectory`. Sessions: `~/.claude/projects/<encoded-cwd>/*.jsonl`; `resume=session_id`, `continue_conversation=True`, `fork_session=True`.

## 4. Decision rules

- Use memory files when data must outlive the conversation; not when it fits one context window and nothing must outlast it.
- Use a session resume to get the whole conversation back; not for facts that must last (machine-local, transcripts get cleaned up).
- Use application state passed into a fresh prompt when you can capture results in code ("often more robust than shipping transcript files around").
- Use a profile for simple semantic memory; a collection when losing less matters and you accept harder update/search.
- Use hot path writes for immediate, visible memory; background for no response latency (but delayed updates may leave other threads without new context).
- Run consolidation in background or at session end; not every turn.
- Use a `PreToolUse` hook for rules that must hold; not memory or CLAUDE.md ("They aren't enforced configuration").
- Do not store: secrets, unneeded personal data/raw customer records, unreviewed untrusted tool output, cheaply re-derivable facts, the raw conversation. (Beyond sensitive data and traversal, this list is the lesson's advice.)

## 5. Common mistakes

- Calling a resumed session "memory" -> write lasting facts to memory files or app state.
- No path validation -> `resolve()` + `relative_to()` on every command; test `/memories/../x` is refused.
- Trusting the model to keep secrets out ("usually" refuses) -> strip sensitive data in the handler.
- Storing the conversation -> store facts and preferences, keep them up to date.
- Correction adds a line instead of replacing -> `str_replace` or `delete`; diff before/after.
- Success reported when nothing changed -> `is_error: true` plus clear message.
- Second run reads a different store (relative `base_path`) -> fixed location, same `tools` entry.
- Memory only grows -> cap size, cap `view`, expire files, "Do not create new files unless necessary".
- Saving untrusted tool output -> review first, record a source on each entry.
- Expecting the tool to type/merge memories -> design folders and consolidation yourself.
- Consolidation drops a correction -> backup, keep newest correction and its date, apply via validated handler.
- Context cleared before notes saved -> pair memory with `clear_tool_uses_20250919`; use `exclude_tools`.

## 6. Numbers and limits

- Tool type string `memory_20250818`; `name` must be `memory`; no beta header for the tool itself (memory-tool docs).
- `view` of dirs: 2 levels deep; Claude's tool description truncates text files over 16,000 characters (memory-tool docs).
- `clear_tool_uses_20250919` defaults: `trigger` 100,000 `input_tokens`, `keep` 3 tool uses, `clear_at_least` none, `exclude_tools` none, `clear_tool_inputs` false (context-editing docs). Context editing is beta; clearing invalidates cached prefixes.
- Claude Code `MEMORY.md`: only first 200 lines or 25KB load at session start (Claude Code memory docs).
- No prices read; the lesson gives no cost figures. Consolidation = one extra model call per pass.

## 7. Real-world use, limits and alternatives

**Real-world use**

- Storage is per user and you own it: map `/memories` to a per-user directory or database keys. Memory tool is listed as ZDR-eligible (excludes Covered Models); check your model.
- Handler duties beyond the six commands: validate every path, strip sensitive data, cap file size, consider capping `view` output (page with `view_range`), expire files not accessed for a long time.
- Steer with the system prompt: "always try to keep its content up-to-date, coherent and organized ... Do not create new files unless necessary."
- Long tasks: initializer session sets a progress log and feature checklist; later sessions read them first. "Mark a feature complete only after end-to-end verification confirms it works, not when the code is written."

**Limits**

- Memory is context, not a rule: "They aren't enforced configuration." Use a `PreToolUse` hook to block actions.
- Model refusal to store secrets is "usually", not a guarantee; validate in the handler.
- Memory can be wrong or stale; no settled standard for memory quality.
- Poisoning is not covered by the docs; the defence is the lesson's advice.
- SDK helpers (`BetaLocalFilesystemMemoryTool`, tool runner) are in the beta namespace.
- Local files (auto memory, sessions) are machine-local.
- The tool does not type or consolidate memory; consolidation can cost a model call and drop a correction.
- Extraction trade: over-extraction lowers precision, under-extraction lowers recall.
- Context editing is beta and breaks cached prefixes.

**Alternatives**

| Alternative | Gives | Trade-off |
|---|---|---|
| Working notes file (`NOTES.md`, to-do list) | Progress inside one task | Not designed to outlive the task |
| Session resume | Whole conversation back | Conversation only, not filesystem; machine-local; transcripts cleaned up |
| Application state in a fresh prompt | You choose what to keep, in code | Agent cannot add to it by itself |
| Compaction alone | Small active context | A summary; does not preserve what must survive |
| Background memory manager (LangMem) | Extraction and consolidation as a library step | Separate framework, versions not checked; Emerging |

**When not to use memory:** the task fits in one context window and nothing must outlive it; the fact is cheaply re-derivable; the data is a secret or unneeded personal data; you need an enforced rule (use a hook or permission rule); you cannot validate paths and content in the handler yet.

## 8. Interview one-liners

1. **How to give an agent memory across a restart?** Write facts outside the context window; e.g. the client-side memory tool plus a handler on a fixed store. Prove it with two processes: write, read, correct.
2. **Session resume vs memory?** Resume replays the whole conversation (context grows, machine-local, cleaned up). Memory returns only chosen facts.
3. **What can go wrong with a file memory tool?** Path traversal, secrets, unbounded growth, false success. Guarantees live in the handler, not the prompt.
4. **Why does "what to store" matter more than for a normal DB?** Memory is read back into context every run, so bad entries and injected text (poisoning) repeat.
5. **What does the memory tool give vs what you build?** Gives: client-side tool, six commands, auto system instruction. You build: types, extraction, consolidation, path safety, secret stripping, size caps, expiry, per-user storage.

## 9. Links

- Memory tool (Essential): https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
- Effective context engineering for AI agents (Essential): https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
- Work with sessions, Agent SDK (Essential): https://code.claude.com/docs/en/agent-sdk/sessions
- LangChain concepts: Memory (Essential, for memory types; the semantic/episodic/procedural labels are LangChain's, not Anthropic's): https://docs.langchain.com/oss/python/concepts/memory
- Context editing, Claude API docs (Essential, for the memory-tool pairing): https://platform.claude.com/docs/en/build-with-claude/context-editing
