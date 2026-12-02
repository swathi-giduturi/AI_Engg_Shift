# 16.3 Quiz — self-check

Ten questions, easy to hard. Answer on paper first. Answers are at the end.

---

**Q1.** What are the four parts of an answer in this lesson's structure?

**Q2.** In what order do you do these? (a) check the fact list, (b) score the five criteria, (c) answer the follow-up, (d) answer the question.

**Q3.** What are the three conditions for passing one six-question round?

**Q4.** Which one is a measured result of yours, and which is not? (a) "My exact-match grader disagreed with my labels on 6 of 40 answers." (b) "Multi-agent systems use about 15 times the tokens of chat."

**Q5.** In an MCP `tools/list` reply, which four fields describe a tool?

**Q6.** You are asked, "How many clients does a host create?" What is the correct answer, and what does each client do?

**Q7.** An agent succeeds 75% of the time per trial. Which is larger for three trials, pass@3 or pass^3, and what is the source's figure for the second one?

**Q8.** A colleague proposes four agents for a task where all of them need the same shared context. Name two more kinds of task that are a poor fit for multi-agent, and say what you would reach for first.

**Q9.** An MCP server receives the user's access token from the client and forwards it unchanged to a downstream API. Name the attack, quote or paraphrase the rule that it breaks, and say what scopes the server's own token should start with.

**Q10.** You score an answer: Correct 2, Decision 2, Evidence 2, Cost 2, Follow-up 2. After checking the fact list you find you said "MCP is stateful with sessions" and named no version. What happens to your score, which rule allows it, and what should you have said instead?

---

## Added questions (added 2026-11, deepening)

**Q11.** In the `2025-11-25` MCP spec, what are the three messages that start a connection, in order, and what may the client send before the server has answered the first one?

**Q12.** Your MCP tool needs the user's API key in the middle of a call. Which elicitation mode do you use, why, and what does `accept` mean in that mode? What if the user closes the dialog?

**Q13.** Two prompts score 78% and 81% on 40 cases. Name the statistics you would report, why you would compare them with paired differences, and what the answer is likely to be on a set this small.

**Q14.** Two ranked lists are merged with Reciprocal Rank Fusion. Give the score a document gets from one list, say what `k = 60` is and what it is not, and say what a reranker does relative to RRF.

**Q15.** Your retry loop keeps failing on a 429 that has no `retry-after` header. Name the causes you must rule out (the spend cap, a plain rate limit and a ramp limit), the field that tells them apart, and what you do for each. What status does a workspace spend limit that you set yourself return, and what is the Claude Code exception?

**Q16.** An 8,000-token system prompt is sent on every turn. Which multipliers apply to a 5-minute cache write and to a read, which fields do you read to confirm the cache works, and name two edits that silently lose the saving.

**Q17.** A deny rule `Bash(aws *)` and an allow rule `Bash(aws s3 ls *)` both match a call. Which wins? Does a line in CLAUDE.md change the result? Why is a `PreToolUse` hook on `Edit|Write` alone not enough to protect `.env`?

---

## Answers

**A1.** Decision (what you chose, in one sentence), rejected alternative (and why not), evidence (from your own project: a number or a named artefact), cost (tokens, latency, complexity or risk).

**A2.** (d), then (c), then (b), then (a). One question is asked and answered, one follow-up is asked and answered, you score, and only then do you check the fact list.

**A3.** The total is 42 or more out of 60; no answer is Weak (0 to 4 points); no answer scored 0 on Correct. All three must hold.

**A4.** (a) is yours. (b) is Anthropic's reported figure and must be said as "Anthropic reports about 15 times". The lesson also says its experiments were not checked.

**A5.** `name`, `title`, `description` and `inputSchema` (a JSON Schema).

**A6.** One client per server. Each client keeps a connection to one server and gets context for the host. The host is the AI application that coordinates one or more clients.

**A7.** pass@3 is larger. pass@k (at least one success) rises with k; pass^k (all succeed) falls. The source's figure for 75% per trial over three of three is about 42%.

**A8.** Poor fit: tasks with many dependencies between agents, most coding tasks, and low-value tasks (any two). First reach for the simplest solution possible: a single call, a fixed workflow or one agent, and add complexity only when needed.

**A9.** Token Passthrough. The rule: "MCP servers MUST NOT accept any tokens that were not explicitly issued for the MCP server". Start with minimal scopes and avoid wildcard scopes such as `*`. (Say "the MCP security best-practices page" and do not claim a version.)

**A10.** Correct drops to 0, the total falls to 8 and the question is still Strong on points, but a 0 on Correct fails the whole round whatever the total. The lesson lets you lower a score after checking and never raise it. A good answer names the version you built against, and says that the architecture page shows `2026-07-28`, which is stateless (each request carries the protocol version and capabilities in `_meta`), with roots, sampling and protocol logging deprecated. Older versions worked differently. (Note: the architecture page does not say sessions never existed, and the security page still discusses session IDs. The fault in the answer is naming no version and stating one design as current, not the word "sessions".)

**A11.** (Spec `2025-11-25`.) First, the client sends an `initialize` request with `protocolVersion`, `capabilities` and `clientInfo`. Second, the server replies with its own `protocolVersion`, `capabilities`, `serverInfo` and optional `instructions`. Third, the client sends the `notifications/initialized` notification. Before the server has answered `initialize`, the client SHOULD NOT send anything except pings. If the server does not support the requested version it answers with another one it supports, and a client that cannot use that SHOULD disconnect. The `2026-07-28` architecture page describes a stateless design instead, so name the version.

**A12.** URL mode. Servers MUST NOT request passwords, API keys, access tokens or payment credentials in form mode. URL mode sends the user to an external URL, so the secret does not pass through the client. In URL mode `accept` only means the user agreed to open the URL, not that the interaction finished. The server MAY later send `notifications/elicitation/complete` with the `elicitationId`. A closed dialog is `cancel`, not `decline`: do not treat it as a refusal, offer an alternative or ask again later. URL mode is new in `2025-11-25`.

**A13.** Report an SEM with each score, and a 95% CI of the mean plus or minus 1.96 times the SEM. Compare on the same questions using paired differences, which remove the variance caused by question difficulty. The higher the correlation between the two models' scores, the smaller the SE of the difference. Report the mean difference, its SE, the CI and the correlation. If questions come in groups, cluster the standard errors. Use a power analysis to decide how many questions a target gap needs. On 40 cases the interval will be wide and probably include zero (the lab's example gave a paired CI from about -0.09 to 0.14), so you cannot claim B is better. The "wide on 20 to 50 tasks" caution is team advice, and the article gave no sample-size numbers.

**A14.** A document scores `1/(rank + k)` in that list, with rank starting at 1, and scores from all lists are summed. `k = 60` is a small constant that the Azure page says works best in experiments. It is not the nearest-neighbour `k`. A reranker (semantic ranker) runs after RRF, on the fused list, and reports its own score (`@search.rerankerScore`).

**A15.** Two causes to rule out: the tier's monthly spend cap (`error.details.error_code` is `enforced_spend_limit_reached`; this 429 never carries `retry-after`; it keeps failing until access resumes) and a plain rate limit or a ramp limit. A plain rate-limit 429 may lack `retry-after` (not every 429 carries it), so fall back to exponential backoff. A ramp-limit 429 (`ramp_limit_exceeded`, a cap on how fast usage may grow) normally gives `retry-after`: wait at least that many seconds, then hold traffic where requests succeed and raise by at most one step per minute, and start bulk jobs slowly. Tell them apart with `error.details.error_code`, and log the `request_id`. For the spend cap, stop retrying and fix the cap or the budget. A spend limit you set yourself on a workspace or org returns 400 `invalid_request_error`, except that Claude Code workspace limits can return a 429 with `retry-after` (rate-limits page).

**A16.** 1.25 times the base input price for a 5-minute write and 0.1 times for a read (0.05 on Opus 5.5 and Sonnet 5.5). Read `cache_creation_input_tokens`, `cache_read_input_tokens` and `input_tokens` (only the tokens after the last breakpoint). Total input is the sum of the three. A hit needs a 100% identical prefix and the prompt must be over the model's minimum cacheable length. Edits that lose the saving: changing tool definitions (invalidates tools, system and messages), and changing the system prompt, `tool_choice` or images, or thinking parameters. Waiting longer than the TTL also loses it (5 minutes by default, refreshed on each use).

**A17.** The deny rule wins: order is deny, then ask, then allow, the first match wins, and being more specific does not change that. No, a CLAUDE.md line does not change it, because "permission rules are enforced by Claude Code, not by the model". A hook on `Edit|Write` only sees those tools, and the hooks guide warns that Claude can still change protected files through shell commands, so you also add `Edit` deny rules such as `Edit(/.env)` and consider the sandbox. The sandbox itself does not cover built-in Read, Edit and Write or MCP servers.
