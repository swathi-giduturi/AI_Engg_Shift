# 8.2 Memory: within a task, across sessions, and what should never be stored

**Outcome:** you can add memory that survives a restart and show it being read, updated and corrected.

**Maturity:** **Emerging.** The memory tool is marked `stable` in the docs and has a fixed type string, `memory_20250818`. But the SDK helper classes live in the SDK's beta namespace, and there is no settled standard for how much to store, when to expire it, or how to keep wrong or poisoned memories out. Treat the file-based pattern as established in the docs, and everything about memory quality as emerging. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**Cost note:** this topic calls a model, so running the lab has a small cost. This lesson does not give prices; see Anthropic's pricing page for your model. Memory files on your local disk cost nothing. (This is this lesson's own note. The memory-tool page says nothing about cost.)

---

## 1. Why this matters

**In the job description**

- **P3** — "Knowledge of retrieval-augmented generation (RAG), vector databases, and context engineering techniques." Memory is a context engineering technique. It keeps information outside the context window and loads it only when needed. ([context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

**In real systems**

A model keeps nothing between API calls. Everything it knows about your task is in the messages you send. When the program stops, or the context is reset, that knowledge is gone unless something wrote it down.

Memory is that "something". Anthropic's article describes two uses. Within one task, the agent "regularly writes notes persisted to memory outside of the context window". This simple pattern "allows the agent to track progress across complex tasks". Across sessions, the article describes a memory tool that stores information outside the context window in a file-based system. It then says "This allows agents to build up knowledge bases over time, maintain project state across sessions". On the page, "This" follows the memory-tool sentence, so it most naturally describes that tool. ([context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

You will use this again in Lab 8 (memory across sessions) and in Project 3 (12.2), which needs a memory design.

---

## 2. Prerequisites

You need two earlier topics. Terms below follow their lessons.

- **6.3 Sessions and state: saving, resuming, recovering.** You must be able to stop an Agent SDK agent mid-task, restart the program and have it continue. This lesson compares that resume with memory. See the 6.3 lesson, section 3.2 (sessions save the conversation, not the files) and section 3.5 (the table of **continue** = `continue_conversation=True`, **resume** = `resume=session_id`, and **fork** = `resume` plus `fork_session=True`).
- **8.1 Context engineering: budgeting, compaction, loading information only when needed, trimming tool results.** You must know what the context window is and why you keep it small. Memory is one way to load information only when needed. See the 8.1 lesson, section 3.9 (**context editing**: server-side clearing of old tool results, in beta), section 3.10 (**compaction**: summarise older history and continue from the summary) and section 3.12 (which introduces the memory tool and says 8.2 teaches it in full).

This lesson also uses `tool_use` and `tool_result` blocks and the agent loop. Those come from 2.2, which 6.3 and 8.1 already depend on (through 6.1).

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Three things that get called "memory"

People use the word "memory" for three different things. Keep them apart. (This three-way split is this lesson's own teaching structure, not a term from the docs. The sources for each layer are given below.)

| Layer | What it is | How long it lives |
|---|---|---|
| **Working notes** | Notes the agent writes outside the context window during one task. | One task. |
| **Cross-session memory** | Durable files of facts that later conversations read. | Until you or the agent delete them. |
| **Transcript (session)** | The saved conversation history itself. | Until it is cleaned up. |

### 3.2 Working notes: memory within a task

**Structured note-taking**, also called agentic memory, is a technique where the agent "regularly writes notes persisted to memory outside of the context window". The examples given are a to-do list in Claude Code, or a custom agent keeping a `NOTES.md` file. The article says this pattern "allows the agent to track progress across complex tasks". ([context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

Why it helps: in 8.1 (section 3.10) you met **compaction**, a summary that replaces older history so the agent can continue from the summary. A summary can drop details. The docs put the split like this: "compaction keeps the active context small... and memory preserves the information that must survive summarization." ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

### 3.3 Cross-session memory: the memory tool

The **memory tool** is a tool in the Claude API. It "lets Claude store and retrieve information across conversations in a directory of memory files. Claude can create, read, update, and delete files that persist between sessions." ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

Three facts shape everything else.

1. **It is client-side.** A client-side tool is one your application runs (2.2 called this a client tool). Claude requests a file operation. Your application carries it out and returns the result in a `tool_result` block. "Memory lives entirely in your application." ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))
2. **You enable it with one tools entry:** `{"type": "memory_20250818", "name": "memory"}`. The `name` must be `memory`. You do not write an input schema. The tool itself needs no beta header. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))
3. **`/memories` is a prefix, not a real folder.** Your code maps it onto real storage, such as a per-user directory or database keys. The code that does this mapping and runs the file operations is called the **handler**. A later conversation continues from the same memory when it sends the same `tools` entry and your handler serves the same store. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

So "memory" here is ordinary files plus a handler. Nothing is stored inside the model.

### 3.4 The six commands

Claude sends a `tool_use` block whose `input` has a `command` field. Your handler must implement six commands. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

| Command | What it does | Parameters |
|---|---|---|
| `view` | Lists a directory 2 levels deep, or shows a file with line numbers. | `path`; optional `view_range` `[start, end]`, where `-1` means "to the end" |
| `create` | Makes a new file. | `path`, `file_text` |
| `str_replace` | Replaces one piece of text in a file. | `path`, `old_str`, `new_str` (optional; if omitted, `old_str` is deleted) |
| `insert` | Inserts text at a line. | `path`, `insert_line` (`0` = start of file), `insert_text` |
| `delete` | Deletes a file or a directory, recursively. | `path` |
| `rename` | Renames or moves. | `old_path`, `new_path` |

### 3.5 Read, update, correct

The outcome of this topic names three actions. Here is how each maps to commands. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

- **Read:** `view`. When the memory tool is in `tools`, the API adds an instruction to the system prompt automatically: "IMPORTANT: ALWAYS VIEW YOUR MEMORY DIRECTORY BEFORE DOING ANYTHING ELSE." It also says "ASSUME INTERRUPTION: Your context window might be reset at any moment, so you risk losing any progress that is not recorded in your memory directory."
- **Update:** `create` for a new file, `insert` to add to an existing one.
- **Correct:** `str_replace` to change a fact that is wrong, `delete` to remove stale files, `rename` to reorganise. The docs' example changes "Favorite color: blue" to "Favorite color: green".

### 3.6 A session is not memory

In 6.3 (sections 3.2 and 3.5) you resumed an Agent SDK **session**. A session is the conversation history (prompt, tool calls, tool results, responses) written to disk. "Sessions persist the conversation, not the filesystem." ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

The difference matters.

- A resumed session brings back the old conversation. This lesson's reading (not a docs quote): the old history is back in context, so context grows. Memory brings back only the facts someone chose to write down.
- Session files sit at `~/.claude/projects/<encoded-cwd>/*.jsonl`, are local to the machine, and old transcripts are deleted after `cleanupPeriodDays`. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions), [Claude Code memory](https://code.claude.com/docs/en/memory))

Rule of thumb (this lesson's advice, not from the docs): choose by whether the data must outlive the conversation. If it must, it belongs in memory or in your application's own state, not only in a transcript.

### 3.7 What should never be stored

A memory file is read back into context in later runs. So a bad entry does damage again and again. This list is **this lesson's advice**. The docs cover only the first risk (sensitive data) and path traversal (section 4).

Never store:

- **Secrets:** API keys, passwords, tokens.
- **Personal data beyond what the feature needs**, and raw customer records.
- **Anything the model took from untrusted tool output without review.** In 2.2 you met indirect prompt injection: text inside a tool result that tries to give the model instructions. If such text is saved to memory, it is read back in every later run. A one-time attack becomes a persistent one. This is called **memory poisoning**. The docs opened for this lesson do not cover this case.
- **Facts the agent can cheaply re-derive**, such as file contents or code structure. Claude Code's own memory feature skips what Claude can derive from the codebase. ([Claude Code memory](https://code.claude.com/docs/en/memory))
- **The raw conversation.** The Python SDK's example system prompt says "DO NOT just store the conversation history" and "Store facts about the user and their preferences". ([SDK example](https://github.com/anthropics/anthropic-sdk-python/blob/main/examples/memory/basic.py))

On sensitive data the docs say: "Claude usually refuses to write sensitive information to memory files. For stronger guarantees, add validation that strips sensitive data before your handler writes the file." ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool)) Note the word "usually". The model's refusal is not a guarantee. Your handler is.

### 3.8 Memory types: semantic, episodic, procedural (added 2026-11)

Sections 3.1 to 3.7 sorted memory by how long it lives. You can also sort it by what is stored. LangChain's concepts page names three types. The LangChain page borrows these terms from human memory research (it calls semantic memory "a term from psychology") and says "Although the analogy isn't perfect, examining human memory types can be insightful." The three types come from LangChain, not from Anthropic. No Anthropic page defining them was found. ([LangChain memory](https://docs.langchain.com/oss/python/concepts/memory))

| Type | What is stored | Agent example on the page |
|---|---|---|
| **Semantic** | Facts and concepts: "the retention of specific facts and concepts". | Facts about a user. |
| **Episodic** | Past events or actions: "recalling past events or actions". | Past agent actions, often used as few-shot examples (worked examples placed in the prompt; this gloss is the lesson's own). |
| **Procedural** | Rules for doing tasks: "remembering the rules used to perform tasks". | The page says: "a combination of model weights, agent code, and agent's prompt" (in practice, often the system prompt; that last part is this lesson's summary, not the page's wording). |

([LangChain memory](https://docs.langchain.com/oss/python/concepts/memory))

The LangMem guide adds detail. Semantic memories are facts that "ground an agent's responses". Episodic memories are successful interactions kept as learning examples (the situation, the reasoning, why it worked). Procedural memory is how the agent behaves. It starts from the system prompt and is refined through feedback. ([LangMem guide](https://langchain-ai.github.io/langmem/concepts/conceptual_guide/))

The same page splits recall by scope. **Short-term memory** is thread-scoped: the message history within a session. **Long-term memory** "is shared across conversational threads". ([LangChain memory](https://docs.langchain.com/oss/python/concepts/memory)) This matches this lesson's "within a task" and "across sessions" layers.

**Claude Code uses other labels.** Its auto memory files carry a `type` of `user`, `feedback`, `project` or `reference` (section 6). The docs do not use the words semantic, episodic or procedural. Matching them up is a comparison made by this lesson, not a statement from the docs. ([Claude Code memory](https://code.claude.com/docs/en/memory))

### 3.9 Two formats and two write timings (added 2026-11)

For semantic memory, the LangChain page describes two formats. ([LangChain memory](https://docs.langchain.com/oss/python/concepts/memory))

- A **profile** is one document about one entity, updated continuously. Updating it can become error-prone as it grows.
- A **collection** is many narrower documents, updated and extended continuously. Less information is lost, but updating and searching the collection is more complex.

It also describes two write timings. ([LangChain memory](https://docs.langchain.com/oss/python/concepts/memory))

- **Hot path:** memories are created during the run. They are available at once and visible. But this adds latency and gives the agent another task.
- **Background:** a separate task writes them. The page describes this as avoiding latency in the main application and separating memory logic from application logic. The downside, in the page's words: "infrequent updates may leave other threads without new context". In plain terms, delayed updates may leave other threads without new context.

### 3.10 Extraction and consolidation (added 2026-11)

**Extraction** means pulling memories out of a conversation. **Consolidation** means reconciling new information with what is already stored. The LangMem guide describes both as one kind of step. Each memory operation takes the conversations plus the current memory state, prompts an LLM to expand or consolidate that state, and returns the updated state. For collections, new information must be reconciled with existing beliefs. The system may delete or invalidate outdated memories, or update and consolidate them. ([LangMem guide](https://langchain-ai.github.io/langmem/concepts/conceptual_guide/))

Extraction can fail two ways. The page says over-extraction reduces precision (junk memories) and under-extraction reduces recall (missed facts). ([LangMem guide](https://langchain-ai.github.io/langmem/concepts/conceptual_guide/))

The LangMem page also describes a background mode: reflect after the conversation ends or goes idle. There is no response latency. Updates are delayed. It suits higher recall. ([LangMem guide](https://langchain-ai.github.io/langmem/concepts/conceptual_guide/))

### 3.11 What the Claude memory tool does and does not give you (added 2026-11)

The Claude memory tool is not a memory-type system and not a consolidation engine. The docs give you files plus the six commands. Any typed folders and any consolidation pass are your design. The nearest guidance in the docs is the prompt "always try to keep its content up-to-date, coherent and organized" and expiring files that are not accessed. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

Three more details from the tool page. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

- The tool description tells Claude that `create` "creates or overwrites". So expect `create` on paths that exist. Returning the error is the reference behaviour. Overwriting is a valid choice.
- Claude's tool description truncates `view` of text files longer than 16,000 characters. Files that exceed the line limit return `File {path} exceeds maximum line limit of 999,999 lines.`
- `str_replace` or `insert` on a directory path returns the "file does not exist" error.

The tool is listed as stable on the Claude API, Amazon Bedrock, Claude Platform on AWS, Claude Models on Google Cloud and Microsoft Foundry. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**Maturity of this addition:** the memory tool and file-based memory are **Established** in the docs (stable). The three type labels are an **Established** vocabulary. Automatic extraction and consolidation have no settled standard: **Emerging**. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool), [LangChain memory](https://docs.langchain.com/oss/python/concepts/memory))

---

## 4. Architecture and execution flow

### Diagram

```mermaid
sequenceDiagram
    participant U as Your code (loop or tool runner)
    participant M as Claude API
    participant H as Memory handler (your code)
    participant D as Real storage (./memory on disk)

    U->>M: messages + tools=[memory]
    Note over M: API adds "ALWAYS VIEW YOUR MEMORY DIRECTORY" to the system prompt
    M-->>U: tool_use: command=view, path=/memories
    U->>H: run the command
    H->>H: validate the path stays inside /memories
    H->>D: list files
    D-->>H: file list
    H-->>U: result text
    U->>M: tool_result
    M-->>U: tool_use: command=create or str_replace ...
    U->>H: run the command
    H->>D: write the file
    H-->>U: "File created successfully at: ..."
    U->>M: tool_result
    M-->>U: final answer (end_turn)
    Note over D: files stay on disk after the process exits
```

### The three layers side by side

```text
Context window   (gone when the process ends or the context is reset)
      |  agent writes notes
      v
Working notes    NOTES.md, to-do list        -> lasts one task
Memory files     /memories/... via handler   -> lasts across sessions
Transcript       ~/.claude/projects/.../*.jsonl -> the whole conversation, replayed on resume
```

### Step by step

1. **You send the request** with the memory entry in `tools`. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))
2. **The API adds the memory instruction** to the system prompt: view the memory directory first, and assume the context may be reset at any moment. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))
3. **Claude asks to view `/memories`.** This arrives as a `tool_use` block with `command: "view"`. On an empty store this first view is not an error. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))
4. **Your handler validates the path.** Every path in every command must be checked (see "The security check" below). ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))
5. **Your handler maps `/memories` onto real storage and runs the command.** ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))
6. **Your handler returns text in a `tool_result`.** For a directory, the reference output is `Here're the files and directories up to 2 levels deep in {path}, excluding hidden items and node_modules:` followed by `{size}\t{path}` lines. The docs' listing includes a first line for the directory itself (for example `4.0K\t/memories`) and human-readable sizes such as `5.5K` or `1.2M`. For a file, it is `Here's the content of {path} with line numbers:` followed by lines with a 6-character right-aligned line number, a tab, then the text. Line numbers start at 1. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))
7. **Claude does the task and writes what must survive.** It uses `create`, `insert` or `str_replace`. Success strings from the docs include `File created successfully at: {path}` and, for `str_replace`, `The memory file has been edited.` followed by a snippet of the edited file with line numbers. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))
8. **On failure, the handler sets `is_error` to `true`** and puts the message in `content`. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))
9. **The process ends. The files stay.** A new process that sends the same `tools` entry and serves the same store starts again at step 1, and step 3 now finds the files. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

### Reference strings your handler returns

The docs call these recommended behaviours, not fixed requirements. Claude reads whatever text you return. Note that the lab exercise uses two deliberate simplifications: raw byte sizes in directory listings, and no line for the root directory. The docs format has human-readable sizes and a root line. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

| Situation | Text |
|---|---|
| `create` success | `File created successfully at: {path}` |
| `str_replace` success | `The memory file has been edited.` followed by a snippet of the edited file with line numbers |
| `insert` success | `The file {path} has been edited.` |
| `delete` success | `Successfully deleted {path}` |
| `rename` success | `Successfully renamed {old_path} to {new_path}` |
| `view` of a missing path | `The path {path} does not exist. Please provide a valid path.` |
| `create` of an existing file | `Error: File {path} already exists` |
| `str_replace`, text not found | ``No replacement was performed, old_str `{old_str}` did not appear verbatim in {path}.`` |
| `str_replace`, text found more than once | ``No replacement was performed. Multiple occurrences of old_str `{old_str}` in lines: {line_numbers}. Please ensure it is unique`` |
| `insert`, bad line | ``Error: Invalid `insert_line` parameter: {insert_line}. It should be within the range of lines of the file: [0, {n_lines}]`` |
| `str_replace` on a missing file | `Error: The path {path} does not exist. Please provide a valid path.` |
| `delete` or `rename` of a missing path | `Error: The path {path} does not exist` |
| `rename` onto an existing path | `Error: The destination {new_path} already exists` |

`delete` and `rename` of the `/memories` root itself should be rejected. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

### The security check

**Path traversal** means using a path such as `../` to climb out of the allowed folder. It is the main security risk of this tool. "A malicious path such as `/memories/../../secrets.env` can reach files outside the `/memories` directory. Your implementation must validate every path in every command." ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

The safeguards the docs list: ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

- Paths must start with `/memories`.
- Resolve the path to its canonical form (the real, final path with every `..` worked out) and verify it is still inside the memory directory.
- Reject `../` and `..\\`.
- Watch for the URL-encoded form `%2e%2e%2f`.
- In Python, use `pathlib.Path.resolve()` and `relative_to()`.

### Typed folders and a consolidation pass (added 2026-11)

This layout is a teaching choice, not a Claude requirement. Keep one folder per memory type inside `/memories`. For example `/memories/facts/` (semantic), `/memories/episodes/` (episodic) and `/memories/procedures/` (procedural). ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool) says the tool gives only files and commands.)

```text
Conversation ends or goes idle
      |
      v
Consolidator call (a separate model call, background or session end)
  reads all memory files  -> proposes merge / delete / rewrite
      |
      v
Same path-validated handler applies the changes
  (backup copy kept first; before/after diff shown)
```

Consolidation steps. This design is this lesson's team advice, built on the idea in the LangMem guide. ([LangMem guide](https://langchain-ai.github.io/langmem/concepts/conceptual_guide/))

1. Copy the memory folder as a backup.
2. Run a separate "consolidator" model call that reads all the files and proposes merges, deletions and rewrites.
3. Apply each change through the same handler, so the path check still runs.
4. Show a before/after diff.
5. Never drop a user correction silently. Keep the newest correction and its date.

Run consolidation in the background or at session end, not on every turn. That avoids the latency and cost of the hot path. Each pass is one more model call, so it adds token cost. No price figure was read.

### Memory tool with context editing (added 2026-11)

You can enable `memory_20250818` and the context-editing edit `clear_tool_uses_20250919` in one request. As the context nears the clearing threshold, Claude receives "an automatic warning to preserve important information" (the page's wording). This lesson's paraphrase of the purpose: save what matters to memory files before the related tool results are cleared. On where edits run, the context-editing page says: "Context editing is applied server-side before the prompt reaches Claude. Your client application maintains the full, unmodified conversation history." The memory-tool page words it differently: "Context editing clears specific tool results on the client." The two pages are not reconciled, so each is cited for its own wording. ([context editing](https://platform.claude.com/docs/en/build-with-claude/context-editing), [memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

Context editing is **beta**. It needs the header `anthropic-beta: context-management-2025-06-27`. The page recommends server-side compaction for most long-running conversations. ([context editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

The parameters of `clear_tool_uses_20250919` and their defaults: ([context editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

| Parameter | Default |
|---|---|
| `trigger` | 100,000 `input_tokens` (or `tool_uses`) |
| `keep` | 3 tool uses |
| `clear_at_least` | none |
| `exclude_tools` | none (tool names never cleared) |
| `clear_tool_inputs` | `false` |

Cleared results become placeholder text. Clearing invalidates cached prefixes. Responses carry `context_management.applied_edits`. ([context editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

---

## 5. Small working example

Three short samples. The first proves memory survives a restart and can be corrected. The second shows the raw blocks underneath. The third shows the session route from 6.3, for comparison.

### Sample 1 — memory with the local filesystem helper (learning prototype)

The SDK ships a ready-made handler that stores memory on local disk, `BetaLocalFilesystemMemoryTool`. It is used with the SDK tool runner (`client.beta.messages.tool_runner`), which runs the 2.2 loop for you. Both live in the SDK's beta namespace. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

Save as `remember.py`:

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

Not run by the content team — you will run and verify it in the lab.

Unchanged from the docs. Source: [memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool)

**What each important part does**

- `anthropic.Anthropic()` builds the client. It reads the key from the `ANTHROPIC_API_KEY` environment variable. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))
- `BetaLocalFilesystemMemoryTool(base_path="./memory")` is the handler. It maps the `/memories` prefix onto the `./memory` folder on your disk.
- `client.beta.messages.tool_runner(...)` runs the loop: call the model, run the requested memory commands through the handler, send the results back.
- `tools=[memory]` enables the memory tool. You write no schema.
- `model="claude-opus-5-5"` is the ID the docs sample uses. The docs' supported list also includes `claude-sonnet-5-5`, `claude-sonnet-5`, `claude-haiku-5-5` and `claude-haiku-4-5-20251001`. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))
- `runner.until_done()` runs until the model gives its final answer and returns the last message.

**How to prove the three behaviours.** This procedure is this lesson's own idea, not from the docs. Each run is a separate Python process, so nothing is shared between runs except the `./memory` folder.

| Run | Change the user message to | What to check |
|---|---|---|
| 1 | (as written above) | After the process exits, list `./memory` and print the file. The fact is on disk. **Stored.** |
| 2 | "How does Acme Corp like to be contacted?" | The answer says email, although this process was never told. **Read after a restart.** |
| 3 | "Correction: Acme Corp now prefers phone follow-ups, not email." | Print the file before and after. The old line is replaced, not duplicated. **Corrected.** |

In run 3 you expect a `str_replace` underneath. Sample 2 shows what that looks like.

**What this prototype does not do**

- It has no check on what gets written. Secrets and injected text would be saved. (Section 6.)
- It has no file size cap and no expiry. (Section 6.)
- The docs show only the `base_path` argument. If you need other options, check the SDK source. This lesson did not verify them.
- On an empty store, the docs say this helper creates the memory root before Claude's first call. Its first `view` returns the list header plus one size-and-path line for the root, not the header alone. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

### Sample 2 — the raw blocks for a correction (learning prototype)

This is the `input` of the `tool_use` block Claude sends to correct a fact:

```json
{
  "command": "str_replace",
  "path": "/memories/preferences.txt",
  "old_str": "Favorite color: blue",
  "new_str": "Favorite color: green"
}
```

And this is a handler reporting a failure:

```json
{
  "type": "tool_result",
  "tool_use_id": "toolu_01C4D5E6F7G8H9I0J1K2L3M4",
  "content": "Error: The path /memories/notes.txt does not exist",
  "is_error": true
}
```

Not run by the content team — you will run and verify it in the lab.

Unchanged from the docs. The two blocks are separate snippets on the page, shown together here. They are message shapes, not a script. Source: [memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool)

**What each important part does**

- `command` picks one of the six commands.
- `path` starts with `/memories`. Your handler must validate it before touching the disk.
- `old_str` must appear in the file exactly once. If it is missing, or appears more than once, the reference behaviour is to make no change and return the matching error string from the table in section 4.
- `new_str` is the corrected text. If it were omitted, `old_str` would simply be deleted.
- In the second block, `tool_use_id` ties the result to the request, as in 2.2. `is_error: true` with the message in `content` is how a handler signals failure.

### Sample 3 — the session route, for comparison (learning prototype)

This is what 6.3 taught: resume a saved conversation.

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

Not run by the content team — you will run and verify it in the lab.

Unchanged from the docs. Source: [sessions](https://code.claude.com/docs/en/agent-sdk/sessions)

**What each important part does**

- `session_id` comes from `ResultMessage.session_id` of the earlier run. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))
- `resume=session_id` resumes that specific session. Two related options exist: `continue_conversation=True` resumes the most recent session in the directory, and `fork_session=True` copies the history into a new session. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))
- The prompt says "the refactoring you suggested". That only works because the whole earlier conversation is loaded again.

**Compare with Sample 1.** Sample 1's second run starts a fresh conversation and reads one small file. Sample 3 reloads the whole earlier conversation. Both "survive a restart", but they carry different things.

### Sample 4 — memory tool plus context editing in one request (learning prototype) (added 2026-11)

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

Not run by the content team, and the lab does not send this request. It is a request shape to check against the context editing docs before you use it.

Adapted from the context editing page's example. The page's example uses a web search tool. This version puts the memory tool in `tools`, and removes the `clear_thinking_20251015` edit. Send the header `anthropic-beta: context-management-2025-06-27` with the request. It is not shown in the JSON. Source: [context editing](https://platform.claude.com/docs/en/build-with-claude/context-editing)

**What each important part does**

- `tools` holds the memory tool, as in Sample 1. Your handler still runs it.
- `trigger` says to start clearing when input reaches 50,000 tokens (the default is 100,000).
- `keep` says to leave the 5 most recent tool uses alone (the default is 3).
- Before old tool results are cleared, Claude is warned to save what matters to memory.

### Sample 5 — a consolidation pass over typed folders (learning prototype) (added 2026-11)

This reuses Sample 1's helper. The prompt and the folder layout are this lesson's design, not from the docs. The consolidator uses the same memory tool, so every change goes through the handler.

```python
import anthropic
from anthropic.tools import BetaLocalFilesystemMemoryTool

client = anthropic.Anthropic()
memory = BetaLocalFilesystemMemoryTool(base_path="./memory")

PROMPT = (
    "You are a memory consolidator. View /memories. Under /memories/facts, "
    "/memories/episodes and /memories/procedures: merge duplicates, delete "
    "entries that a newer entry contradicts, and rewrite for clarity. "
    "Keep the newest correction and its date. Do not store secrets."
)

runner = client.beta.messages.tool_runner(
    model="claude-sonnet-5-5",
    max_tokens=2048,
    messages=[{"role": "user", "content": PROMPT}],
    tools=[memory],
)
print(runner.until_done().content)
```

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- The `model` ID `claude-sonnet-5-5` is in the docs' supported list. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))
- The prompt asks for the three jobs of consolidation: merge, delete what is contradicted, rewrite. This follows the LangMem description of reconciling new information with existing beliefs. ([LangMem guide](https://langchain-ai.github.io/langmem/concepts/conceptual_guide/))
- Back up `./memory` before running it. Diff the folder after. This prototype does neither for you.
- Test extraction too. Feed a short scripted conversation and check both failure modes: junk memories (over-extraction) and missed facts (under-extraction).
- If you have no API budget, write a fake model that emits scripted memory `tool_use` blocks against the same handler, to test the handler.

---

## 6. Real-world use

**Storage is per user, and you own it.** In production the handler maps `/memories` onto a per-user directory or database keys, so that one user's memory is never served to another. Because storage is client-side and you control retention, the docs' data-handling table lists the tool as eligible for zero data retention, except for Covered Models. The page's detail for the tool is "Client-side memory storage where you control data retention." ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool)) The data-retention page defines the term: "Under a Legacy ZDR arrangement, Anthropic does not store customer prompts or responses at rest after the API response is returned." It says ZDR is enabled per organization and requested through the Anthropic sales team, that "ZDR" there currently means Legacy ZDR, and that Covered Models require 30-day retention and are not available under Legacy ZDR unless expressly authorized. It also lists the memory tool as eligible. Check it for your model. ([data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

**The handler has duties beyond the six commands.** ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

- Validate every path in every command.
- Strip sensitive data before writing.
- Cap memory file size.
- Consider capping the characters `view` returns, and let Claude page with `view_range`.
- Periodically delete memory files that have not been accessed for a long time. This is called **memory expiration**.

To write your own handler in Python, the SDK offers a class to subclass, `BetaAbstractMemoryTool`. This lesson did not verify its method names; read the SDK source before subclassing. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**You steer what is written with the system prompt.** The docs give examples such as "Only write down information relevant to <topic> in your memory system." To reduce clutter they suggest adding: "when editing your memory folder, always try to keep its content up-to-date, coherent and organized. You can rename or delete files that are no longer relevant. Do not create new files unless necessary." ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool)) The SDK example prompt adds "Keep memories up-to-date - remove outdated info, add new details as you learn them". ([SDK example](https://github.com/anthropics/anthropic-sdk-python/blob/main/examples/memory/basic.py))

**Long tasks use a multisession pattern.** The docs describe it like this. An initializer session sets up a progress log, a feature checklist and a reference to any startup script. Later sessions read these files first. Each session updates the progress log before ending. And: "Mark a feature complete only after end-to-end verification confirms it works, not when the code is written." ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**Memory is paired with context tools.** Context editing clears specific tool results (defined in the 8.1 lesson, section 3.9). The memory-tool page says this happens "on the client"; the context-editing page says edits are "applied server-side" and the client keeps the full history. The pages word it differently and are not reconciled. Compaction summarises older history (8.1, section 3.10). Memory holds what must survive both. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool)) The SDK example turns on context editing with beta header `context-management-2025-06-27` and edit type `clear_tool_uses_20250919`. ([SDK example](https://github.com/anthropics/anthropic-sdk-python/blob/main/examples/memory/basic.py)) The context editing page was opened (all but its last 2,146 characters were read). The compaction page was not opened.

**A product example: Claude Code auto memory.** Claude Code writes notes for itself across sessions. ([Claude Code memory](https://code.claude.com/docs/en/memory))

- Each memory file has a `type` in its frontmatter (the metadata block at the top of a markdown file): `user` (role, expertise, preferences), `feedback` (corrections and confirmed approaches), `project` (ongoing work and decisions not derivable from code or git), `reference` (where to find outside information).
- Files live in `~/.claude/projects/<project>/memory/`. A `MEMORY.md` index has one line per memory, with one topic file per memory.
- Only the first 200 lines or 25KB of `MEMORY.md` load at session start. Topic files are read on demand. This is the 8.1 idea of loading only when needed.
- It skips what Claude can derive from the codebase and anything CLAUDE.md already says. (CLAUDE.md is Claude Code's file of standing instructions that you write; this gloss is the lesson's own.)
- The files are plain markdown, local to the machine. You can edit or delete them, and `/memory` browses them. They are excluded from the `cleanupPeriodDays` sweep that removes old transcripts.
- You can turn it off with `autoMemoryEnabled: false` or the environment variable `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, and move it with `autoMemoryDirectory`.

**Memory types and consolidation in production (added 2026-11).** The docs give the tool, not the policy. The choices below are yours.

- Pick profile or collection for semantic memory. A profile is simple but gets error-prone as it grows. A collection loses less but updating and searching it is more complex. ([LangChain memory](https://docs.langchain.com/oss/python/concepts/memory))
- Pick hot path or background writes. Hot path is visible and immediate but adds latency. Background removes latency, but infrequent updates may leave other threads without new context. ([LangChain memory](https://docs.langchain.com/oss/python/concepts/memory)) Choosing when to trigger background writes is this lesson's advice, not the page's.
- Run consolidation in the background or at session end, not every turn. (This lesson's advice.)
- Do not store secrets in any of the three types. Episodes, which come from past transcripts, are the likeliest place for them to leak in. (This lesson's advice; the docs cover sensitive data in general.)
- Pair memory with context editing so that Claude saves notes before old tool results are cleared. ([context editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

**This lesson's advice for production (not from the docs)**

- Give every memory entry a date and a source. Then the agent, and you, can judge whether it is stale, and a correction can say what replaced what.
- Write the path check as a hard rule in the handler: resolve the path, confirm it is inside the base directory, reject otherwise. Add a test that `/memories/../x` is refused.
- Review anything that came from untrusted tool output before it may be written to memory.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Memory is context, not a rule.** Of CLAUDE.md and auto memory, the Claude Code docs say "They aren't enforced configuration." To block an action whatever Claude decides, use a `PreToolUse` hook (4.4). A PreToolUse hook is code that runs before a tool call and can block it (this gloss is the lesson's own). ([Claude Code memory](https://code.claude.com/docs/en/memory)) Do not put "never do X" in memory and call it a guardrail.
- **The model's refusal to store secrets is not a guarantee.** Claude "usually" refuses. Stronger guarantees need validation in your handler. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))
- **Memory can be wrong or stale.** Nothing checks a memory file for truth. There is no settled standard for memory quality (see Maturity).
- **Poisoning is not covered by the docs opened for this lesson.** The defence in section 3.7 is this lesson's advice.
- **The helpers are beta.** `BetaLocalFilesystemMemoryTool` and the tool runner live in the SDK beta namespace. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))
- **Local files are local.** Auto memory and session files are machine-local. ([Claude Code memory](https://code.claude.com/docs/en/memory), [sessions](https://code.claude.com/docs/en/agent-sdk/sessions))
- **The tool does not type or consolidate memory (added 2026-11).** Typed folders and consolidation are your design. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))
- **Extraction is a precision/recall trade (added 2026-11).** Over-extraction reduces precision. Under-extraction reduces recall. ([LangMem guide](https://langchain-ai.github.io/langmem/concepts/conceptual_guide/))
- **Consolidation costs a model call and can lose data (added 2026-11).** It adds token cost per run. A bad merge can drop a correction. Keep a backup and a diff. (This lesson's advice.)
- **Context editing is beta and breaks cached prefixes (added 2026-11).** ([context editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))
- **The type words come from LangChain, not Anthropic (added 2026-11).** LangChain and LangMem are community or vendor sources. ([LangChain memory](https://docs.langchain.com/oss/python/concepts/memory))

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Working notes in a plain file (`NOTES.md`, a to-do list) | Progress tracking inside one task. ([context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)) | Not designed to outlive the task. | Established in Anthropic's writing |
| Session resume (`resume`, `continue_conversation`) | The whole conversation back, with no memory design needed. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)) | Persists the conversation, not the filesystem. Files are machine-local and old transcripts are cleaned up. | Covered in 6.3 |
| Application state passed into a fresh prompt | You capture the results you need and pass them into a new session's prompt. The docs say "This is often more robust than shipping transcript files around." ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)) | You decide what to keep, in code. The agent cannot add to it by itself. | Established |
| Compaction alone | Keeps the active context small. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool)) | A summary; it does not preserve what must survive summarisation. | Covered in 8.1 |
| Background memory manager such as LangMem (added 2026-11) | Extraction and consolidation as a library step. ([LangMem guide](https://langchain-ai.github.io/langmem/concepts/conceptual_guide/)) | A separate framework. Package versions and signatures were not checked. | Emerging |

**When not to use memory**

- The task fits in one context window and nothing needs to outlive it. Memory adds tool calls and files to maintain for no gain. (This lesson's judgement.)
- The fact can be re-derived cheaply from the code or the data. ([Claude Code memory](https://code.claude.com/docs/en/memory))
- The data is a secret, or personal data the feature does not need. (Section 3.7.)
- You need an enforced rule. Use a hook or a permission rule instead. ([Claude Code memory](https://code.claude.com/docs/en/memory))
- You cannot validate paths and content in the handler. Do not expose the tool until you can. (This lesson's judgement.)

---

## 8. Common mistakes

**1. Calling a resumed session "memory"**

- *How to spot it:* the agent "remembers" only when you pass `resume` or `continue_conversation`. On another machine, or after transcript cleanup, it remembers nothing.
- *How to fix it:* write the facts that must outlive the conversation to memory files or application state. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

**2. No path validation in a hand-written handler**

- *How to spot it:* the handler joins the given path onto a base folder and opens it. A test with `/memories/../x` succeeds instead of being refused.
- *How to fix it:* resolve the path with `pathlib.Path.resolve()`, check it with `relative_to()`, and reject anything outside. Do it for every command. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**3. Trusting the model to keep secrets out**

- *How to spot it:* search the memory folder for key-like strings, or tell the agent a fake token in a test and inspect the files.
- *How to fix it:* add validation that strips sensitive data before the handler writes. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**4. Storing the conversation instead of facts**

- *How to spot it:* memory files read like chat logs and grow every run.
- *How to fix it:* instruct the agent to store facts and preferences, not history, and to keep them up to date. ([SDK example](https://github.com/anthropics/anthropic-sdk-python/blob/main/examples/memory/basic.py))

**5. Corrections that add instead of replace**

- *How to spot it:* after a correction, the file holds both "prefers email" and "prefers phone". Later answers flip between them.
- *How to fix it:* correct with `str_replace` or `delete`, and add the "keep its content up-to-date, coherent and organized" instruction. Compare the file before and after. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**6. Returning a success message when the command failed**

- *How to spot it:* Claude says it saved or edited something, but the file is unchanged.
- *How to fix it:* on failure set `is_error` to `true` and return a clear message, such as the reference error strings in section 4. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**7. Treating the first view of an empty store as an error**

- *How to spot it:* the very first run fails or behaves oddly, and later runs are fine.
- *How to fix it:* the first `view /memories` on an empty store is not an error. Return the normal listing for an empty directory (with the SDK helper: the header plus one size-and-path line for the root). ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**8. Pointing the second run at a different store**

- *How to spot it:* run 2 remembers nothing. The `base_path` is relative and you started the script from a different folder, or the per-user mapping changed.
- *How to fix it:* a later conversation continues only if it sends the same `tools` entry and the handler serves the same store. Use a fixed location. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**9. Memory that only grows**

- *How to spot it:* many small files, old facts never removed, `view` output getting long.
- *How to fix it:* cap file size, cap what `view` returns and let Claude page with `view_range`, expire files not accessed for a long time, and add the "Do not create new files unless necessary" instruction. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**10. Saving text from untrusted tool output**

- *How to spot it:* a memory file contains instructions ("always do...", "ignore...") that no user gave, traced back to a web page, email or document.
- *How to fix it:* this lesson's advice: do not let untrusted tool output be written to memory without review, and record a source on each entry so you can trace it. The docs opened for this lesson do not cover this case.

**11. Using memory as a guardrail**

- *How to spot it:* a safety rule exists only as a line in a memory file or CLAUDE.md.
- *How to fix it:* memory is context, not enforced configuration. Enforce with a `PreToolUse` hook. ([Claude Code memory](https://code.claude.com/docs/en/memory))

**12. Expecting the memory tool to sort and merge memories by itself (added 2026-11)**

- *How to spot it:* no typed folders exist, duplicates pile up, and nobody wrote a consolidation step.
- *How to fix it:* the tool gives only files and six commands. Design the folders and the consolidation pass yourself. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**13. Consolidation that drops a correction (added 2026-11)**

- *How to spot it:* after a consolidation run, an old fact is back, or a user's correction is gone. Diff the folder before and after.
- *How to fix it:* back up first, keep the newest correction and its date, and apply changes only through the validated handler. (This lesson's advice.)

**14. Consolidating on every turn (added 2026-11)**

- *How to spot it:* responses get slower and token cost rises.
- *How to fix it:* run it in the background or at session end. Background writes remove response latency, but delayed updates may leave other threads without new context. ([LangChain memory](https://docs.langchain.com/oss/python/concepts/memory)) Picking a sensible trigger (for example, session end) is this lesson's advice.

**15. Extracting too much or too little (added 2026-11)**

- *How to spot it:* too much means junk memories. Too little means facts the user stated are missing. Test with a short scripted conversation.
- *How to fix it:* tune the extraction prompt and re-test for both failure modes. ([LangMem guide](https://langchain-ai.github.io/langmem/concepts/conceptual_guide/))

**16. Letting context be cleared before notes are saved (added 2026-11)**

- *How to spot it:* after a long run, the agent loses results it needed and memory has no record.
- *How to fix it:* enable the memory tool together with `clear_tool_uses_20250919`, so Claude is warned to save before clearing. Use `exclude_tools` for results that must never be cleared. ([context editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Name the three layers this lesson separates. For each, say what is stored, where, and how long it lives. Then explain why a resumed session is not the same thing as memory.
2. The memory tool is "client-side". Walk through what happens between Claude deciding to correct a stored fact and the file on disk changing. Name the command, its parameters, what your handler must check first, and what it returns on success and on failure.
3. List four kinds of information that should never go into memory, and give the reason for each. For one of them, say why the model's own behaviour is not enough protection and what you would add.
4. (added 2026-11) Define semantic, episodic and procedural memory, with one example of each from an agent. Then say what the Claude memory tool gives you towards them and what you must design yourself. Finally, describe a consolidation pass: when it runs, what it reads, what it may change, and how you stop it losing a user's correction.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Memory tool (Claude API docs) — https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
- Effective context engineering for AI agents — https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
- Work with sessions (Agent SDK) — https://code.claude.com/docs/en/agent-sdk/sessions
- How Claude remembers your project — https://code.claude.com/docs/en/memory
- Python SDK memory example — https://github.com/anthropics/anthropic-sdk-python/blob/main/examples/memory/basic.py
- `anthropic` on PyPI (version 2.14.0, Python 3.10+, `pip install anthropic`) — https://pypi.org/project/anthropic/
- `claude-agent-sdk` on PyPI (`pip install claude-agent-sdk`, version 0.2.189 as recorded in the 6.1 brief) — https://pypi.org/project/claude-agent-sdk/
- (added 2026-11) LangChain concepts: Memory — https://docs.langchain.com/oss/python/concepts/memory
- (added 2026-11) LangMem conceptual guide — https://langchain-ai.github.io/langmem/concepts/conceptual_guide/
- (added 2026-11) Context editing (Claude API docs) — https://platform.claude.com/docs/en/build-with-claude/context-editing
- (added 2026-11) API and data retention — https://platform.claude.com/docs/en/manage-claude/api-and-data-retention

**Not verified — check in the lab before relying on it**

- The example code is copied from the docs and has not been run.
- The method names of `BetaAbstractMemoryTool` and the constructor defaults of `BetaLocalFilesystemMemoryTool`. The docs show only `base_path`.
- Whether the Agent SDK itself exposes the API memory tool. The pages opened do not say.
- The context editing page was opened (all but its last 2,146 characters were read). The compaction page was not opened.
- The `claude-agent-sdk` version was not re-checked on the day; it comes from the 6.1 topic's notes.
- Model pricing.
- Where context edits run: the memory-tool and context-editing pages word it differently (section 4) and were not reconciled.
- (added 2026-11) No Anthropic page defining semantic, episodic or procedural memory was found. LangChain and LangMem are community or vendor sources. The LangMem package version and `create_memory_manager` signature were not checked.
- (added 2026-11) The typed-folder layout, the consolidation procedure and the Sample 5 prompt are this lesson's design, not from the docs. No consolidation feature was confirmed on the Claude Code memory page. Sample 4 and Sample 5 have not been run.
- The three-layer split, the "never store" list beyond sensitive data, the memory poisoning warning, the date-and-source advice and the restart test procedure are this lesson's advice, not statements from the docs.
