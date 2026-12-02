# 11.3 Quiz — caching, trimming, parallel work and batch work

10 questions, from easy to hard. Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** Which of the four levers (prompt caching, context trimming, parallel tool calls, batch work) cuts cost but makes any single request slower? Which one cuts latency but not tokens?

**2. (easy)** You add `cache_control` to a prompt that is 300 tokens long on Sonnet 5.5. What happens, and which two `usage` fields tell you?

**3. (easy)** Where does `disable_parallel_tool_use` go in a request?

**4. (easy)** True or false: "A cache write costs the same as normal input; only reads are cheaper." Explain.

**5. (medium)** A single task has 4 steps. The prefix is 3,000 tokens on Sonnet 5.5 ($2 base input, 5-minute write at 1.25x, read at $0.10 per million). Work out the cost of that prefix without caching and with a 5-minute cache. Then work out the cost of the same prefix for one single call that is never repeated.

**6. (medium)** The model returns three `tool_use` blocks in one turn. Describe how to send the results back, and what the API's guidance says about sending one user message per result.

**7. (medium)** You run the cached agent for 3 trials and report one number, "median cost with caching". Name two things that make that number misleading, and say how to report it instead.

**8. (medium)** Your agent's `input` column is the same large block on every step, and the `tool_s` column is near zero. Which lever do you try first, and what API evidence shows it worked?

**9. (hard)** You turn on context editing (`clear_tool_uses_20250919`) and the cache read tokens drop. Explain why, and name the parameter the docs advise for this. Then name one more reason the setting might show no effect at all on a small agent, and what you would check.

**10. (hard)** A colleague reports: "caching and parallel tools together saved 40%, quality unchanged." List four things you would ask for before you accept that, using the method of this lesson.

---

## Added questions (added 2026-11, deepening)

Questions 11 to 16 cover the deepening material. Answer them in full sentences; answers are in the section after the first answers.

**11. (medium)** You send 10 questions at once, all sharing one 3,000-token cached prefix, with the cache cold and a concurrency limit of 10. What do the `usage` fields show, and what is the fix? Why does a limit of 3 give a different result?

**12. (medium)** Your ITPM limit is 2,000,000 and your hit rate is 80 percent. Roughly how many total input tokens per minute can you process, and which of the three input fields do not count toward ITPM?

**13. (hard)** An on-demand compaction response shows `input_tokens` 0 and `output_tokens` 0, and `stop_reason` `"compaction"`. Where is the true usage, and what are the swap rules for the next request? Name two ways to get this wrong without an error.

**14. (hard)** After a deploy your hit rate falls from 85 percent to 5 percent. Name the tool that names the cause, three labels it can return and what each one points at, and one change in a router that would produce `model_changed`. Also say what `unavailable` covers.

**15. (hard)** A batch ends with `errored` results of two kinds (`invalid_request_error` and another type), plus `expired` and `canceled` results. Which do you resend unchanged, which must you change first, which were billed, and what must you have kept to rebuild the retry batch?

**16. (hard)** You have 4 tools and a tool-search colleague wants all of them deferred. Give two reasons it is wrong, one rule from the docs that would give a 400, and the rule of thumb for when tool search does pay.

---

## Answers

**1.** Batch work cuts cost (50%) and is slower for any one request. Parallel tool calls cut latency and not tokens. Lesson 3.2.

**2.** The prompt is below the Sonnet 5.5 minimum of 512 tokens. It is processed without caching and no error is returned. `cache_creation_input_tokens` and `cache_read_input_tokens` are both 0. Lesson 3.3.

**3.** Inside the `tool_choice` object (for example `{"type": "auto", "disable_parallel_tool_use": True}`), not as a top-level parameter. Lesson 3.5.

**4.** False. A 5-minute write costs 1.25x the normal input price, and a 1-hour write costs 2x. Caching saves money only when later requests read what was written. Lesson 3.3.

**5.** Without caching: 4 x 3,000 x $2 / 1M = $0.0240. With caching: one write of 3,000 x $2.50 / 1M = $0.0075 plus three reads of 9,000 x $0.10 / 1M = $0.0009, total $0.0084. One call never repeated: no caching $0.0060, with caching $0.0075 (a write, no reads), so caching costs more. Lesson 3.3.

**6.** Run the tools in any way you choose (at the same time, one after another, or mixed; only independent read-only tools are usually safe to run together). Return one `tool_result` per `tool_use`, all in one user message, each matched by `tool_use_id`, with every `tool_result` before any text. A separate user message per result is wrong and reduces future parallel calls. Lesson 3.5.

**7.** Trial 0 starts cold (it writes the cache) and later trials start warm (they read it), so one number mixes two different situations. Also, a pause of more than 5 minutes makes the next run cold again. Report the cold and warm trials separately, or state which one the number comes from, and give the trial counts. Lesson 4 ("What happens inside a cached agent run") and mistake 6.

**8.** Caching: a large fixed block repeated on every step is what it is for. Evidence: non-zero `cache_read_input_tokens` (and fewer uncached `input_tokens`). Parallel tools would not help because `tool_s` is near zero. Lesson 4, step 2.

**9.** Clearing tool results changes the history, which invalidates cached prefixes, so reads drop and writes rise. The docs advise `clear_at_least`, so each clearing removes enough to justify the lost cache. A small agent may show no effect because the default trigger is 100,000 input tokens and it never reaches it, so `context_management.applied_edits` stays empty. Check that the beta header is sent and lower `trigger`. Lesson 3.4, mistakes 11 and 12.

**10.** Any four of these. Which was changed first, and was it measured alone (change one thing at a time)? Was the baseline the same agent with the same long system prompt, model and task set? How many trials per variant, and which were cold or warm? Which mechanism evidence supports each change (cache read tokens above 0, tool calls per tool-using message above 1.0)? What is the pass rate on the evaluation set, before and after? Was cost computed from the `usage` fields? Also: a parallel change does not cut tokens, so a 40% cost figure cannot come from it. Lesson 3.1 and mistakes 1, 2, 6, 7 and 15.

### Answers to the added questions (added 2026-11, deepening)

**11.** All 10 calls show a large `cache_creation_input_tokens` (30,000 in total) and `cache_read_input_tokens` of 0. A cache entry only becomes readable after the first response starts, and all 10 requests checked while it was empty, so each paid the write. No error is raised. Fix: send one request, wait for its response, then fan out the rest. With a limit of 3, only the first wave of 3 calls pays the write, because later calls start after the first wave finished and read the entry. So `k` decides how many calls pay. Lesson 3.3b, 3.5b, mistake 16.

**12.** About 10,000,000 total input tokens per minute (the docs' own example). `cache_read_input_tokens` does not count toward ITPM. `input_tokens` and `cache_creation_input_tokens` do. Lesson 3.5c.

**13.** In `usage.iterations`, as a `compaction` entry. The summarising call is billed, and the top-level fields are zero for that response, so you sum across `iterations`. Swap rules: put the returned block first in `messages`, exactly as returned (keep the `signature`), remove exactly the summarised messages, and send exactly one `compaction` block on every later request, with the beta header. Silent mistakes (any two): leaving the block out, so Claude gets no summary; leaving the summarised messages after it, so they are sent again; also a missing summary still returns 200, so check `stop_reason`. Lesson 3.4b, mistakes 21 and 22.

**14.** Cache diagnostics (`diagnostics={"previous_message_id": ...}` on `client.beta.messages.create`) returns `cache_miss_reason`. Any three of: `tools_changed` (tools added, removed or reordered, or schemas serialised differently), `system_changed` (system text changed, for example a timestamp), `messages_changed` (history edited or re-serialised, not appended), `model_changed` (the `model` field changed), `previous_message_not_found`, `unavailable`. `unavailable` is what you get when model, system and tools match but `tool_choice`, `thinking`, `context_management`, `output_config` or the beta headers differ, so a changed `tool_choice`, thinking setting or effort shows as `unavailable`, not as `tools_changed`. Only the earliest divergence is reported. A router that switches model mid-conversation gives `model_changed`, because the cache is per model. A fallback from fast mode to standard speed is a cache miss ("requests at different speeds do not share cached prefixes"), but the sources do not say which `cache_miss_reason` label it returns, so do not assume one. Lesson 3.3c.

**15.** `errored` with a type other than `invalid_request_error`, plus `expired` and `canceled`, can be resent unchanged in a new batch. `invalid_request_error` results need the body fixed first. `errored`, `expired` and `canceled` requests are not billed (results processed before a cancel are `succeeded` and billed). To rebuild you need your own `custom_id` to params (or question text) map saved on disk, because results come back in any order and are matched only by `custom_id`. Lesson 3.6b, mistake 27.

**16.** Any two of: under 10 tools or under 100 tokens of definitions the lesson says to skip tool search; at least one tool must stay non-deferred (a 400 if all are deferred); the search tool must never be deferred; a deferred tool cannot carry `cache_control`. A rule of thumb for when it pays: 10 or more tools, or definitions over 10k tokens (the docs' five-server example is about 55k tokens of definitions). Lesson 3.4d, mistake 25.
