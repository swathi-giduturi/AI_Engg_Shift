# Resources 8.2: Memory: within a task, across sessions, and what should never be stored

Researched 2026-11-25. Pages below were opened in this run. platform.claude.com pages are the Claude API docs; code.claude.com pages are Claude Code and Agent SDK docs. Prerequisite lessons exist: /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.3-sessions-and-state/lesson.md (section 3.5 table: Continue = `continue_conversation=True`, Resume = `resume=session_id`, Fork = `resume` plus `fork_session=True`; section 3.2: sessions save the conversation, not the files) and /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.1-context-engineering/lesson.md (section 3.6 four techniques; 3.9 context editing = server-side beta clearing of old tool results via `clear_tool_uses_20250919`; 3.10 compaction = summarize older history and continue from the summary; 3.12 introduces the memory tool and says 8.2 teaches it in full). Use those terms and point to those sections.

## 1. Key facts

1. The memory tool "lets Claude store and retrieve information across conversations in a directory of memory files. Claude can create, read, update, and delete files that persist between sessions." https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
2. The memory tool is client-side: Claude requests file operations, your application runs them and returns the result in a `tool_result` block. "Memory lives entirely in your application." https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
3. Enable it with the tools entry `{"type": "memory_20250818", "name": "memory"}`. The `name` must be `memory`; you do not define an input schema. No beta header is needed for the tool itself. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
4. `/memories` is a prefix your handler maps onto real storage (a per-user directory or database keys). A later conversation continues from the same memory when it sends the same `tools` entry and your handler serves the same store. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
5. When the tool is in `tools`, the API adds a system-prompt instruction automatically: "IMPORTANT: ALWAYS VIEW YOUR MEMORY DIRECTORY BEFORE DOING ANYTHING ELSE." and "ASSUME INTERRUPTION: Your context window might be reset at any moment, so you risk losing any progress that is not recorded in your memory directory." https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
6. Six commands your handler must implement (each is the `command` field in the tool_use `input`): `view` (list a directory 2 levels deep, or show a file with line numbers; optional `view_range` `[start, end]`, `-1` = to end), `create` (new file; params `path`, `file_text`), `str_replace` (params `path`, `old_str`, `new_str`; `new_str` optional, omitted deletes `old_str`), `insert` (params `path`, `insert_line`, `insert_text`; `0` inserts at start), `delete` (file or directory, recursive), `rename` (params `old_path`, `new_path`). https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
7. Reference return strings (the page says these are "recommended behaviors and return strings: Claude reads whatever text your tool result contains, so you can return different strings"): create success `File created successfully at: {path}`; str_replace success `The memory file has been edited.` followed by a snippet of the edited file with line numbers; insert success `The file {path} has been edited.`; delete success `Successfully deleted {path}`; rename success `Successfully renamed {old_path} to {new_path}`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
8. Reference error strings: view missing path `The path {path} does not exist. Please provide a valid path.`; create existing `Error: File {path} already exists`; str_replace on a missing file `Error: The path {path} does not exist. Please provide a valid path.` (note the added "Please provide a valid path." compared with insert/delete/rename); str_replace not found ``No replacement was performed, old_str `{old_str}` did not appear verbatim in {path}.``; str_replace duplicate ``No replacement was performed. Multiple occurrences of old_str `{old_str}` in lines: {line_numbers}. Please ensure it is unique``; insert bad line ``Error: Invalid `insert_line` parameter: {insert_line}. It should be within the range of lines of the file: [0, {n_lines}]``; delete/rename missing `Error: The path {path} does not exist`; rename into existing `Error: The destination {new_path} already exists`. The docs say these are recommended behaviors; Claude reads whatever text you return. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
9. To signal an error, set `is_error` to `true` on the `tool_result` and put the message in `content`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
10. `view` of a directory prints `Here're the files and directories up to 2 levels deep in {path}, excluding hidden items and node_modules:` then `{size}\t{path}` lines, including a line for the directory itself (the docs example shows `4.0K\t/memories` first) and human-readable sizes such as `5.5K`, `1.2M`; tab between size and path. A lesson exercise that uses raw byte sizes and no root line is a deliberate simplification, not the docs format. `view` of a file prints `Here's the content of {path} with line numbers:` then lines with a 6-character right-aligned number, a tab, then the text; 1-indexed. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
11. The first `view /memories` on an empty store is not an error. Where the SDK ships `BetaLocalFilesystemMemoryTool`, it "creates the memory root before Claude's first call and returns the list header followed by a single size-and-path line for the empty directory itself" (so not the header alone). `delete` and `rename` of the `/memories` root itself should be rejected. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
12. "Corrected" memory flow in this API: Claude edits an existing file with `str_replace` (example in docs: `old_str` "Favorite color: blue" to `new_str` "Favorite color: green"), removes stale files with `delete`, reorganises with `rename`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
13. Path traversal is the main security risk. "A malicious path such as `/memories/../../secrets.env` can reach files outside the `/memories` directory. Your implementation must validate every path in every command." Safeguards listed: paths start with `/memories`; resolve to canonical form and verify it stays inside; reject `../` and `..\\`; watch for URL-encoded `%2e%2e%2f`; use `pathlib.Path.resolve()` and `relative_to()` in Python. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
14. Sensitive data: "Claude usually refuses to write sensitive information to memory files. For stronger guarantees, add validation that strips sensitive data before your handler writes the file." https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
15. Other handler duties from the docs: cap memory file size, consider capping characters returned by `view` and let Claude page with `view_range`, and periodically delete memory files not accessed in a long time (memory expiration). https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
16. You can steer what is written, for example "Only write down information relevant to <topic> in your memory system." To reduce clutter, the docs suggest adding: "when editing your memory folder, always try to keep its content up-to-date, coherent and organized. You can rename or delete files that are no longer relevant. Do not create new files unless necessary." https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
17. SDK helpers: Python subclass `BetaAbstractMemoryTool`; ready-made local-disk `BetaLocalFilesystemMemoryTool` (Python import `from anthropic.tools import BetaLocalFilesystemMemoryTool`; TypeScript `betaMemoryTool` plus `BetaLocalFilesystemMemoryTool.init("./memory")`). Helpers live in the SDK beta namespace (`client.beta.messages.tool_runner`). https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
18. Memory plus context tools: memory pairs with context editing and compaction. The two pages word where edits run differently, so each is cited for its own wording: the memory-tool page says "Context editing clears specific tool results on the client. Compaction automatically summarizes the whole conversation on the server when the conversation approaches the context window limit." The context-editing page says "Context editing is applied server-side before the prompt reaches Claude. Your client application maintains the full, unmodified conversation history." (see fact 36). The pages are not reconciled on either page. "compaction keeps the active context small... and memory preserves the information that must survive summarization." https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
19. Multisession pattern from the docs: an initializer session sets up a progress log, a feature checklist and a reference to any startup script; later sessions read these files first; each session updates the progress log before ending. "Mark a feature complete only after end-to-end verification confirms it works, not when the code is written." https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
20. Two scopes in the Anthropic article. Within a task: "Structured note-taking, or agentic memory, is a technique where the agent regularly writes notes persisted to memory outside of the context window." (Re-checked 2026-11-26: the page has no "that are" before "persisted". An earlier draft of this fact, and lesson.md sections 1 and 3.2, quoted it with "that are"; that wording is NOT supported by the page and must be corrected there.) The article says this simple pattern "allows the agent to track progress across complex tasks" (examples there: a Claude Code to-do list, a custom agent keeping a NOTES.md file). Across sessions: the article says Anthropic "released a memory tool in public beta" (with the Sonnet 4.5 launch) "that makes it easier to store and consult information outside the context window through a file-based system", and the next sentence, "This allows agents to build up knowledge bases over time, maintain project state across sessions, and reference previous work without keeping everything in context." On the page, "This" follows the memory-tool sentence, so it is most naturally read as describing the memory tool (the page does not name the referent explicitly). Quotes are fragments; the page is the source. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
21. Agent SDK sessions are different from memory: a session is the conversation history (prompt, tool calls, tool results, responses) written to disk. "Sessions persist the conversation, not the filesystem." https://code.claude.com/docs/en/agent-sdk/sessions
22. Resume options on `query()` options: `continue_conversation=True` (Python) / `continue: true` (TypeScript) resumes the most recent session in the directory; `resume=<session_id>` resumes a specific one; `fork_session=True` copies history into a new session. The ID comes from `ResultMessage.session_id`. https://code.claude.com/docs/en/agent-sdk/sessions
23. Session files are stored at `~/.claude/projects/<encoded-cwd>/*.jsonl` (or under `$CLAUDE_CONFIG_DIR/projects/`), are local to the machine, and old transcripts are deleted after `cleanupPeriodDays`. https://code.claude.com/docs/en/agent-sdk/sessions and https://code.claude.com/docs/en/memory
24. Docs offer a "don't rely on session resume" option: capture results you need as application state and pass them into a fresh session's prompt; "This is often more robust than shipping transcript files around." https://code.claude.com/docs/en/agent-sdk/sessions
25. Claude Code auto memory (a product example of cross-session memory): Claude writes notes itself, four `type` values in file frontmatter: `user` (role, expertise, preferences), `feedback` (corrections and confirmed approaches), `project` (ongoing work and decisions not derivable from code or git), `reference` (where to find outside information). https://code.claude.com/docs/en/memory
26. Auto memory storage: `~/.claude/projects/<project>/memory/` with a `MEMORY.md` index (one line per memory) plus one topic file per memory. Only the first 200 lines or 25KB of `MEMORY.md` load at session start; topic files are read on demand. Memory files are excluded from the `cleanupPeriodDays` sweep. Files are machine-local and plain markdown you can edit or delete; `/memory` browses them. https://code.claude.com/docs/en/memory
27. Auto memory skips what Claude can derive from the codebase (architecture, file paths, debugging fixes) and anything CLAUDE.md already says. Disable with `autoMemoryEnabled: false` in settings or env var `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`; relocate with `autoMemoryDirectory`. https://code.claude.com/docs/en/memory
28. CLAUDE.md and auto memory are context, "They aren't enforced configuration." To block an action regardless of what Claude decides, use a `PreToolUse` hook. https://code.claude.com/docs/en/memory
29. The Python SDK example system prompt for memory says "DO NOT just store the conversation history", "Store facts about the user and their preferences", "Keep memories up-to-date - remove outdated info, add new details as you learn them". https://github.com/anthropics/anthropic-sdk-python/blob/main/examples/memory/basic.py

### 1b. Key facts: memory types, consolidation, memory tool in depth (added 2026-11)

Researched 2026-11-26. Evidence for the request: /Users/coschool/Documents/Agentic_AI_engg/curriculum/GAP_ANALYSIS.md gap M10 ("Memory types (semantic, episodic, procedural), extraction and consolidation, the memory tool"; evidence L04-#1 module 4, L04-#2, L04-#3, L03-#2 lesson 13; JD P3; fix "Extend 8.2", +1 h). Facts 30 to 34 name the same memory tool as facts 1 to 19 and add detail not listed there.

30. Three memory types by what is stored (LangChain concepts page): Semantic = facts and concepts ("the retention of specific facts and concepts"; agent example: facts about a user). Episodic = past events or actions ("recalling past events or actions"; agent example: past agent actions, often implemented as few-shot examples). Procedural = rules for performing tasks ("remembering the rules used to perform tasks"; the page says "For AI agents, procedural memory is a combination of model weights, agent code, and agent's prompt"; in practice this is often the system prompt, which is our summary, not the page's wording). The page also says "Although the analogy isn't perfect, examining human memory types can be insightful." and "Semantic memory is a term from psychology, referring to storing facts and knowledge," (the page sentence continues; fetch tool showed it truncated). https://docs.langchain.com/oss/python/concepts/memory
31. Recall scope on the same page: short-term memory is thread-scoped (message history within a session, persisted in LangGraph via checkpoints); long-term memory "is shared across conversational threads" and is stored in custom namespaces. This maps onto the 8.2 lesson's "within a task" and "across sessions" scopes. https://docs.langchain.com/oss/python/concepts/memory
32. Two semantic-memory formats: a profile is a single continuously updated document about one entity (updating it can become error-prone as it grows); a collection is many narrower documents continuously updated and extended (less information lost, but the page says the model "must now delete or update existing items in the list, which can be tricky" and that searching the list is more complex; i.e. updating and searching the collection is more complex). https://docs.langchain.com/oss/python/concepts/memory
33. Two write timings: hot path (memories created during the run; available at once and visible, but adds latency and gives the agent another task) and background (a separate task; the page says it "eliminates latency in the primary application, separates application logic from memory management"; downside: "infrequent updates may leave other threads without new context"). https://docs.langchain.com/oss/python/concepts/memory
34. LangMem guide, extraction and consolidation: each memory operation takes conversations plus the current memory state, prompts an LLM to expand or consolidate that state, and returns the updated state (`create_memory_manager`, setting `enable_inserts` controls whether new memories may be added; profiles are updated in place). Collections must reconcile new information with existing beliefs: the system may delete or invalidate outdated memories, or update and consolidate them. Page says over-extraction reduces precision and under-extraction reduces recall. Same page defines the types as: semantic = facts that "ground an agent's responses" (collections and profiles); episodic = successful interactions kept as learning examples (situation, reasoning, why it worked); procedural = how the agent behaves, starting from system prompts and refined through feedback. Hot path vs background (reflecting after the conversation ends or goes idle; no response latency, delayed updates, suited to higher recall). https://langchain-ai.github.io/langmem/concepts/conceptual_guide/
35. Mapping to Claude Code auto memory (this is a comparison, not stated by the docs): the four `type` values in fact 25 are `user`, `feedback`, `project`, `reference`; the docs do not use the words semantic, episodic or procedural. https://code.claude.com/docs/en/memory
36. Memory tool, context editing link: enable `memory_20250818` alongside the context-editing edit `clear_tool_uses_20250919` in one request. The page says: "When your conversation context approaches the configured clearing threshold, Claude receives an automatic warning to preserve important information." (Saving that information to memory files before results are cleared is our paraphrase, not the page's words.) On where edits run, the page says: "Context editing is applied server-side before the prompt reaches Claude. Your client application maintains the full, unmodified conversation history. You do not need to sync your client state with the edited version." Note: the memory-tool page says "Context editing clears specific tool results on the client." The two pages differ in wording (see fact 18); cite each for its own wording. https://platform.claude.com/docs/en/build-with-claude/context-editing
37. Context editing status: beta, header `anthropic-beta: context-management-2025-06-27`. The page recommends server-side compaction for most long-running conversations. Edit types: `clear_tool_uses_20250919` (clears oldest tool results) and `clear_thinking_20251015` (manages thinking blocks; must be listed first when combined). https://platform.claude.com/docs/en/build-with-claude/context-editing
38. `clear_tool_uses_20250919` parameters and defaults: `trigger` (default 100,000 `input_tokens`; or `tool_uses`), `keep` (default 3 tool uses), `clear_at_least` (default none), `exclude_tools` (default none; tool names never cleared), `clear_tool_inputs` (default `false`). Cleared results become placeholder text; clearing invalidates cached prefixes. Responses carry `context_management.applied_edits`. https://platform.claude.com/docs/en/build-with-claude/context-editing
39. Memory tool details not in facts 1 to 19: the tool description tells Claude `create` "creates or overwrites" (so expect `create` on existing paths; returning the error is the reference behavior, overwriting is a valid choice); `view` of text files longer than 16,000 characters is truncated by Claude's tool description; images `.jpg`, `.jpeg`, `.png` may be viewed; file view line limit error `File {path} exceeds maximum line limit of 999,999 lines.`; `str_replace` or `insert` on a directory path returns the "file does not exist" error. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
40. Supported platforms for the memory tool are listed as stable on Claude API, Amazon Bedrock, Claude Platform on AWS, Claude Models on Google Cloud and Microsoft Foundry; page says it is eligible for zero data retention (excluding Covered Models) and HIPAA readiness. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
41. The Claude memory tool is not itself a memory-type system or a consolidation engine. The docs only give you files plus the six commands; any typed folders (for example facts, episodes, procedures) and any consolidation pass (merge duplicates, delete stale, rewrite) are your design. The docs' nearest guidance is the prompt "always try to keep its content up-to-date, coherent and organized" (fact 16) and expiring unused files (fact 15). https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
43. Zero data retention definition (data-retention page, opened 2026-11-26): "Under a Legacy ZDR arrangement, Anthropic does not store customer prompts or responses at rest after the API response is returned." The page says ZDR is enabled per organization and is requested through the Anthropic sales team. The page's feature table lists Memory tool as Legacy ZDR eligible "Yes", HIPAA "Yes", with the detail "Client-side memory storage where you control data retention." On that page "ZDR" currently means Legacy ZDR; Covered Models require 30-day retention and are not available under Legacy ZDR unless expressly authorized. https://platform.claude.com/docs/en/manage-claude/api-and-data-retention

42. A 2026 survey found via search (snippet only, page not opened) says consolidation of episodes into semantic knowledge is rarely automatic. Not used as a fact; see section 8.

## 2. Setup facts

- Python package: `pip install anthropic` (latest shown on PyPI is 2.14.0, requires Python 3.10+). https://pypi.org/project/anthropic/
- Env var: `ANTHROPIC_API_KEY` (the cURL sample sends it as header `x-api-key: $ANTHROPIC_API_KEY`; the SDK client reads it from the environment). https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
- Memory tool request header in the cURL sample: `anthropic-version: 2026-10-21`; no beta header for the memory tool. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
- Model IDs: the memory-tool page samples use `claude-opus-5-5`; its supported list includes `claude-sonnet-5-5`, `claude-sonnet-5`, `claude-haiku-5-5`, `claude-haiku-4-5-20251001`. The Python SDK example uses `claude-sonnet-5-5`. "The memory tool is available on all Claude 4 and later models." https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool , https://github.com/anthropics/anthropic-sdk-python/blob/main/examples/memory/basic.py
- Agent SDK route (for the "survives a restart" via sessions comparison): `pip install claude-agent-sdk` (0.2.189). https://pypi.org/project/claude-agent-sdk/ (version from the 6.1 brief; see section 4).
- Cost: API calls are billed to the key; no price figure was read in this run. Memory files stored on local disk cost nothing: this is this lesson's own note, NOT supported by the memory-tool page, which (re-opened 2026-11-26) says nothing about cost, pricing or billing; do not cite that page for it. Zero data retention: the page's data-handling table says "Eligible (excludes Covered Models)" with the detail "Client-side memory storage where you control data retention"; check https://platform.claude.com/docs/en/manage-claude/api-and-data-retention#model-specific-data-retention-requirements for your model (that page was opened 2026-11-26; see fact 43 for the definition). Zero data retention is not defined on the memory-tool page; use the fact 43 wording. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
- Optional context management in the SDK example needs beta header `context-management-2025-06-27` and edit type `clear_tool_uses_20250919`. https://github.com/anthropics/anthropic-sdk-python/blob/main/examples/memory/basic.py

### 2b. Setup facts for the memory types and consolidation extension (added 2026-11)

- No new install is needed for the memory tool exercises: same `anthropic` package, `ANTHROPIC_API_KEY`, and model IDs as above. Memory-tool page lists `claude-sonnet-5-5` and `claude-opus-5-5` as supported (checked 2026-11-26). https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
- Context editing needs beta header `context-management-2025-06-27`. https://platform.claude.com/docs/en/build-with-claude/context-editing
- LangMem and LangGraph are optional reading only; no install is required for the lesson. Package names and versions were not checked (section 8).
- A consolidation pass is one more model call over the memory files, so it adds token cost per run; no price figure read.

## 3. Reference code

### A. Memory tool with the local filesystem helper (Python), source https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
```python
import anthropic
from anthropic.tools import BetaLocalFilesystemMemoryTool

client = anthropic.Anthropic()
memory = BetaLocalFilesystemMemoryTool(base_path="./memory")

runner = client.beta.messages.tool_runner(
    model="claude-opus-5-5",
    max_tokens=1024,
    messages=[
        {
            "role": "user",
            "content": "Remember that customer Acme Corp prefers email follow-ups.",
        }
    ],
    tools=[memory],
)

final_message = runner.until_done()
print(final_message.content)
```
Changes: Unchanged. (Run it twice in two separate processes, with a second prompt that asks what is remembered, to show memory surviving a restart. That is the lesson's idea, not in the docs.)

### B. Raw tool call and result for a correction (JSON), source https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
Claude's request (docs show this shape for `str_replace`):
```json
{
  "command": "str_replace",
  "path": "/memories/preferences.txt",
  "old_str": "Favorite color: blue",
  "new_str": "Favorite color: green"
}
```
Handler error return (docs shape):
```json
{
  "type": "tool_result",
  "tool_use_id": "toolu_01C4D5E6F7G8H9I0J1K2L3M4",
  "content": "Error: The path /memories/notes.txt does not exist",
  "is_error": true
}
```
Changes: Unchanged. The two blocks are separate snippets on the page, shown together here.

### C. Resume after restart with the Agent SDK (Python), source https://code.claude.com/docs/en/agent-sdk/sessions
```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage

session_id = "..."  # The ID you captured in the previous example


async def main():
    # Earlier session analyzed the code; now build on that analysis
    async for message in query(
        prompt="Now implement the refactoring you suggested",
        options=ClaudeAgentOptions(
            resume=session_id,
            allowed_tools=["Read", "Edit", "Write", "Glob", "Grep"],
        ),
    ):
        if isinstance(message, ResultMessage) and message.subtype == "success":
            print(message.result)


asyncio.run(main())
```
Changes: Unchanged.

### D. Memory tool with context editing in one request (JSON) (added 2026-11), source https://platform.claude.com/docs/en/build-with-claude/context-editing
The page's example request uses a web search tool and shows `context_management.edits`. Shape below keeps the page's `context_management` block and puts the memory tool in `tools`, as the page says to enable both together.
```json
{
  "model": "claude-opus-5-5",
  "max_tokens": 16000,
  "messages": [{"role": "user", "content": "..."}],
  "tools": [{"type": "memory_20250818", "name": "memory"}],
  "context_management": {
    "edits": [
      {
        "type": "clear_tool_uses_20250919",
        "trigger": {"type": "input_tokens", "value": 50000},
        "keep": {"type": "tool_uses", "value": 5}
      }
    ]
  }
}
```
Changes: replaced the `web_search_20250305` tool entry with `{"type": "memory_20250818", "name": "memory"}`; removed the `clear_thinking_20251015` edit; header `anthropic-beta: context-management-2025-06-27` must be sent with the request (not shown in the JSON). Everything else unchanged.

## 4. Versions (checked 2026-11-25)

- Python `anthropic`: 2.14.0, released 2026-11-24, Python 3.10+. https://pypi.org/project/anthropic/
- Python `claude-agent-sdk`: 0.2.189 (released 2026-11-25) as recorded in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.1-agent-sdk-basics/resources.md from https://pypi.org/project/claude-agent-sdk/ ; not re-opened in this run.
- Memory tool type string: `memory_20250818`; `anthropic-version` header shown in docs: `2026-10-21`. Page `featureMetadata` status: `stable`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
- Claude Code auto memory limits: first 200 lines or 25KB of `MEMORY.md`. https://code.claude.com/docs/en/memory

Versions added 2026-11-26: memory tool type `memory_20250818` and `anthropic-version: 2026-10-21` unchanged on the memory-tool page; context editing is beta with `context-management-2025-06-27`, edit types `clear_tool_uses_20250919` and `clear_thinking_20251015`. https://platform.claude.com/docs/en/build-with-claude/context-editing

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Memory tool (Claude API docs) | https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool | Commands, return strings, security, multisession pattern, helpers | 2.2 loop, 8.1 | 45 min | Essential |
| Effective context engineering for AI agents | https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents | Why notes outside the window; structured note-taking | 8.1 | 20 min | Essential |
| Work with sessions (Agent SDK) | https://code.claude.com/docs/en/agent-sdk/sessions | Continue, resume, fork, where transcripts live, cross-host options | 6.3 | 25 min | Essential |
| How Claude remembers your project | https://code.claude.com/docs/en/memory | CLAUDE.md vs auto memory, `MEMORY.md`, memory types, limits | 3.3 | 25 min | Optional |
| Python SDK memory example | https://github.com/anthropics/anthropic-sdk-python/blob/main/examples/memory/basic.py | Runnable chat loop with `BetaLocalFilesystemMemoryTool` and context clearing | 2.2 | 15 min | Optional |

Added 2026-11 (all opened 2026-11-26):

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| LangChain concepts: Memory | https://docs.langchain.com/oss/python/concepts/memory | Semantic, episodic, procedural; short vs long-term; profile vs collection; hot path vs background | 8.2 base | 20 min | Essential (for memory types) |
| LangMem conceptual guide | https://langchain-ai.github.io/langmem/concepts/conceptual_guide/ | Extraction manager, consolidation and reconciliation, hot path vs background | 8.2 base | 20 min | Optional |
| Context editing (Claude API docs) | https://platform.claude.com/docs/en/build-with-claude/context-editing | `clear_tool_uses_20250919` parameters, pairing with the memory tool | 8.1 | 20 min | Essential (for the memory-tool pairing) |

## 6. Maturity

Emerging. The memory tool is marked `stable` in the docs and has a fixed type string, but the helper classes live in the SDK beta namespace and the SDKs are young. How much to store, when to expire and how to avoid wrong or poisoned memories have no settled standard. Treat the file-based pattern as established in the docs and everything about memory quality as emerging.

Added 2026-11: the memory tool and file-based memory are Established in the docs (stable). The semantic/episodic/procedural labels are an Established vocabulary: terms from psychology (human memory research; see fact 30 for the LangChain page's quotes, including "Although the analogy isn't perfect"), used by LangChain docs, but automatic extraction and consolidation have no settled standard: Emerging. Context editing is labelled beta by its page.

## 7. Team advice, not from the docs

- Teach three layers and keep them separate: working notes inside one task (a plain file or list), cross-session memory (durable files), and the transcript (session). A resumed session is not memory; it replays the old conversation, which grows context.
- Never store: API keys, passwords, tokens, personal data beyond what the feature needs, raw customer records, and anything the model got from untrusted tool output without review. Reason: a memory file is read back into context in later runs, so a stored injected instruction becomes a persistent attack. The docs cover sensitive data and path traversal, not this poisoning case.
- Do not store facts the agent can re-derive cheaply (file contents, code structure); the Claude Code docs say auto memory skips these.
- Make every memory entry carry a date and a source so the agent can judge staleness; supports "corrected" requirement.
- Write handler code with a hard check: resolve path, confirm it is inside the base directory, reject otherwise, and add a test that `/memories/../x` is refused.
- For the exercise, prove "survives a restart" by running two separate Python processes and printing the memory directory between them. Prove "updated and corrected" by showing the file text before and after a `str_replace`.
- Fallback if the learner has no API key budget: write a fake model that emits scripted memory tool_use blocks against the same handler to test the handler.
- 8.1 link (8.1 lesson sections 3.8, 3.9, 3.10, 3.12): memory is a way to load information only when needed; context editing and compaction are defined there. 6.3 link (6.3 lesson sections 3.2, 3.5): session resume vs memory, choose by whether the data must outlive the conversation.

### 7b. Team advice for the memory types and consolidation extension (added 2026-11)

- Teach the three types as folders inside `/memories` (for example `/memories/facts/`, `/memories/episodes/`, `/memories/procedures/`). This layout is a teaching choice, not a Claude requirement (see fact 41).
- Consolidation exercise: run a separate "consolidator" model call that reads all files and proposes merges, deletions and rewrites; apply them through the same path-validated handler; keep a backup copy and show a before/after diff. Never let consolidation silently drop a user correction; keep the newest correction and its date.
- Run consolidation in the background or at session end, not on every turn, to avoid latency and cost (trade-off from fact 33).
- Test extraction for both failure modes in fact 34: over-extraction (junk memories) and under-extraction (missed facts), using a short scripted conversation.
- Do not store secrets in any of the three types; episodes (past transcripts) are the likeliest place for them to leak in.

## 8. Could not verify

- The Python `BetaAbstractMemoryTool` method names and the exact constructor defaults of `BetaLocalFilesystemMemoryTool` (only `base_path` seen in docs; the SDK example calls it with no argument and also `clear_all_memory()` and `execute(...)`); source file not opened.
- `claude-agent-sdk` version re-check today (taken from the 6.1 brief).
- Whether the Agent SDK itself exposes the API memory tool; not stated on pages opened.
- Only the compaction page was not opened; its mentions in the memory-tool page and the SDK example are used. (The context editing page was opened on 2026-11-26; see the update below.)
- Model pricing.
- Update 2026-11-26: the context editing page has now been opened (first 100,000 of 102,146 characters read; last 2,146 not read). The compaction page was still not opened.
- Added 2026-11: https://langchain-ai.github.io/langgraph/concepts/memory/ returned only "Redirecting..."; the content was read at https://docs.langchain.com/oss/python/concepts/memory instead. LangChain and LangMem are community/vendor sources, not Anthropic docs. No Anthropic page defining semantic, episodic or procedural memory was found. The 2026 survey on consolidation (arXiv, from a search snippet) was not opened. The LangMem package version and `create_memory_manager` signature were not checked. The Claude Code memory page was fetched for consolidation wording but only a preview was read; no consolidation feature was confirmed there.
