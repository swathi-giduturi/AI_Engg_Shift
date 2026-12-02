# 5.4 Interview questions — resources and prompts

Nine questions an interviewer may ask for an agent engineering role (questions 1 to 5 core, 6 to 9 senior level, added 2026-11, deepening). They map to JD lines R2 (build MCP servers that connect agents to internal systems, APIs and data sources) and P1 (experience building or deploying MCP servers).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my handbook server I ..." is stronger than a general statement.

---

## Question 1 — An MCP server can offer tools, resources and prompts. How do you decide which one to use?

**A strong answer contains**

- One organising question: who decides when it is used? The model decides for a tool, the application (host) for a resource, the user for a prompt.
- A tool is a function the model can call. Use it when something has a side effect, or when the model must decide for itself when to fetch.
- A resource is passive, read-only data for context. Use it when the application or the user should attach the data.
- A prompt is a pre-built instruction template. Use it for a reusable workflow that a person starts on purpose.
- One concrete example of each from your own server, for example: closing a ticket is a tool, the text of one ticket is a resource template, "triage this ticket" is a prompt.
- An honest note that the three-step decision rule is a working summary of the control model in the docs, not a quote from the specification.

**A common weak answer**

"Tools are for actions, resources are for data, prompts are for prompts." This sorts by what the thing is and never says who is in control. It cannot explain why read-only data is sometimes still offered as a tool.

---

## Question 2 — Why not make everything a tool? A read-only tool can return the same data as a resource.

**A strong answer contains**

- It works, but it hands every decision to the model. Resources and prompts let the application and the user make some decisions instead.
- What a resource gives you: the application or user controls what enters the context, and the data has a stable address, a URI.
- What you give up: the model cannot fetch a resource on its own unless the host lets it. If the host does not attach it, the model never sees it.
- What a read-only tool gives you: the model fetches when it decides to, in any host that supports tools. The cost is that the model spends a turn deciding and calling, and the user has less say.
- Offering both for the same data is a valid choice. The cost is two things to maintain and keep consistent.
- Host support for resources and prompts varies, so you check the actual client before you rely on either.

**A common weak answer**

"Resources are the correct MCP way to expose data, so data should always be a resource." This ignores that the host decides whether a resource reaches the model. The opposite weak answer is "tools are all anyone uses, so I skip the rest", given with no trade-off.

---

## Question 3 — Walk me through what happens when a client reads a resource from your server, including the case where it does not exist.

*The interviewer may ask you to draw the sequence.*

**A strong answer contains**

- The server declares the `resources` capability when the client connects.
- The client discovers what exists: `resources/list` for direct resources and `resources/templates/list` for templates. The reply holds definitions only, such as `uri` or `uriTemplate`, `name`, and an optional `mimeType`.
- The resource function has not run yet. In the Python SDK it runs only on a read.
- The application chooses a resource. For a template the blanks are filled in. The client sends `resources/read` with the URI.
- The function runs and the server returns `contents`: an array of items, each with `uri`, `mimeType`, and either `text` or a base64 `blob`.
- The missing case: the server MUST return error `-32602` and MUST NOT return an empty `contents` array. An unexpected exception gives a generic `-32603`. In the SDK, raising `ResourceNotFoundError` gives the right code.
- One detail that shows hands-on work: the MIME type defaults to `text/plain` and is not inferred, or a placeholder that does not match a parameter name fails at import.

**A common weak answer**

"The client calls the resource and gets the data back." This skips discovery, never says when the function runs, and has nothing on the missing case. An interviewer hears someone who has read about resources and has not built one.

---

## Question 4 — What are the security concerns with resources, and with resource templates in particular?

**A strong answer contains**

- A template takes text from outside and uses it to find data. That makes it an attack surface.
- The spec's duties: servers MUST validate all resource URIs, and MUST sanitize file paths to prevent directory traversal when serving `file://` resources. Access controls SHOULD be implemented for sensitive resources.
- What directory traversal is: path parts such as `..` used to climb out of the allowed folder.
- What the Python SDK does by default: it rejects decoded template values with `..` path components, absolute paths, or a null byte. `safe_join` is the containment boundary when serving files from a folder, and it also catches symlink escapes.
- Your own check on top: look values up against known keys, and never join a template value straight onto a path.
- Proof, not trust: you tested with `..` and with an absolute path and saw both refused.
- Resource functions stay free of side effects, because reads may be repeated or cached. An action hidden in a read is a design fault and a safety fault.

**A common weak answer**

"Resources are read-only, so they are safe." Read-only still means it can read the wrong thing. A second weak answer names path traversal but cannot say what the server must do about it, or relies on the SDK default without having tested it.

---

## Question 5 — How do MCP prompts differ from tools in their arguments and their errors, and how does that change the way you write one?

**A strong answer contains**

- A prompt is a named, reusable template stored on the server. `prompts/list` discovers it, and `prompts/get` returns an array of messages, each with a role of `user` or `assistant`.
- The user decides when it is used. The server writes the content.
- Arguments have a `name`, a `description` and a `required` flag, and no types. Every value is sent as a string. A tool's schema can demand an integer or an enum. A prompt cannot.
- So the description must state the expected format, and the function must convert and check the value itself. The spec says servers SHOULD validate prompt arguments.
- Errors: a missing required argument or an invalid prompt name fails the request with `-32602`, before the function runs. There is no tool-style error result, because no model is in the loop to read it and retry.
- Design consequences: give optional arguments a default, keep required ones few and clearly described, and validate before building any message.
- When not to use a prompt: when no user is present to pick it, or when the model must trigger the behaviour itself. (This is the content team's inference from "user-controlled", not a documented statement.)
- An example of the string trap from your own work, such as arithmetic on an argument that silently produced the wrong text.

**A common weak answer**

"A prompt is just a tool that returns text." This misses who decides, the untyped arguments and the different error path. A second weak answer says "the user writes the prompt", which mixes up who controls *when* it is used with who writes it.

---

## Senior-level questions (added 2026-11, deepening)

Questions 6 to 9 are written for a senior or lead interview. They expect trade-offs, failure modes and honesty about what you have verified.

---

## Question 6 — Your MCP server runs on three replicas behind a load balancer, and clients subscribe to resource updates. Walk me through the design and where it fails.

**A strong answer contains**

- In the 2026-07-28 spec, `subscriptions/listen` opens a long-lived stream. The request carries a `notifications` filter (`toolsListChanged`, `promptsListChanged`, `resourcesListChanged`, `resourceSubscriptions`), and the server MUST NOT send types that were not requested.
- The server MUST send `notifications/subscriptions/acknowledged` first, listing what it will honour. The client compares it with what it asked for. Every notice carries the subscription id in `_meta`, which matters on stdio where several subscriptions share one pipe.
- `notifications/resources/updated` carries only the `uri`. It is a cue. The client re-reads with `resources/read`.
- Failure modes: older clients use `resources/subscribe`, so "no notifications" may be a version mismatch. The Python SDK matches URIs exactly (a parent does not match a child). A stream is not a replay log, so a disconnect drops events and the client must re-listen and re-read. On stdio the client MUST re-send `subscriptions/listen` after reconnecting.
- The silent one: the default in-memory bus is per process. A publish on one replica does not reach a stream on another and nothing errors. The fix is a shared `SubscriptionBus` (`publish`, `subscribe`) passed as `subscriptions=`.
- Access: by default any caller can watch any published URI. Gate it with middleware that checks each URI against the caller, once per stream, and close the connection if access ends.
- What you have not verified: that a given host consumes `subscriptions/listen` at all. Claude Code's page only says `list_changed` is handled.

**A common weak answer**

"Publish a notification and clients get the new data." This misses that the notice holds no data, the per-process bus problem, dropped events and the re-read habit. It also never says that no error appears when it breaks.

---

## Question 7 — How do cache hints, pagination and per-caller lists interact in MCP, and what do you do wrong if you treat them as security?

**A strong answer contains**

- Pagination: `resources/list`, `resources/templates/list`, `prompts/list` and `tools/list` use an opaque cursor. The server picks the page size. A missing `nextCursor` is the end, and an empty string is a valid cursor, not the end. An invalid cursor SHOULD give `-32602`. Clients never parse or build cursors.
- Caching (spec 2026-07-28): servers MUST put `ttlMs` and `cacheScope` on complete results of the list and read methods. `ttlMs` is a freshness hint like `max-age`, not a polling interval; absent or negative means 0. Each page is cached on its own, all pages of one list share one `cacheScope`, and there is no cross-page consistency, so duplicates or gaps are possible. A `notifications/resources/updated` invalidates a cached resource at once.
- `cacheScope`: `public` for results the same for everyone, `private` for results that depend on the user. A wrong `public` on user-specific data could leak across users. The spec says servers MUST NOT rely on `cacheScope` alone for access control.
- Per-caller lists: the list MAY vary with the request's authorization, and MUST NOT vary per connection or as a side effect of other requests. Servers SHOULD check permissions before operations.
- Honest limit: the Python SDK pages checked show pagination only on the low-level `Server`, and do not show how to set `ttlMs` or `cacheScope`. A strong candidate says so, and says the SDK example's invalid-cursor result (`-32603`) differs from the spec's SHOULD (`-32602`), so you test your own server.

**A common weak answer**

"Mark everything `public` with a long TTL for speed." This ignores user-specific reads, and treats a caching hint as an access decision. A second weak answer assumes a fixed page size or stops paging on an empty cursor.

---

## Question 8 — Completions look harmless. What is the risk, and how would you implement them safely?

**A strong answer contains**

- Scope: completions apply to prompt arguments and resource-template parameters, not tool arguments. The request is `completion/complete` with `ref` (`ref/prompt` or `ref/resource`), `argument` (`name`, `value`) and optional `context.arguments` for already-chosen values.
- At most 100 values per response, with optional `total` and `hasMore`, ranked by relevance. The server declares `completions`. A missing capability gives `-32601`.
- The risk: a suggestion list is a data-disclosure surface. The spec's MUSTs: validate all inputs, rate limit, control access to sensitive suggestions, and prevent information disclosure through completions.
- The Python SDK does not filter by the typed value, and returns an empty list for `None` or an unknown argument. The handler must filter by prefix and also by the caller, using `context.arguments` for dependent fields (for example repos for the chosen owner).
- Not access control: hiding a name in a dropdown does not protect the read. Both the dropdown and the operation need their own check.
- A hands-on detail: a hidden service should give `[]`, not an error, so the answer does not confirm that it exists.
- Clients SHOULD debounce and cache. You cap and index on the server so a keystroke does not scan everything.

**A common weak answer**

"Return the matching names." It stops at the happy path, ignores who is asking, and treats an empty result and an error as the same thing.

---

## Question 9 — A model in your host ignores a resource that clearly exists. How do you diagnose it, and what do you ship?

**A strong answer contains**

- Resources are application-driven. The host decides whether they reach the model, and the protocol does not mandate how. The Inspector proves the server is right and says nothing about the host.
- For Claude Code (verified from its MCP page only): `@` lists resources next to files, and `@server:protocol://resource/path` attaches one. With `claude -p`, a mention stays plain text. A `deny` rule on `ReadMcpResourceTool` stops reads. Hidden `ui://` resources can still be read by URI.
- Prompts show as `/servername:promptname (MCP)` and `/mcp__servername__promptname`, with whitespace-split arguments, so a free-text argument with spaces is a design problem.
- Size: the documented limits are for tool output (warning at 10,000 tokens, a default maximum of 25,000, text over 50,000 characters saved to a file). None is documented for resource reads. Keep resources small or split with a template.
- Decision: if the model must reach the data on its own, ship a read-only tool as well, and say what that costs (two things to keep consistent, a model turn).
- What you have not verified: other hosts, and whether Claude Code uses completions or `subscriptions/listen`. You test your own client rather than assume.

**A common weak answer**

"The server is fine, so it is a model problem." This blames the model and never mentions that the application decides, or that a tool fallback exists.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
