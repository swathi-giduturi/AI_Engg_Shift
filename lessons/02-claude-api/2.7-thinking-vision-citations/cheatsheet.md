# 2.7 Cheat sheet: Extended thinking, images, PDFs and citations

**What it is:** request options on the Messages API that let the model reason before answering (thinking), read images and PDFs, and point to the source text behind a claim (citations).

**Maturity:** images, PDFs, citations = **Established**. Thinking = **Established** as a feature; exact per-model rules = **Emerging** (re-check docs). Code below is a learning prototype, "not run by the content team".

## 1. Key terms

| Term | Meaning |
|---|---|
| `thinking` block | Content block before `text`; holds a summary (never raw reasoning) plus a `signature` to pass back unchanged |
| adaptive thinking | Model decides per request whether and how much to think |
| `budget_tokens` | Legacy fixed thinking budget (`type: "enabled"`); deprecated, 4.7+ models reject it with 400 |
| `between_tools` | Sonnet 5.5 only: no up-front thinking; this is its "off" |
| effort | Soft hint for thinking amount; set at `output_config.effort` |
| `display` | `summarized` / `omitted` / `updates` (beta); controls whether summary text is returned |
| `thinking_tokens` | `usage.output_tokens_details.thinking_tokens`; part of `output_tokens` |
| `image` block | Image input: `base64`, `url` or `file` source |
| `document` block | PDF input: `url`, `base64` or `file` source |
| citation | Entry in a `text` block's `citations` list pointing at source text |
| `page_location` | PDF citation: `start_page_number`, `end_page_number` (1-indexed, end exclusive) |

## 2. How it works

1. Thinking: omit `thinking` or send `adaptive` = ON; on Sonnet 5.5 send `between_tools` = OFF.
2. Response may hold `thinking` blocks then `text` blocks. Adaptive can skip thinking, so loop by block type.
3. Thinking is billed as output tokens, even if omitted from display; counts toward `max_tokens`.
4. Measure: read `thinking_tokens`; cost uses `input_tokens` and `output_tokens` only (thinking already inside).
5. PDF: base64-encode, build `document` block with `citations.enabled`, put it before the question.
6. Answer returns as several `text` blocks; claim blocks carry `citations`.
7. Verify in code that `cited_text` is on the cited page. A citation is evidence, not proof.

```text
messages[0].content = [
  { document: source=base64 pdf, citations.enabled=true }   <- PDF first
  { text: "question" }                                       <- question after
]
```

## 3. Syntax and commands

```python
thinking={"type": "adaptive"}                      # ON
thinking={"type": "between_tools"}                 # OFF on Sonnet 5.5
thinking={"type": "adaptive", "display": "summarized"}  # see summary text
```

```python
u = r.usage
u.output_tokens_details.thinking_tokens            # thinking cost, <= output_tokens
cost = (u.input_tokens * IN_PRICE + u.output_tokens * OUT_PRICE) / 1_000_000
```

```python
{"type": "image", "source": {"type": "url", "url": "..."}}   # put before text
{"type": "document",
 "source": {"type": "base64", "media_type": "application/pdf", "data": pdf_b64},
 "title": "My document", "citations": {"enabled": True}}
```

```python
for block in response.content:
    if block.type != "text":
        continue
    for c in (block.citations or []):
        if c.type == "page_location":
            print(c.cited_text, c.start_page_number, c.end_page_number)
```

```python
client.messages.count_tokens(model=MODEL, messages=...)   # estimate before send
# page numbers are 1-indexed: list index = c.start_page_number - 1
```

Setup: `pip install anthropic`, `ANTHROPIC_API_KEY` env var, `anthropic.Anthropic()`. Model: `claude-sonnet-5-5`.

## 4. Decision rules

- Use `between_tools` to turn thinking off on Sonnet 5.5; not `"disabled"` (400). Haiku 4.5: omit `thinking`. Sonnet 5: `"disabled"` works. Opus 5.5: cannot turn off.
- Use `adaptive` + `output_config.effort` on 4.7+ models; not `enabled` + `budget_tokens`.
- Lower effort to think less on Sonnet 5.5; not a system-prompt "think less" (not reliable).
- Use `max_tokens` as the hard cap; effort is only a hint.
- Use `display: "summarized"` only to see the text (demo); billing is the same either way.
- Use thinking where a measured accuracy gain justifies cost; not on easy tasks with zero gain.
- Test thinking with 10+ multi-step items, several runs per condition; not one prompt once.
- Use `field: value` lines for cited fields and parse them; not `output_config.format` and not "only JSON".
- Use `cache_control` on the `document` block to reuse a big PDF; keep one thinking config per conversation.
- Use a PDF with extractable text for citations; not a scan (cannot be cited).
- Agent loop: append `response.content` whole as the assistant turn; never filter `type == "thinking"` (drops `redacted_thinking`). Same thinking config for the whole tool turn. (added 2026-11)
- `tool_result` blocks go first in the user turn, text after. Forced `tool_choice` is a 400 on Sonnet 5.5 and Opus 5.5: use `auto`. (added 2026-11)
- Cut cost or latency: lower `output_config.effort` first; `max_tokens` is the only hard cap. `display: "omitted"` saves latency, not money. (added 2026-11)
- Do not send `temperature`, `top_p`, `top_k` to Opus 4.7 and later, Sonnet 5 and later, Haiku 5.5, Fable or Mythos (400). `top_p=1`, or `temperature` plus `top_p` together, is also rejected (default `top_p` is 0.99). `max_tokens` above 21,333 needs streaming. (added 2026-11)
- Keep history append-only (signature prefix check); keep one effort and thinking config per cached conversation. (added 2026-11)
- Many images or repeated use: upload once, use `file_id`; resize first. Never take a `file_id` from an end user; one workspace per tenant. (added 2026-11)
- RAG citations: `search_result` blocks (`search_result_location`) or custom content documents (`content_block_location`); cite whole blocks. (added 2026-11)

## 5. Common mistakes

- Send `"disabled"` to Sonnet 5.5 -> send `{"type": "between_tools"}`.
- `budget_tokens` on 4.7+ model -> `adaptive` + `output_config.effort`.
- `effort` inside `thinking` -> set `output_config.effort`.
- Assume a thinking block exists -> loop over blocks by `type`.
- Easy task for the experiment -> 10+ multi-step items.
- One run per condition -> run each several times.
- `stop_reason` is `"max_tokens"` -> raise `max_tokens` or lower effort.
- "Omitted means free" -> read `thinking_tokens`; billing is for full thinking.
- Mix cited and uncited documents -> citations on all documents or none.
- Citations plus `output_config.format` (400) -> parse `field: value` lines, validate with 2.3 model.
- Trust `cited_text` blindly -> check the quote on the page in code.
- Off-by-one pages -> pages 1-indexed, end exclusive (page 3 reads `3 to 4`).
- Change effort mid-conversation -> `cache_read_input_tokens` drops to 0; keep one config.
- No spending limit -> set Console limit and a per-script spend counter.
- 400 "blocks ... cannot be modified" -> echo the assistant turn verbatim, `redacted_thinking` included. (added 2026-11)
- 400 "Invalid signature ... bound to a different conversation" -> you changed `system`, `tools` or an earlier message; drop the named block and later thinking blocks, or use `block_binding` (beta header `thinking-binding-controls-2026-08-01`). (added 2026-11)
- Empty `thinking` text -> `display` defaults to `omitted` on 5.x models; the block is still valid, send it back. (added 2026-11)
- `between_tools` 400 at `xhigh`/`max` -> use effort `high` or below; it takes no other field. (added 2026-11)
- Files 404 or fail before inference -> wrong workspace, deleted or past `expires_at`; re-upload. (added 2026-11)
- "many-image requests" error -> over 20 images with one too large; resize to 3,000 px or less per side. (added 2026-11)

## 6. Numbers and limits

- Images: 100 per request (200k-context models), 600 others; max 8000x8000 px; 10 MB per image (base64) and 128 MB request cap; stricter per-image limit above 20 images. (vision)
- Image tokens = `ceil(w/28) x ceil(h/28)`. Standard cap 1,568 tokens / 1,568 px long edge; high-res (4.7+) 4,784 / 2,576 px. 1000x1000 = 1,296; 1920x1080 = 1,560 standard, 2,691 high-res. (vision)
- PDF: 128 MB per request; 600 pages (100 if context under 1M tokens); about 1,500-3,000 text tokens plus up to 1,568 image tokens per page; no extra PDF fee. (pdf-support)
- Legacy `budget_tokens`: minimum 1,024, less than `max_tokens`, a target not a cap. (extended-thinking)
- Docs examples use `max_tokens=16000` for thinking runs. (thinking)
- Prices per million tokens, read 2026-11-26, re-check: Sonnet 5.5 $2 in / $10 out; Haiku 4.5 $1 / $5; Opus 5.5 $4 / $20. 4.7+ tokenizer gives about 30 percent more tokens. (pricing)
- Defaults: adaptive on Sonnet 5.5, Opus 5.5, Haiku 5.5, Sonnet 5; off on Haiku 4.5, Sonnet 4.5, Opus 4.5, Sonnet 4.6, Opus 4.6. Effort default `high` (Opus 5.5, Haiku 5.5: `medium`). (thinking)

Added 2026-11 (deepening), all from the thinking, effort, files, vision, citations and caching pages:

- Effort levels: `max`, `xhigh`, `high`, `medium`, `low` at `output_config.effort`; a soft signal on all output tokens, not a budget. Defaults: `high` (Opus 5.5, Haiku 5.5: `medium`). Sweep on your own evals.
- Stream order: `content_block_start` (thinking) then `thinking_delta`s, one `signature_delta`, `content_block_stop`, then `text_delta`s. `thinking_tokens` only on final `message_delta`. Use `stream.get_final_message()` to rebuild blocks.
- `display` for progress updates: `omitted` empty; `updates` (beta header `thinking-display-updates-2026-08-18`) summary text; `summarized` summary. Progress updates bill at full length.
- Earlier-turn thinking: kept on Opus 4.5+, Sonnet 4.6+, Haiku 5.5, Fable, Mythos (counts as input); last turn only on older models and Haiku through 4.5. API filters for you.
- Caching: write 1.25x (5 min) or 2x (1 hour), read 0.1x (0.05x on Opus 5.5, Sonnet 5.5). Minimum prompt 512 tokens (Sonnet 5.5, Opus 5.5, Haiku 5.5), 1,024 (Sonnet 5), 4,096 (Haiku 4.5).
- Files API: 500 MB per file, 1 TB per org, about 500 requests per minute; `expires_in_seconds` 3,600 to 7,776,000; free to upload/list/delete, content billed as input; not ZDR-eligible; no beta header. Upload via `client.files.upload`, delete via `client.files.delete`.
- On Bedrock and Google-managed platforms only base64 image sources work. Sources: `base64`, `url`, `file`. Images in `tool_result` count toward the 20-image threshold.
- Search results: `search_result` needs `source`, `title`, `content`; only in `user` messages; citations all-or-nothing; `end_block_index` exclusive.
- Custom content document: `source: {"type": "content", "content": [text blocks]}`; each block is one chunk.
- Not verified: OCR vs vision comparison, exact oversized-image control name, manual-mode interleaved details, streaming citation field list.

## 7. Interview one-liners

- **When is thinking worth it?** When a with/without experiment (10+ items, repeated runs) shows an accuracy gain worth the extra output tokens and latency.
- **How to turn it off?** Model specific: `between_tools` on Sonnet 5.5, omit on Haiku 4.5, `"disabled"` on Sonnet 5, impossible on Opus 5.5.
- **How to measure thinking cost?** `usage.output_tokens_details.thinking_tokens`; it is inside `output_tokens`, so do not add it again.
- **How do you check citations?** Confirm `cited_text` appears on the cited page (1-indexed, end exclusive) and each field has a value and a citation; the API does not guarantee that.
- **Structured fields from a cited PDF?** `output_config.format` plus citations is a 400; ask for `field: value` lines, parse, match to overlapping blocks' citations, validate.

- **Thinking in an agent loop?** Echo `response.content` unchanged, `tool_result` first, one thinking config per turn; filtering by `type == "thinking"` loses `redacted_thinking`. (added 2026-11)
- **Cut thinking cost?** Lower effort first; `max_tokens` is the hard cap; omitting display saves latency only. (added 2026-11)
- **Cited answers over your own data?** `search_result` blocks or custom content documents, then verify `cited_text` against your stored chunk. (added 2026-11)

## 8. Links

- Effort: https://platform.claude.com/docs/en/build-with-claude/effort
- Thinking tool workflows: https://platform.claude.com/docs/en/build-with-claude/thinking-tool-workflows
- Files API: https://platform.claude.com/docs/en/build-with-claude/files
- Search results: https://platform.claude.com/docs/en/build-with-claude/search-results

- Thinking (Essential): https://platform.claude.com/docs/en/build-with-claude/thinking
- Citations (Essential): https://platform.claude.com/docs/en/build-with-claude/citations
- Troubleshooting thinking, exact 400 messages (Essential): https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting

## 9. Explain it back

Self-check before moving on (from the lesson; answer in your own words):

1. Sonnet 5.5 rejects `"disabled"`: what do you send instead, what happens to the response, why "omitted" display saves latency but not money, and which usage field shows real thinking cost.
2. Describe the experiment that decides if thinking is worth it: task, number of runs, what you record per run, and what result makes you turn it off.
3. For a PDF question with citations on: what comes back, what a `page_location` citation contains, how you check it, why `output_config.format` cannot be set, and what you do instead.
