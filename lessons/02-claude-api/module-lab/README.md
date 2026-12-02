Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 2: a research-notes assistant on your own loop

## Goal

Build a command-line research-notes assistant. You write the loop yourself. No framework.

The program takes one question. It then does this:

- It calls three notes tools. It runs them in parallel where it is safe.
- It uses one server-side tool (web search).
- It returns a result that passes validation against a data model.
- It retries failed calls, with waits that grow, and it stops hard when a limit is hit.
- It shows streamed progress while it works.
- It uses prompt caching.
- It ends with one line: the cost of the run.

## What it combines

Each row names the topic and the file in this repository that teaches it.

| Topic | What you reuse from it | Source |
|---|---|---|
| 2.1 Messages and stop reasons | The `messages` list, the `system` prompt, reading `stop_reason`, reading text blocks | `lessons/02-claude-api/2.1-messages-and-system-prompts/lesson.md` |
| 2.2 Tool use and the loop | Tool definitions, `tool_use` and `tool_result`, the turn cap, parallel calls, `is_error`, `strict: true`, good descriptions | `lessons/02-claude-api/2.2-tool-use-agent-loop/lesson.md` |
| 2.3 Structured output | A Pydantic model for the result, validate, repair with a cap, check `stop_reason` before parsing | `lessons/02-claude-api/2.3-structured-output/lesson.md` |
| 2.4 Errors, retries, rate limits | `max_retries=0`, `is_retryable`, backoff with jitter, three hard stops, bad tool input | `lessons/02-claude-api/2.4-errors-retries-rate-limits/lesson.md` |
| 2.5 Streaming | `client.messages.stream`, progress lines, `get_final_message()`, errors in a stream | `lessons/02-claude-api/2.5-streaming/lesson.md` |
| 2.6 Caching and token counting | `cache_control`, the four usage fields, `cost_of`, `count_tokens` | `lessons/02-claude-api/2.6-prompt-caching-and-token-counting/lesson.md` |
| 2.7 Thinking, images, PDFs, citations | Only two facts: thinking tokens are billed as output tokens and are already inside `output_tokens`; citations clash with `output_config.format` on document blocks | `lessons/02-claude-api/2.7-thinking-vision-citations/resources.md` |
| 2.8 Server-side tools | `web_search` with `max_uses`, `server_tool_use` blocks, `pause_turn`, mixed turns, search cost | `lessons/02-claude-api/2.8-server-and-built-in-tools/lesson.md` |

Extension from `curriculum/GAP_ANALYSIS.md`, Step 6: this lab includes parallel tool calls and one server-side tool. They add 0.5 hours. The 4.5 hours below already include them.

## Prerequisites

- Topics 2.1 to 2.8, or the fallback starters in `starter.md`.
- Python 3.10 or later. The `anthropic` package needs it. Source: 2.1 `resources.md`.
- From module 1: virtual environments and a first test (1.1), a Pydantic model (1.2), a JSON schema (1.3), async code (1.4), environment variables (1.6).

## Setup

1. Make a folder and a virtual environment.

   ```bash
   mkdir notes-assistant && cd notes-assistant
   python3 -m venv .venv && source .venv/bin/activate
   pip install anthropic pydantic jsonschema pytest
   ```

   The `anthropic` and `jsonschema` install lines come from the 2.1 and 2.4 `resources.md` files. `pydantic` comes from topic 1.2. `pytest` comes from topic 1.1.

2. Set your key in the shell. Never write it in a file.

   ```bash
   export ANTHROPIC_API_KEY="your-api-key-here"
   ```

   The SDK reads this variable by itself. Your code must never print it. It must fail with a clear message if it is missing.

3. Copy the synthetic data from `starter.md` (section 1) into `data.py`. The notes are made up. No real data is used anywhere in this lab.

4. Use this model ID in one constant: `claude-sonnet-5-5`. Source: 2.2 `resources.md`.

## Time

About 4.5 hours. This is an estimate, not a measurement.

| Part | Hours |
|---|---|
| Setup, data and the three tools (milestone 1) | 0.75 |
| The loop and the server tool (milestone 2) | 0.75 |
| Structured result (milestone 3) | 0.5 |
| Streamed progress (milestone 4) | 0.5 |
| Retries and hard stops (milestone 5) | 0.75 |
| Caching and the cost line (milestone 6) | 0.75 |
| End-to-end checks and write-up (milestone 7) | 0.5 |

## Cost: paid calls and a paid server tool

**This lab spends real money.** Every live run calls the model. Web search is billed on top.

What the topics' `resources.md` files give us:

- `claude-sonnet-5-5` costs $2 per million input tokens and $10 per million output tokens.
- A cache write costs $2.50 per million. A cache read costs $0.10 per million.
- Web search costs "$10 USD per 1,000 searches", plus normal token costs. A failed search is not billed.
- Counting tokens with `count_tokens` is free.

Our own rough guess, not a measurement: one live run costs a few cents to about fifteen cents. About 15 live runs in total should cost a few dollars at most. Your numbers will differ. The cost line you build in milestone 6 gives you the real figure.

Limits to set before you start:

1. In the Claude Console, set a spending limit if it offers one. We could not confirm where this setting lives, because the 2.8 brief found no page for it. Look in the Console yourself.
2. In code, keep `max_uses` at 2 on web search. Keep a per-run cost cap (milestone 5).
3. Keep to the live-run budget in `lab.md`. Each milestone says how many live runs it needs.
4. A limit you set yourself returns HTTP 400. The monthly cap returns a 429 with no `retry-after`. Never retry either. Source: 2.4 `resources.md`.

Local route, with no cloud spend:

- Milestones 1, 3, 5 and 6 can be built and tested with the fake client in `starter.md` (section 2). No API key is needed.
- Only the live checks need paid calls. Skip them and mark them "not run" in your write-up if you have no credit.

If web search is disabled for your organisation, or you have no credit for it, use tool search as the one server-side tool. It has no per-use charge beyond tokens. See `starter.md` (section 8). Source: 2.8 `resources.md`.

## Files in this folder

- `lab.md`: the milestones you build on your own.
- `starter.md`: synthetic data, a fake client, and a fallback starter for every earlier topic this lab reuses.
- `solution.md`: a reference design and key code. Read it last.
- `rubric.md`: how to grade yourself.
