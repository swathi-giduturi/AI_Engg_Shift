# 5.4 Quiz — resources and prompts

10 core questions, from easy to hard (plus 6 more added 2026-11, deepening, after question 10). Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** Name the three building blocks an MCP server can offer. For each one, say who decides when it is used.

**2. (easy)** Which of these two URIs is a direct resource and which is a resource template? Which protocol method lists each kind?

- a) `stats://queue`
- b) `tickets://{ticket_id}/detail`

**3. (easy)** True or false: "Prompts are user-controlled, so the user writes the prompt text." Explain.

**4. (easy)** A prompt function is defined as `def triage_ticket(ticket_id: str, focus: str = "priority")`. Which argument is required and which is optional? What rule decides it?

**5. (medium)** This resource returns a dictionary. What MIME type will a client see, and why? What is the one-line fix?

```python
@mcp.resource("stats://queue")
def queue_stats() -> dict[str, int]:
    """Live counts for the ticket queue."""
    return {"open": 2, "total": 3}
```

**6. (medium)** A client sends `resources/list` five times and then `resources/read` once for `stats://queue`. How many times did your `queue_stats` function run? What does a list response contain?

**7. (medium)** What happens with this code, and when does it happen?

```python
@mcp.resource("tickets://{ticket_id}/detail")
def get_ticket_detail(ticket: str) -> str:
    """One ticket's title and status."""
    return f"Ticket {ticket}"
```

**8. (medium)** A client reads `tickets://T-9999/detail` and that ticket does not exist. State what the server MUST return, what it MUST NOT return, and what a plain `KeyError` in your function would give instead. Which SDK exception gives the correct result?

**9. (hard)** A user picks a prompt and leaves out a required argument. Describe what happens. Then explain why this is different from what happens when a model calls a tool with bad input (5.3).

**10. (hard)** A team built a resource `tickets://{ticket_id}/detail`. In the Inspector it works. In their host, the model answers questions about tickets as if the data did not exist. Explain the most likely cause, and give two different ways to deal with it, with one cost for each.

---

## Added questions 11 to 16 (added 2026-11, deepening)

Pass mark for this block: 5 out of 6, answered in full sentences.

**11. (medium)** What is completion for, which two kinds of things does it apply to, and does it apply to tool arguments? A user types `T-10` in a template field and your handler returns every ticket ID in the system. What does the SDK do for you here, and what must you do?

**12. (medium)** A client loops over `resources/list` like this. Name the bug and say what the spec says.

```python
cursor = None
while True:
    page = list_resources(cursor)
    handle(page)
    cursor = page.get("nextCursor")
    if not cursor:
        break
```

**13. (hard)** A client subscribed to `board://sprint`. Task 1 changes, and the server publishes `board://sprint/tasks/1`. The client hears nothing. Give the cause. Then say what the notice that does arrive for `board://sprint` contains, and what the client must do next.

**14. (hard)** A resource read returns each signed-in user's own tickets. A developer sets `ttlMs: 60000` and `cacheScope: "public"`. What can go wrong, what should it be, and what can `cacheScope` not do even when set correctly?

**15. (medium)** Your resource function returns `bytes` for a PNG, with no `mime_type`. What does the client receive in the content item, and what is wrong with it? How do you fix it?

**16. (hard)** In Claude Code, a prompt is run as `/mcp__jira__create_issue login-bug high`. How are the arguments passed, and what does that mean for an argument value that has a space in it? What is Claude Code's behaviour for `@server:uri` mentions when run with `claude -p`?

---

## Answers

**1.** Tools, resources and prompts. A tool is a function the model can call, and the **model** decides when. A resource is passive, read-only data for context, and the **application** (the host) decides when. A prompt is a pre-built instruction template, and the **user** decides when. (Lesson section 3.1)

**2.** a) is a direct resource: it has one fixed URI. It is listed by `resources/list`. b) is a resource template: it has a `{placeholder}` blank, so it stands for many resources. It is listed by `resources/templates/list`. Both are read with `resources/read`, once the blank is filled in. (Sections 3.4 and 4)

**3.** False. "User-controlled" says who decides *when* a prompt is used: the user picks it on purpose, for example as a slash command or a button. It does not say who writes it. The server defines the content. (Section 3.5)

**4.** `ticket_id` is required and `focus` is optional. A parameter with no default becomes a required argument. A parameter with a default becomes an optional one. (Section 5, Part 2)

**5.** The client sees `text/plain`. The SDK turns the dictionary into JSON text, but the MIME type defaults to `text/plain` and is not worked out from the return value. The fix is `@mcp.resource("stats://queue", mime_type="application/json")`. (Section 5, Part 1; section 8, mistake 2)

**6.** Once. The resource function runs only on a read, for the requested URI. Listing does not call it. A list response contains definitions only: `uri` and `name`, plus optional fields such as `title`, `description`, `mimeType`, `annotations` and `size`. It contains no contents. (Section 4, resource flow steps 3 and 4; section 8, mistake 5)

**7.** The server fails to start. The placeholder is `ticket_id` and the function parameter is `ticket`, and the two must have the same name. The error is raised when the file is imported, as `ValueError: Mismatch between URI parameters {'ticket_id'} and function parameters {'ticket'}`. It does not wait for a read. (Section 5, Part 1; section 8, mistake 1)

**8.** The server MUST return JSON-RPC error `-32602` (Invalid Params), for example with the message "Resource not found" and the URI in `data.uri`. It MUST NOT return an empty `contents` array. A plain `KeyError` is an unexpected exception, and the SDK returns a generic `-32603` for it, which is the code for internal errors. Raising `ResourceNotFoundError` gives `-32602`. (Section 4, step 8; section 5, known weakness; section 8, mistake 3)

**9.** The request fails before the prompt function runs, as JSON-RPC error `-32602`, raised as `MCPError`. No messages are returned. With a tool, bad input comes back as an error *result* that the model reads, and the model can then call the tool again with a valid value. A prompt is picked by a user, and no model is in the loop to read an error and retry, so there is no tool-style error result. The practical lesson: give optional arguments a default and describe required ones clearly. (Section 5, "What happens when an argument is missing"; section 8, mistake 8)

**10.** Resources are application-driven. The host decides how, and whether, a resource enters the conversation, and the protocol does not mandate one way. The Inspector shows that the server is correct, but if the host does not attach the resource, the model never sees it. Two ways to deal with it:

- Attach the resource in the host, using whatever picker or mention the host offers. Cost: a person or the application must do it each time, and it depends on what that host supports.
- Offer a read-only tool for the same data as well, so the model can fetch it on its own. Cost: two things to maintain and keep consistent, and the model spends a turn deciding and calling.

A full answer also says that host support varies and was not verified by the content team for any specific host, so you check your own client. (Section 7, limits and trade-offs; section 8, mistake 6)

### Answers to questions 11 to 16 (added 2026-11, deepening)

**11.** Completion is autocomplete for the arguments of **prompts** and **resource templates**, like a dropdown in a code editor. It is not offered for tool arguments. The server declares the `completions` capability (in Python, registering a handler does this). The SDK does **not** filter by the typed value. Your handler must, for example `startswith(argument.value)`, ranking the best matches first and returning at most 100 values. Returning every ID is mistake 11 in the lesson. It is also a disclosure risk: the spec says servers MUST control access to sensitive suggestions. (Sections 3.9 and 5, Part 5)

**12.** `if not cursor` also stops on an empty string. The spec says an empty string is a valid cursor and is NOT the end. Stop only when `nextCursor` is missing (`cursor is None`). Also: never parse or build cursors, and never assume a page size. (Sections 3.12 and 8, mistake 16)

**13.** URI matching is exact in the Python SDK: a subscription to `board://sprint` does not match a child such as `board://sprint/tasks/1`. Subscribe to each URI you need. The notice for `board://sprint` carries only the `uri` (plus the subscription id in `_meta`), not the data. The client must call `resources/read` to get the content. If it was disconnected, events published meanwhile are dropped, so it also re-listens and re-reads. (Sections 3.10, 5 Part 6 and 8, mistakes 13 and 14)

**14.** A cached result marked `public` may be served to another user, which leaks one user's tickets. It should be `"private"`, which allows reuse only within the same authorization context. Even when set correctly, `cacheScope` is a caching hint and not access control: the spec says servers MUST NOT rely on it alone, so the server still checks who may read what. `ttlMs` is also only a hint. (Sections 3.12 and 8, mistake 17)

**15.** A `bytes` return is sent as a base64 `blob`, not `text`, which is correct. But the MIME type defaults to `text/plain` and is never inferred, so the PNG is mislabelled. Fix: `@mcp.resource("covers://x", mime_type="image/png")`. (Sections 3.11, 5 Part 3 and 8, mistake 18)

**16.** Arguments follow the command and are split on whitespace, so each argument is one token (`login-bug` and `high`). A value with a space becomes two tokens, so a prompt argument that needs spaces cannot be passed that way. Design arguments as single tokens, or take the free text some other way. With `claude -p`, a resource mention stays plain text and is not fetched and attached. (Section 6, "How a host shows resources and prompts"; verified for Claude Code only)
