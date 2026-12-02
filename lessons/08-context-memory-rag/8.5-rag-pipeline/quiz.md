# 8.5 Quiz — the RAG pipeline

17 questions, easy to hard. Answer on paper first, then check the answers at the end. Questions 1 to 4 are easy, 5 to 8 medium, 9 and 10 harder. Questions 11 to 17 were added in the 2026-11 deepening pass and cover the new lesson sections.

---

**1.** Name the four steps of RAG as the lesson describes them.

**2.** Which field of a `search_result` block should hold your chunk id, so that it comes back inside each citation?

- A. `type`
- B. `title`
- C. `source`
- D. `content`

**3.** True or false: citations on `search_result` blocks are on by default, so no setting is needed.

**4.** You enable citations on two search results and leave them off on the third, in one request. What happens?

**5.** A cited answer arrives as a `response`. Your code prints `response.content[0].text` and the answer looks cut off after one sentence. What is the cause, and what is the fix?

**6.** Where may `search_result` blocks appear in a request: in the `system` prompt, in user messages, in assistant messages, or in both user and assistant messages? Which method of giving them to Claude does this lesson use, and which one is left for topic 8.8?

**7.** In `show`, `cited - allowed` is not empty. The Citations page says citations are "guaranteed to contain valid pointers to the provided documents". So where is the bug most likely to be?

**8.** For the question "What is the office dress code?" no document has an answer. `retrieve(question, collection, k=3)` is called. What does it return, and what does that tell you about where the "I don't know" must come from?

**9.** You halve the chunk size. Give one thing that gets better and one that gets worse, with the reason for each. Then say what raising `k` from 3 to 20 gains and what it can cost.

**10.** A colleague asks for the answer to come back as a JSON object, with each field cited, in the same request. They set `output_config.format` and enable citations. What happens, and what does the Citations page suggest instead? Also say why asking in the prompt for "only a JSON object" is risky.

---

## Added questions (added 2026-11, deepening)

Questions 11 to 17 cover lesson sections 3.8 to 3.14. They are medium to hard.

**11.** You build a LangChain recursive splitter with its defaults and expect chunks of about 4,000 tokens. What are the real defaults for `chunk_size` and `chunk_overlap`, in what unit are they counted, and what happens if you set the overlap larger than the size?

**12.** `leave-policy.md` shrinks from 3 chunks to 2. You run `upsert` with ids `leave-policy.md#0` and `leave-policy.md#1`. Which chunk is left in the store, why is it a problem, and what two calls fix it? What must each chunk have carried in its metadata from the first index?

**13.** Retrieval returns the 3 nearest chunks for every question, including one with no answer. You want to skip the model call when nothing relevant was found. Describe how you would pick a distance threshold, and name two changes that would make the threshold wrong. Does a smaller distance mean closer in Chroma's default space?

**14.** Your RAG prompt is 400 tokens. You mark it with `cache_control` on `claude-sonnet-5-5`. Both `cache_creation_input_tokens` and `cache_read_input_tokens` are 0 and there is no error. Why? Separately: if you switch citations on for one request and off for the next, what happens to the cache?

**15.** Your corpus is not fully trusted. Anthropic says untrusted content belongs in `tool_result` blocks. This lesson put `search_result` blocks in a plain user message. State the tension. Then say why you cannot both JSON-encode a chunk and cite it through a `search_result` inside one `tool_result`.

**16.** You stream a cited answer in Python and loop over `stream.text_stream`. You see the text but no citations. Why, and where do citations arrive in the event stream?

**17.** Your whole knowledge base is 150,000 tokens. Anthropic's article says a knowledge base under 200,000 tokens can go into the prompt without RAG. The models page lists a 1M token context window. Should you drop RAG? What would you check before deciding, and what must you not do with the two numbers?

---

## Answers

**1.** Split the documents into pieces (chunks). Find the pieces most relevant to the question (retrieval). Give those pieces to the model along with the question. Have the answer cite the pieces it used.

**2.** C, `source`. It can be any stable string, and it is returned unchanged in the citation. `title` also comes back, but a title (file name) does not tell chunks apart.

**3.** False. Citations are off by default for search results. Set `"citations": {"enabled": true}` on the blocks. If you forget, the answer looks fine but has no `citations` lists.

**4.** The request returns an error. Citations are all-or-nothing in one request: every search result has them, or none does.

**5.** A cited answer is several `text` blocks, and `content[0]` is only the first. Loop over `response.content`, skip blocks that are not `text`, and join the `text` of each (and collect citations from each block).

**6.** In user messages only. An assistant message that contains one is rejected. Not in `system`. The lesson uses Method 2: put the blocks directly in a user message. Method 1, a tool you define that returns the blocks, needs tool use and is for topic 8.8.

**7.** In your own code. The API's pointers are valid for what you sent, so a source that retrieval did not return means you built the blocks from a different list than the one you checked against, or you set `source` to something other than the chunk id (for example the file name).

**8.** It returns 3 chunks anyway, because `retrieve` always returns the `k` nearest, however poor they are. It never says "nothing matches". So, without a retrieval gate (lesson 3.12, lab Step 14, a distance cut-off that skips the model call), the "I don't know" must come from the model, which needs permission and an instruction in the system prompt. The gate is the other defence. Your code then checks the result (no citation), and a person or an evaluation judges whether that was correct. The guide says such instructions "don't eliminate" hallucinations.

**9.** Smaller chunks: better, finer citation boundaries (a citation points at a smaller piece of text). Worse: more context lost, because a chunk cut away from its surroundings can lose key facts, such as which policy it belongs to. Raising `k` to 20: better chance the right chunk is in the set (Anthropic found 20 best for their data). Cost: more input tokens on every question, and too much information can distract the model. The sources say to test both values on your own data.

**10.** Citations and structured outputs do not work together: that request returns a 400 error. The page suggests asking for one line per field and parsing those lines yourself, then checking each field has a value and at least one citation. Asking only for JSON in the prompt is risky because you cannot count on every field having a value and a citation. The Citations page makes this point for structured extraction ("The API doesn't guarantee either" a value or a citation per field), so you check each field yourself. Checking any answer for a citation is the content team's own precaution, not a statement from that page.

**11.** `chunk_size` 4000 and `chunk_overlap` 200 (base `TextSplitter`, master-branch source). They are counted with `length_function = len`, so in **characters**, not tokens, unless you change the length function (for example `from_tiktoken_encoder`, whose counts only approximate Claude's tokens). An overlap larger than the size raises `ValueError`: "Got a larger chunk overlap ... than chunk size ..., should be smaller." A hand-written chunker with this mistake may loop forever or repeat text.

**12.** `leave-policy.md#2` is left. `upsert` updates or adds only the ids you give it. The stale chunk still holds old text, still gets retrieved, and can be cited for a rule the file no longer has. Fix: `delete(where={"source_file": "leave-policy.md"})`, then add the new chunks. Each chunk must have `source_file` in its metadata from the first index, or the delete finds nothing. Delete is destructive and cannot be undone.

**13.** Run questions that have no answer and record the best distance for each. Run questions that do have answers and record the best distance for each. Put the threshold between the worst answerable value and the best unanswerable value. If the groups overlap, the problem is in retrieval, not the number. If the best chunk fails the gate, skip the model call and say "I do not know". Changes that make it wrong: a new embedder, a new `input_type`, a new chunker or chunk size, or a different distance space (`l2` default, `cosine`, `ip`). In the default `l2` space a smaller distance means closer. No page gives a recommended threshold value.

**14.** Below the minimum cacheable length the prompt is processed without caching and no error is returned. The minimum is 512 tokens on `claude-sonnet-5-5`, `claude-opus-5-5` and `claude-haiku-5-5`, so 400 tokens is too short. Both cache fields at 0 is how you notice. Toggling citations (or web search) invalidates the `system` and `messages` cache levels, so do not flip it between questions if you want hits.

**15.** Anthropic's advice is to put untrusted content in `tool_result` blocks, where Claude is trained to treat instructions with appropriate skepticism. Method 2 puts `search_result` blocks in a user message. The Search results page does not say how Claude weighs instructions inside a `search_result` block. So for an untrusted corpus Method 1 (a tool that returns the blocks, topic 8.8) fits the advice better, and you apply the other measures either way (system-prompt policy, screening, least privilege, a code check, red-teaming). JSON-encoding uses a `text` block, and a `tool_result` that holds any `search_result` block must hold only `search_result` blocks, or you get a validation error. Choose one per request.

**16.** `text_stream` yields text only. Citations arrive as `citations_delta` deltas inside `content_block_delta` events, each holding one citation to add to the `citations` list of the current `text` block. The event order is `message_start`, `content_block_start`, `content_block_delta` (with `text_delta` and `citations_delta`), `content_block_stop`, `message_stop`. You need the raw events. A Python loop for this was not in the sources, so test yours against real events.

**17.** Not automatically. Do not merge the two numbers: the 200,000 figure is the article's, written for older limits, and the 1M window is a different thing. No page gives an updated threshold. Before deciding, weigh cost per request (input tokens billed every time; a cached prefix read costs 0.1x, 0.05x on Sonnet 5.5 and Opus 5.5, with a 5-minute default life), whether the corpus changes often, whether you need per-chunk citations or per-user access control, and accuracy (long inputs have position effects; Anthropic advises quoting first). A small, stable, cacheable corpus favours long context. A large or changing one, or one needing citations and access control, favours RAG. That table is the content team's reasoning, not a source.
