# 2.2 Quiz — tool use and the hand-written agent loop

10 questions, from easy to hard, plus 3 added in 2026-11 (questions 11 to 13, medium to hard). Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10 on questions 1 to 10, with questions 6 to 10 answered in full sentences. Added 2026-11: also 2 out of 3 on questions 11 to 13. Added 2026-11, deepening: questions 14 to 21 (eight more, medium to hard), pass mark 6 out of 8, with questions 16, 19 and 20 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** Name the three required parts of a user-defined tool definition, and the request parameter the list of definitions goes in.

**2. (easy)** A response arrives and the model wants a tool to be run. Which two things are true about that response? Name the three fields of the block that carries the request.

**3. (easy)** Which of these is a valid tool name? For each invalid one, say why.

- a) `get weather`
- b) `github_list_prs`
- c) `calendar.create`
- d) `list-events-2`

**4. (easy)** True or false: "Tool results are sent in a message with the role `tool`." Explain.

**5. (medium)** After the first tool round, the `messages` list has three messages. For each one, give the role and the kind of content inside it.

**6. (medium)** Your tool function raises an exception. What exactly do you send back to the model, and what happens on the next request if you send nothing for that call?

**7. (medium)** What is wrong with this user message, and what does the API do with it?

```python
messages.append({"role": "user", "content": [
    {"type": "text", "text": "Here is what the tool returned:"},
    {"type": "tool_result", "tool_use_id": block.id, "content": json.dumps(result)},
]})
```

**8. (medium)** A colleague's loop works in every demo. The line that picks the tool call is:

```python
tool_use = next(b for b in response.content if b.type == "tool_use")
```

When will it fail, how will the failure show up, and what is the fix?

**9. (hard)** A run ends and your script prints `I'll check your calendar first.` as the final answer. Nothing else is printed. Give two different causes that would produce this, and say what the code should have checked.

**10. (hard)** A tool returns the full record from an internal API: 40 fields and a long free-text notes field written by customers. Give one cost reason and one security reason to change this, and say what the tool should return.

**11. (medium, added 2026-11)** A tool `set_stock(item_id, quantity)` has `"strict": true` and a schema with `quantity` as an integer. The model sends `quantity: 100000` for an item that holds at most 50. What did `strict` guarantee, what did it not guarantee, and what must your code do?

**12. (medium, added 2026-11)** You want Claude Sonnet 5.5 to always call one of your tools, so you set `tool_choice={"type": "any"}`. What happens, and what does the lesson suggest instead? Separately: a teammate wants at most one tool call per turn and writes `disable_parallel_tool_use=True` as an extra argument to `messages.create`. What is wrong?

**13. (hard, added 2026-11)** One response holds three `tool_use` blocks: two read-only lookups (A, B) and one write (C). The write fails. Describe the next user message exactly: how many blocks, in what order relative to any text, and what each carries. Then say which of the three you would run together and which one at a time, and why.

**14. (medium, added 2026-11, deepening)** Thinking is on and the model calls a tool. A teammate stores each assistant turn as a new dict built from its `text` and `tool_use` blocks, "to keep the history small". What happens on the next request, and what is the fix? Why is skipping a thinking block whose text is an empty string also wrong? Name two things you must not change in the middle of a conversation on a model with preserved thinking.

**15. (medium, added 2026-11, deepening)** A response ends with `stop_reason` of `max_tokens`, and its last block is a `tool_use`. Say what your loop does and what it must not do. Give two limits you put on the retry.

**16. (hard, added 2026-11, deepening)** Three read-only tool calls run with `asyncio.gather(*tasks)` and the default settings. The second one raises. What happens to the other two, what does the loop send in the next request, and what comes back? Give two ways to fix it, and say why `asyncio.TaskGroup` is not a good fix for a batch of tool calls.

**17. (medium, added 2026-11, deepening)** Which block types may a `tool_result`'s `content` list hold for your own tools? What does leaving `content` out mean? A user message holds a text note followed by a `tool_result`. What happens?

**18. (medium, added 2026-11, deepening)** With `strict` off, what do the docs say will happen if the model asks for a tool name you never defined? What guard would you write, and what would the error result contain?

**19. (hard, added 2026-11, deepening)** Your team wants a "tool selection accuracy" number. Does the docs define one? Describe a method you could defend, say what else you would collect, and say what an "average tools per message" of 1.0 tells you.

**20. (hard, added 2026-11, deepening)** Name two facts about the SDK tool runner that the docs read for this lesson do not state, and say what you do in code because of them. What is the difference between raising `ToolError` and raising a plain exception in a runner tool, and what must you do with a runner that you break out of?

**21. (medium, added 2026-11, deepening)** An MCP server offers a tool. Which three fields do you copy to make a Claude tool definition, what goes to `call_tool`, and what do you pass on from a failed MCP call?

---
---

## Answers

**1.** `name`, `description` and `input_schema`. The list goes in the top-level `tools` parameter of the request. (`input_examples` exists too, but it is optional.) — Lesson 3.2.

**2.** `stop_reason` equals `"tool_use"`, and `content` holds one or more `tool_use` blocks. Each `tool_use` block has `id`, `name` and `input`. — Lesson 3.4.

**3.** Valid: b and d. The pattern is `^[a-zA-Z0-9_-]{1,128}$`, which allows letters, digits, underscore and hyphen only, 1 to 128 characters. Invalid: a has a space, c has a full stop. — Lesson 3.2.

**4.** False. There is no `tool` role. The only roles are `user` and `assistant`. A tool call is a `tool_use` block inside an `assistant` message. A tool result is a `tool_result` block inside a `user` message. — Lesson 3.3.

**5.** — Lesson section 4.

1. `user`: the original request, as plain text.
2. `assistant`: `response.content` unchanged. It holds one or more `tool_use` blocks, and perhaps a `text` block before them.
3. `user`: one `tool_result` block for each `tool_use` block, each with the matching `tool_use_id`.

**6.** You send a `tool_result` block with the `tool_use_id` of the failed call, `is_error` set to true, and `content` that says what went wrong and what to try next. If you send nothing for that call, the next request is rejected with a 400 error, such as "tool_use ids were found without tool_result blocks immediately after". Every `tool_use` needs its `tool_result`, even when the tool failed. — Lesson 3.5 and mistake 1.

**7.** The text block comes before the `tool_result` block. Inside the result message, `tool_result` blocks must come first and any text after them. The API returns a 400 error. The fix is to remove the text block, or move it after the results. — Lesson section 4 (ordering rules) and mistake 2.

**8.** It fails when one response holds several `tool_use` blocks (parallel tool use). `next(...)` takes only the first, so the other calls get no `tool_result`, and the next request fails with a 400 error. It works in demos because simple tasks often produce one call per turn. The fix is to loop over every block in `response.content`, build one `tool_result` per `tool_use` block, and send all of them in ONE user message. — Mistake 3.

**9.** That sentence is the kind of text block that comes before a `tool_use` block. It is not an answer. Two causes:

- The loop hit its turn cap while `stop_reason` was still `tool_use`, and the code printed the first text block without reporting the cap.
- The response stopped with `max_tokens`, so the output was cut off before or during the tool call, and the code treated the exit as success.

The code should have checked `stop_reason` after the loop. Only `end_turn` is a final answer. `tool_use` after the loop means the cap ran out. `max_tokens`, `refusal` and `model_context_window_exceeded` are not finished answers. — Lesson section 5 ("What this prototype does not do") and mistakes 6, 7 and 10.

**10.** Cost: tool results count as input tokens, and the whole `messages` list is resent on every turn. A large result is paid for again on every later turn of the run. Security: the notes field is untrusted content written by other people. It can contain text that tries to give the model instructions. This is indirect prompt injection. The tool should return only high-signal data: the few fields the task needs. Leave out the free text unless the task needs it. If it does, keep it inside the `tool_result` block, and never act on what it says without validation. — Lesson section 6 (tool design, cost, security).

**11. (added 2026-11)** `strict` guarantees that the `input` matches the schema: `quantity` is present and is an integer, no wrong types, and the tool name is valid. It does not guarantee that the value is sensible. 100000 is a valid integer. Your code must check the value (range, ID exists, permission) and raise an error with an instructive message when it is wrong. That is the content team's advice, built on the docs claiming only schema conformance. — Lesson 3.7, mistake 14.

**12. (added 2026-11)** Forced tool use (`any` or `tool`) returns a 400 error on Sonnet 5.5 (and on Opus 5.5 and some others), and under manual extended thinking. The lesson suggests `auto` plus `strict: true`, or structured outputs when you need a fixed JSON shape. The teammate's mistake: `disable_parallel_tool_use` is not a top-level parameter. It goes inside the `tool_choice` object, for example `{"type": "auto", "disable_parallel_tool_use": True}`. — Lessons 3.8, 3.9, mistakes 12 and 13.

**13. (added 2026-11)** ONE user message, directly after the assistant message, holding three `tool_result` blocks, one for each of A, B and C, each with the matching `tool_use_id`. All `tool_result` blocks come before any text. A and B carry their data. C carries `is_error: true` and a message that says what went wrong and what to try next. Run A and B together, because read-only and independent calls are usually safe in parallel. Run the write C alone and in order, because side effects and ordering are easier to reason about one at a time. If a write fails and you decide not to run a later call, that call still gets a `tool_result` with `is_error: true` and a reason such as "Not executed: the preceding write_file call failed." — Lessons 3.9 and 3.10, mistakes 15 and 16.

**14. (added 2026-11, deepening)** The next request gets a 400 `invalid_request_error`: `thinking` or `redacted_thinking` blocks in the latest assistant message cannot be modified. Within a tool-use turn, every thinking block must go back complete and unmodified, next to its `tool_use` block, and the run of consecutive thinking blocks must match what the model produced. The fix is to append `response.content`, whole and unchanged. If you keep dicts, store the SDK blocks, or `block.to_dict()` / `model_dump(exclude_none=True)`. Never use a plain `model_dump()`, and never store a filtered copy. An empty `thinking` string with a `signature` is a complete block (on Claude 5 models `display` defaults to `"omitted"`), so filtering "empty" blocks drops real ones. On a preserved-thinking model, do not change `system`, `tools` or an earlier message (the history must be append-only), and do not toggle the thinking mode inside a tool loop. Changing the thinking settings also invalidates prompt caching. — Lesson 3.14, mistakes 19, 20.

**15. (added 2026-11, deepening)** The call may be incomplete. The loop must not run it, answer it, or append that response to `messages`. It sends the same `messages` and `tools` again with a larger `max_tokens`. Two limits: a ceiling on `max_tokens` (the runner page's example uses 8192) and a cap on the number of retries. After the cap, stop and report it: a truncated call is never a result. With thinking on, thinking tokens share `max_tokens`, so long thinking can cause the stop. The limits are our advice. The retry itself is from the stop-reasons page. — Lesson 3.15, mistake 21.

**16. (added 2026-11, deepening)** With the default `return_exceptions=False`, the first exception goes to the code that awaits `gather`, and the other tasks "won't be cancelled": they keep running, but their results are not collected. So the loop builds no `tool_result` for them, and the next request fails with the 400 "tool_use ids were found without tool_result blocks". Fixes: catch inside each task and return an `is_error` result (the `run_one` wrapper in lesson Part 6), or use `return_exceptions=True` and turn each returned exception into an `is_error` result. Both keep the results in the order of the awaitables. `TaskGroup` cancels the remaining tasks when one raises. That leaves their `tool_use` ids unanswered, so it fits "stop everything on the first failure" and not "answer every call". Also run write tools one at a time, not through `gather`. — Lesson Part 6, mistake 23.

**17. (added 2026-11, deepening)** A string, or a list of blocks of type `text`, `image`, `document` or `search_result`. (Computer use and browser use results are narrower: `text` and `image` only, and they must echo `toolset_name`.) Leaving `content` out sends an empty result. A text block before the `tool_result` gives a 400: `tool_result` blocks come first and any text after. — Lesson 3.13, mistake 2.

**18. (added 2026-11, deepening)** The docs read for this lesson do not say what the raw API returns in that case, so a guaranteed behaviour cannot be claimed. They do say that with `strict: true` the tool name is always valid and the input follows the schema. The Python SDK runner returns a "not found" error result for a name it does not have (the exact text is not shown). The guard is yours: look the name up in a dict of known tools, and if it is missing, return a `tool_result` with `is_error: true` whose text names the unknown tool, lists the valid tool names and says to call one of them. Also check required keys, and count consecutive errors so the loop stops after N. — Lesson 3.16, mistake 25.

**19. (added 2026-11, deepening)** No: the docs define no such metric. The method is our own, built on the engineering post: a labelled table of 20 to 30 realistic prompts with the acceptable first tools (including prompts where no tool should be called), each run several times, recording the first `tool_use.name`, and reporting the match rate plus the list of wrong-tool cases. Use a held-out set so that you do not tune to the test prompts. Also collect the runtime of tool calls and tasks, the number of tool calls, token use and tool errors. Many redundant calls may mean pagination or token limits need tuning. Many invalid-parameter errors may mean descriptions or examples need work. "Average tools per message" is computed over messages that have tool calls. The docs say it should be above 1.0 if parallel calls are working, so 1.0 means the model never made two calls in one turn. — Lesson 3.17, Part 9.

**20. (added 2026-11, deepening)** Not stated: the default value of `max_iterations`, and whether the default runner runs parallel tool calls at the same time or one by one (only eager streaming is documented as "one at a time"). So you always pass `max_iterations`, and if you need concurrency or a guaranteed order you write the loop by hand. `ToolError` is an intentional error response: it is sent as `is_error: true`, is not logged, and may hold a list of content blocks (text and image). A plain exception sends its `repr()` as text and is logged. A runner you break out of is not ended (`until_done()` would resume it), so call `runner.close()` for one you will not resume. — Lesson 3.18, mistake 26.

**21. (added 2026-11, deepening)** Copy `name`, `description` and `input_schema` (from `list_tools()`). The name passes through unchanged, and the same name and the model's `input` go to `call_tool`. A failed MCP call does not raise on the client: it returns a result with `is_error` set, and the loop forwards that flag in the `tool_result`. In the docs' sample only text blocks are joined into the content, so other block types are dropped. Keep the same turn cap (the sample stops at 10). Full client work is topic 5.5. — Lesson 3.19, Part 11.
