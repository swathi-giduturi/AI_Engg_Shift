# 8.1 Quiz — context engineering

Thirteen questions, from easy to hard within each group (questions 11 to 13 were added 2026-11). Answer each in writing before you look at the answers at the end. Do not open `lesson.md` while you answer.

---

**1. (Easy)** Name four things that count toward the context window on one request.

**2. (Easy)** What is context rot, and why does a 1M-token window not remove the need for context engineering?

**3. (Easy)** After a response, which `usage` fields do you add to know how much of the window a call used when prompt caching is on? And for a compaction call, why is the top-level `input_tokens` the wrong place to look?

**4. (Medium)** Two requests are sent. In the first, the input alone is larger than the window. In the second, the input fits, but input plus `max_tokens` is larger than the window (Claude 4.5 models and newer). What does each one give you, and which one do you only notice if your code checks something?

**5. (Medium)** Put these four fixes in the order the team advises trying them, and give one reason for the position of the first and of the last: clear old tool results, compact, trim tool results at the source, load information by identifier on demand.

**6. (Medium)** Why does trimming inside your own tool function not break the prompt cache, while clearing old tool results does? What parameter lowers the cost of that cache loss, and how?

**7. (Medium)** You turn on `clear_tool_uses_20250919` and set nothing else. What are the defaults for `trigger` and `keep`? Which parameter would you set so that a tool's results are never cleared?

**8. (Hard)** You send an on-demand compaction request and the response is HTTP 200. Which `stop_reason` tells you a summary exists? What do you do for `max_tokens`, `refusal` and `tool_use`? And what happens if you skip the check and rebuild `messages` from `response.content` anyway?

**9. (Hard)** Two compaction mistakes raise no error. Name both, say how you would notice each, and say what the correct rebuild of `messages` is. Also: can you send `compaction` and `context_management` on the same request?

**10. (Hard)** An Agent SDK agent obeys a rule early in a long run, then breaks it right after a `compact_boundary` message. Explain why, name two places that would have kept the rule, and say what the `setting_sources` option has to do with it. Then say what the lesson tells you not to rely on `PreCompact` for.

---

## Questions 11 to 13 (added 2026-11)

**11. (Medium)** Give two pieces of evidence for context rot, one from Anthropic and one independent. Then say why you should not turn the independent report's "shuffled haystacks scored better" result into a rule for ordering your own prompts.

**12. (Medium)** A task needs many sessions, and each new session starts with an empty window. In the harness article's pattern, what carries progress from one session to the next? What does each session read first? Why is the feature list JSON, and which field may the agent change?

**13. (Hard)** You send a noisy search to a subagent. What does a non-fork subagent receive from the parent, and by what channel? What returns to the parent? Name two ways the setup can still fail or cost you, and say which tool name to match in your logging.

---

## Answers

**1.** Any four of: the system prompt; every message in `messages` (including tool results, images and documents); the tool definitions; the output the model generates (including thinking).

**2.** Context rot is the drop in accuracy and recall as the token count grows. A bigger window moves the hard wall further away, but the agent can get worse long before it reaches the wall. Curating what is in context matters as much as how much space there is.

**3.** Add `input_tokens`, `cache_read_input_tokens`, `cache_creation_input_tokens` and `output_tokens`. All three input fields count toward the window, and the output is included because the next request sends that reply back as input. For a compaction call, the top-level `input_tokens` and `output_tokens` are zero. The summarization call appears in `usage.iterations` as a `compaction` entry, so you sum across `usage.iterations` for the true consumption.

**4.** The first is a 400 `invalid_request_error` ("prompt is too long"). It arrives as an exception. The second is accepted, and generation can stop with `stop_reason: "model_context_window_exceeded"`. You only see the second if your code checks `stop_reason`.

**5.** Trim at the source, load on demand, clear old tool results, compact. Trimming is first because it loses only what you chose to leave out, costs no extra model call and does not break the prompt cache. Compaction is last because it is lossy (a summary can drop a fact) and costs an extra billed model call.

**6.** Trimming happens before the result goes into `messages`, so the conversation prefix never changes after the fact and a cached prefix still matches. Clearing changes earlier content on the server, which changes the prefix and invalidates the cached one. `clear_at_least` sets the minimum number of tokens to clear. If less would be cleared, the strategy is not applied, so each clearing removes enough tokens to be worth the cache loss.

**7.** `trigger` defaults to 100,000 input tokens. `keep` defaults to 3 tool uses (the most recent pairs are kept, the oldest are removed first). Set `exclude_tools` to the tool names whose results must never be cleared.

**8.** Only `"compaction"` means a summary exists. For `max_tokens` the summary was cut off, so resend with a larger `max_tokens`. For `refusal`, continue without a summary. For `tool_use`, the model called a tool instead, so tell it not to in `instructions`. (`model_context_window_exceeded` means no room to summarize: shorten the instructions or messages. `end_turn` means no text was produced: continue without a summary.) If you skip the check, the response is still HTTP 200 with empty `content`, so you replace your history with nothing and the model forgets the task.

**9.** (a) Leaving the compaction block out: Claude gets no summary and acts as if the conversation just started. (b) Leaving the summarized messages after the block: they are sent again, so the token count does not fall. You notice (a) by the model behaving as if it forgot everything, and (b) by comparing token counts before and after compaction. The correct rebuild: put the returned block first, exactly as returned including its `signature`, and remove exactly the messages that were summarized. Send exactly one block on every later request, with the beta header. No: you cannot combine `compaction` with `context_management` on one request.

**10.** A rule typed into the first prompt is part of the conversation history, and compaction summarizes the history, so specific early instructions may be lost. Two places that keep the rule: CLAUDE.md (re-injected on every request, so compaction cannot remove it), and the summary instructions section in CLAUDE.md that tells the summarizer what to preserve. (Notes kept outside the window, covered later in this module, are a third.) `setting_sources=["project"]` is what loads CLAUDE.md. Without it, neither the rule nor the summary instructions are loaded. The lesson says not to rely on the `PreCompact` hook to block compaction: that behaviour is unverified and Experimental.

### Answers to questions 11 to 13 (added 2026-11)

**11.** Anthropic: the engineering article says the model's ability to accurately recall information from the context decreases as the token count grows, and ties this to an "attention budget" (each new token uses part of it). Independent: the Chroma report tested 18 models and found performance declines as input grows, often unevenly, that even one distractor hurts, and that models did much better with short focused prompts than the full prompt of about 113k tokens on LongMemEval. The shuffled-haystack result is a benchmark result on specific tasks. It is third-party and not a rule for your prompts, so measure your own agent instead.

**12.** Git history and a progress file (`claude-progress.txt`) carry progress, along with the feature list. An initializer agent sets these up in the first session (`init.sh`, the progress file, the feature list, a first commit). Every later session starts by reading `git log --oneline -20` and the progress file, works on one feature, tests it, commits, and updates the progress file. The feature list is JSON because the authors found models are less likely to alter it inappropriately than Markdown. Each entry has `category`, `description`, `steps` and `passes`, all start failing, and the agent may change only `passes`.

**13.** A non-fork subagent starts a fresh conversation, but the window is not empty: it receives its own prompt, the project CLAUDE.md (if loaded via `setting_sources`) and its tool definitions. It does not receive the parent's history, tool results or system prompt. So CLAUDE.md rules do reach it. The only channel for task-specific information from the parent is the prompt string of the `Agent` tool, so file paths, errors and decisions go in it. Only the subagent's final message returns, often 1,000 to 2,000 tokens in the article's wording, and its intermediate tool calls stay inside. Failures and costs (any two): a vague report loses facts for good because the parent never saw the detail; a prompt that assumes shared knowledge makes it guess; each subagent makes its own API requests, so total spend can rise (and `max_budget_usd` includes it); depth and concurrency limits can stop the run; a background subagent may not have reported when the parent answers; forgetting `"Agent"` in `allowed_tools` means it never starts. Match both `"Agent"` and `"Task"`, because the name differs between `tool_use` blocks, the `system:init` list and older versions.
