# 16.3 Mock interviews, one question at a time

**Outcome:** you can pass a mock round for each of the four target roles in `MASTER.md`, answering from your own project decisions and scoring yourself against the rubric.

**Maturity:** mock-interview practice itself is **Established**. It is a rehearsal and self-scoring habit. The technical content it tests varies. Workflow patterns and evaluation basics are **Established**. MCP is **Emerging**: the spec changed its protocol version and deprecated features. Multi-agent orchestration and agent security practice are **Emerging**. These labels are the brief writer's judgement, based on the version changes shown on the MCP page and the sources' own cautions about cost and compounding errors. ([MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture), [multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))

**Cost note:** a mock round needs no install and no code. It is spoken or written answers that you score yourself. If you choose to have Claude play the interviewer through the API, that costs normal model usage. This lesson does not name a model, because none was verified for this topic. Account and cost details are in topic 2.1.

**A note on sources:** much of this lesson is a practice method, not a technical fact. Where a rule comes from the content team and not from a document, the lesson says so.

---

## 1. Why this matters

**In the job description**

- **R9** — "Document patterns and mentor engineers on effective agentic development practices." (`curriculum/JD.md`) To document a pattern or mentor someone, you must explain a decision out loud, name what you rejected, and survive a challenge. A mock interview trains exactly that.

**In `MASTER.md`**

- `MASTER.md` names four target roles: Agentic AI Engineer, GenAI Engineer, Agentic Automation Architect and AI Engineering Lead.
- It says interview preparation must include Python coding, system design, MCP development, multi-agent orchestration, RAG, context engineering, evaluation, security and production debugging.
- It says to conduct mock interviews one question at a time, challenge weak answers, and evaluate your ability to explain actual implementation decisions.

Python coding is topic 16.1. System design is topic 16.2. This topic covers the other seven areas.

**Added 2026-11 (deepening): three more areas and deeper banks.** The seven areas above are the ones `MASTER.md` lists. Real loops for these roles also ask about Claude Code and the Agent SDK, about cost and performance, and (for the Lead role) about behaviour and leadership. Section 6 now has a question bank for each of those three areas, and each of the seven original areas has a deeper "depth bank" with extra questions. Each of the deepened areas has at least five questions (the original RAG, context and security areas now do; the original sets alone were smaller), so a repeat round does not redraw the same cards. The size target and the question stems are team advice, not from a document.

**In real systems**

The same skill is used outside interviews. A design review, an incident review and a mentoring session all ask the same thing: "Why did you build it this way, and what did it cost?" If you can answer that under pressure, you can do the R9 part of the job.

---

## 2. Prerequisites

- **16.1 Python coding interviews for agent roles.** You can solve a timed coding problem while talking through your reasoning, and fix a broken agent loop under time pressure. This topic reuses the habit of reasoning out loud.
- **16.2 System design for agentic systems, with the interview notes pulled together.** You can design an agentic system on a whiteboard in 40 minutes and defend each trade-off. This topic reuses the habit of defending trade-offs, and the interview notes that 16.2 pulled together.

Those two topics depend on all the earlier modules, so this lesson assumes you have built the three `MASTER.md` projects and kept decision records in `DECISIONS.md`. You will answer from them.

The 16.1 and 16.2 lessons were not available when this lesson was written. If their rubrics use different scales, use the rubric in this lesson for this topic's rounds.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What a mock round is

A **mock interview** is a rehearsal of a real interview. A **mock round** is one sitting of it for one target role. In this lesson a round has six questions.

A **rubric** is a fixed list of things a good answer must do, with points for each. You score every answer against the same rubric, so your scores can be compared over time.

### 3.2 One question at a time

The rule from `MASTER.md` is: one question at a time, and weak answers get challenged. The content team turns that into a five-step cycle for every question.

1. One question is asked.
2. You answer, out loud or in writing.
3. One **follow-up** is asked. A follow-up is a second question that challenges the weakest part of your answer.
4. You answer the follow-up.
5. You score yourself against the rubric. Only then do you look at any fact list or model answer.

Step 5 has an order on purpose. Score first, then check. If you look at the fact list first, you will score what you now know, not what you said. This is the content team's advice, not a rule from a document.

### 3.3 The four-part answer

The sources do not give an answer structure. The content team uses this one. Every answer has four parts.

| Part | What you say |
|---|---|
| **Decision** | What you chose, in one sentence. |
| **Rejected alternative** | What else you could have done, and why you did not. |
| **Evidence** | What happened in your own project that supports the choice. A number you measured, a failure you saw, a decision record you wrote. |
| **Cost** | What the choice costs: tokens, latency, complexity, risk. |

Interviewers push hardest on the last two. A candidate who has only read about a pattern can give the first two parts. Only a candidate who built it can give evidence and cost.

### 3.4 Your numbers and other people's numbers

Use only numbers you measured in your own runs as your results.

When you quote a figure from a published article, say whose it is. Say "Anthropic reports that multi-agent systems use about 15 times the tokens of chat". Do not say "multi-agent costs 15 times more" as if you measured it. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))

The brief for this lesson did not check the experiments behind Anthropic's figures. Treat them as reported, not as proven by you.

### 3.5 The rubric

No source defines a rubric or a pass mark for these roles. The rubric below is written by the content team.

Score each answer on five criteria. Each is worth 0, 1 or 2 points. The maximum is 10 per question.

| Criterion | 0 | 1 | 2 |
|---|---|---|---|
| **Correct** | A technical statement was wrong. | Correct but vague, or a version was not named where it matters. | Every technical statement matches the fact list. |
| **Decision and alternative** | No clear decision. | Decision stated, no alternative. | Decision and a rejected alternative, with the reason. |
| **Evidence** | No evidence, or a published figure quoted as your own. | Evidence from your project, but no number or artefact. | A measured number or a named artefact (decision record, trace, eval report) from your project. |
| **Cost** | No cost or limit named. | A cost named in general terms. | A specific cost or limit, and when you would choose differently. |
| **Follow-up** | Could not answer, or repeated the first answer. | Partly answered. | Answered directly and it held up. |

**Recording the score.** `INTERVIEW_NOTES.md` has the columns Date, Topic, Question, Answer quality (Weak / OK / Strong) and What to improve. Map your points like this:

| Points | Answer quality |
|---|---|
| 0 to 4 | Weak |
| 5 to 7 | OK |
| 8 to 10 | Strong |

**Pass mark for one round (six questions, 60 points).** All three must be true:

1. The total is 42 or more.
2. No answer is Weak.
3. No answer scored 0 on **Correct**.

A wrong technical statement is the most damaging thing in a real interview. That is why one 0 on **Correct** fails the round, whatever the total. This is the content team's judgement.

### 3.6 Four roles, four weightings

The four roles come from `MASTER.md`. The weighting below is the brief writer's suggestion. It is not from `MASTER.md`.

| Role | What the round leans on |
|---|---|
| Agentic AI Engineer | The loop, tools, MCP code |
| GenAI Engineer | RAG, evaluation |
| Agentic Automation Architect | Design trade-offs, justifying multi-agent |
| AI Engineering Lead | Mentoring, decision records, risk |

Each round draws six questions from the seven areas. The numbers are how many questions come from each area.

| Area | Agentic AI Engineer | GenAI Engineer | Automation Architect | Engineering Lead |
|---|---|---|---|---|
| MCP | 2 | 0 | 1 | 0 |
| Multi-agent | 1 | 0 | 2 | 1 |
| RAG | 0 | 2 | 1 | 0 |
| Context engineering | 1 | 1 | 0 | 1 |
| Evaluation | 0 | 2 | 1 | 1 |
| Security | 1 | 1 | 1 | 1 |
| Production debugging | 1 | 0 | 0 | 2 |

Three fixed rules for building a round (content team's rules):

- Whenever a round has a multi-agent question, one of them must be the "do not use multi-agent here" question. `MASTER.md` says to avoid multi-agent when a simpler design fits.
- The production-debugging question is built from your own Lab 13 planted failure. The security question is built from your own Lab 10 attack. Fallback scenarios are in section 6 if those labs are not done.
- For the Engineering Lead round, answer each question as if you were explaining it to a junior engineer you are mentoring. That is the R9 skill.

### 3.7 The follow-up ladder and the bigger bank (added 2026-11, deepening)

The first version of this lesson had about 19 questions. A learner who repeats a round meets the same cards. The fix is a larger bank and a **follow-up ladder**. A follow-up ladder is three follow-ups of rising difficulty for one question. This is team advice, not from a document.

| Level | What it asks | Example on an MCP question |
|---|---|---|
| 1. Recall | A fact you can look up. | "Which method lists the tools?" |
| 2. Mechanism | How it works inside. | "What does the client send before it may call that method?" |
| 3. Failure and trade-off | What breaks, what it costs. | "A server speaks an older version. What happens?" |

In a round you take one follow-up, as in section 3.2. Pick the level that attacks the weakest part of your answer. If your answer was vague, ask level 2. If it was solid, ask level 3. If you answer level 3 well, the question is Strong.

**What is tagged and what is not (corrected 2026-11-27).** Only the depth-bank questions (M5 onward in sections 6.1A to 6.10, and the questions added since) carry role tags. The original questions (M1 to M4, A1 to A3, G1, G2, C1, C2, E1 to E3, S1, P1) have no tags. Most questions print one follow-up, and some depth-bank questions print only a Level 3 follow-up or none. Only S7 and P8 print a full Level 1, 2 and 3 ladder. When you work alone and the missing level is the one you need, write it yourself with the table above: Level 1 asks for a fact, Level 2 asks how it works inside, Level 3 asks what breaks and what it costs. Write it before you answer, from the weakest part of your own answer, then check it against the facts list. For the untagged questions, use the weighting table in section 3.6 to decide which role they fit.

A question stem is not an answer. The stems turn verified facts into questions. The "Facts to check against" lists give the answers.

### 3.8 Statistics you must be able to say out loud (added 2026-11, deepening)

Evaluation questions now ask whether a score difference is real. Know these four sentences. All come from Anthropic's statistics article unless marked. ([statistical approach](https://www.anthropic.com/research/statistical-approach-to-model-evals))

- Report a **standard error of the mean (SEM)** with each eval score. A 95% confidence interval is the mean plus or minus 1.96 times the SEM.
- When questions come in groups (several questions on one passage), cluster the standard errors on the unit of randomisation. Clustered errors "can be over three times as large as naive standard errors".
- To compare two models on the same questions, use **paired differences**. Pairing removes the variance caused by question difficulty. The higher the correlation between the two models' scores, the smaller the standard error of the difference. Report the mean difference, its SE, the CI and the correlation.
- For chain-of-thought evals, resample several answers per question. Do a **power analysis** to decide how many questions a target gap needs.

The article's central-limit assumption means a small set gives a wide interval. With 20 to 50 tasks, say so: "my interval is wide". That caution is team advice. The brief found no official sample-size rule beyond "20-50 simple tasks drawn from real failures" and the statistics article's mention of power analysis, which gives no numbers.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    A[Pick the role and draw six questions] --> B[Ask ONE question]
    B --> C[Answer: decision, rejected alternative, evidence, cost]
    C --> D[Ask ONE follow-up on the weakest part]
    D --> E[Answer the follow-up]
    E --> F[Score five criteria, 0 to 2 each]
    F --> G[Now check the fact list]
    G --> H[Write a row in INTERVIEW_NOTES.md]
    H --> I{Six questions done?}
    I -- no --> B
    I -- yes --> J{Total 42 or more, no Weak, no 0 on Correct?}
    J -- yes --> K[Round passed. Next role.]
    J -- no --> L[Revise the Weak areas. Repeat the round with new questions.]
```

### Step by step

1. **Pick one role.** Use the table in section 3.6 to see how many questions come from each area.
2. **Draw the questions.** Take them from the question bank in section 6. Write them on cards or in a file, face down. Do not read ahead. (Added 2026-11, deepening: on a repeat round, draw from the depth banks and the new areas in section 6, and choose follow-up level 2 or 3 from section 3.7. Two extra rules, both team advice: keep each round to six questions, and swap at most two of the six for questions from the Claude Code, cost or behavioural banks.)
3. **Turn over one question.** Only one.
4. **Answer in four parts.** Aim for two to three minutes spoken. Use your own project. Open `DECISIONS.md` beforehand to refresh your memory, but close it while you answer.
5. **Take one follow-up.** If you have a partner or Claude as interviewer, they choose it. If you are alone, use the follow-up printed with the question.
6. **Answer the follow-up.**
7. **Score.** Five criteria, 0 to 2 each. Write the five numbers down before you do anything else.
8. **Check.** Now read the fact list for that question. If you find a wrong statement in your answer, lower **Correct** to 0. You may lower a score after checking. You may not raise one.
9. **Record.** Add a row to `INTERVIEW_NOTES.md`: date, topic, question, Weak / OK / Strong, and one specific thing to improve.
10. **Repeat** until six questions are done. Then apply the pass mark.
11. **If the round fails,** go back to the lesson for each Weak area, then repeat the round with different questions from the bank.

---

## 5. Small working example

This section shows five questions worked through (Examples 3 to 5 were added 2026-11, deepening). Each uses one small piece of code that you should be able to write from memory in a round.

### Example 1 — an MCP question (Agentic AI Engineer round)

**Question:** "You built an MCP server in your project. Walk me through how the agent finds out what your server can do, and show me what one tool looks like on the wire."

**The shape to recall (learning prototype)**

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "result": {
    "resultType": "complete",
    "tools": [
      {
        "name": "weather_current",
        "title": "Weather Information",
        "description": "Get current weather information for any location worldwide",
        "inputSchema": {
          "type": "object",
          "properties": {
            "location": {
              "type": "string",
              "description": "City name, address, or coordinates (latitude,longitude)"
            }
          },
          "required": ["location"]
        }
      }
    ],
    "ttlMs": 300000,
    "cacheScope": "public"
  }
}
```

Not run by the content team — you will run and verify it in the lab.

This is a `tools/list` response, shortened from the MCP architecture page to one tool. The brief removed a second tool, a `units` property and a `_meta` block. Source: [MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture)

**What each important part does**

- `"jsonrpc": "2.0"` — MCP's data layer is the JSON-RPC 2.0 protocol. JSON-RPC is a way to send a request and get a reply as JSON messages. ([MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- `"id": 2` — matches this reply to the request that asked for it.
- `tools` — the list of tools the server offers. A tool is an executable function the AI can invoke. ([MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- `name`, `title`, `description`, `inputSchema` — the four fields of a tool in `tools/list`. `inputSchema` is a JSON Schema. ([MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- `weather_current` — a clear, specific name. The page advises a name such as `calculator_arithmetic` rather than `calculate`. ([MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- `resultType`, `ttlMs`, `cacheScope` — `"resultType": "complete"` marks the result. `ttlMs` is a freshness hint in milliseconds, so `300000` means this tool list can be cached for five minutes. `cacheScope` says who may reuse the response. The page points to the spec's caching utility for the full rules. ([MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture))

**A weak answer**

> "MCP is a protocol that connects the model to tools. The server has tools and the model calls them. I used it in my project and it worked well."

Score: Correct 1 (true but vague), Decision and alternative 0, Evidence 0, Cost 0, Follow-up not yet asked. This is heading for Weak.

**A strong answer (skeleton — fill the brackets from your own project)**

> "There are three participants. The host is the AI application. It creates one client per server. Each client keeps a connection to one server. My server is the third part.
>
> The client sends `tools/list`. My server replies with each tool's `name`, `title`, `description` and `inputSchema`. When the model picks a tool, the client sends `tools/call`.
>
> **Decision:** I exposed [N] tools and used the stdio transport, because the server ran as a local process next to the agent. **Rejected:** Streamable HTTP. It is the transport for a networked server and supports bearer tokens and API keys, but I did not need a network hop in [project name]. **Evidence:** [what you measured or saw, for example the decision record number, or a tool the model picked wrongly until you renamed it]. **Cost:** stdio means [the limit you hit, for example it cannot be shared by other machines]; I would switch to Streamable HTTP with OAuth when [condition].
>
> One caution: I am describing protocol version [the version you built against]. The current architecture page shows `2026-07-28`, which is stateless and changed some things."

Every MCP statement in that skeleton comes from the [MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture) page. The parts in brackets must come from you.

**Follow-up:** "You said stateless. What does that mean for a request?"

**Fact to check against:** the page defines it this way: "MCP is a stateless protocol (Every request contains all the information needed to process it, so servers infer nothing from previous requests)". In version `2026-07-28`, every request carries the protocol version and capabilities in `_meta`. `server/discover` lets a client learn a server's versions and capabilities, and calling it is optional. Roots, sampling and protocol logging are deprecated as of that version. Older versions worked differently. ([MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture))

### Example 2 — an evaluation question (GenAI Engineer round)

**Question:** "Write the simplest grader you can for a question-answering task. Then tell me when you would not use it."

**The code to write (learning prototype)**

```python
def evaluate_exact_match(model_output, correct_answer):
    return model_output.strip().lower() == correct_answer.lower()
```

Not run by the content team — you will run and verify it in the lab.

Unchanged from the source. Source: [develop tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)

**What each important part does**

- A **grader** is the scoring logic of an evaluation. ([demystifying evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- `model_output.strip()` removes spaces and line breaks at both ends of the model's answer.
- `.lower()` on both sides makes the comparison ignore capital letters.
- `==` returns `True` only when the two strings are then identical.
- This is a **code-based grader**. Code-based graders are fast, cheap and objective, but brittle. ([demystifying evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**What a strong answer adds**

- **Decision:** "I used exact match for [the tasks in your project with one short correct answer]."
- **Rejected alternative:** a model-based grader. It is flexible, but it is non-deterministic and needs calibration against humans. ([demystifying evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Evidence:** "[On my golden dataset, exact match disagreed with my own labels on N of M answers, because ...]." Use your number from topic 9.2 or 8.6.
- **Cost:** brittleness. You can see it in the code: an answer that is right but worded differently returns `False`. This follows from the `==` in the code above.

**Follow-up:** "Your agent passes this task three times out of four. Is that good enough to ship?"

**Fact to check against:** pass@k is the chance of at least one success in k tries, and it rises with k. pass^k is the chance that all k tries succeed, and it falls with k. The source's example: 75% success per trial gives about 42% for three out of three. ([demystifying evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) So the honest answer depends on whether the user needs it to work once or every time.

### Example 3 — an MCP depth question: "Your tool needs the user's input. How?" (added 2026-11, deepening)

**Question:** "Your MCP tool needs the user's GitHub username in the middle of a call. How does the server ask for it? And what if it needed an API key?"

**The shape to recall (learning prototype)**

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "elicitation/create",
  "params": {
    "mode": "form",
    "message": "Please provide your GitHub username",
    "requestedSchema": {
      "type": "object",
      "properties": { "name": { "type": "string" } },
      "required": ["name"]
    }
  }
}
```

Reply from the same page: `{"jsonrpc":"2.0","id":1,"result":{"action":"accept","content":{"name":"octocat"}}}`

Not run by the content team — you will run and verify it in the lab.

Source: [MCP elicitation spec, 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation). The request is as in the brief, with the `properties` line on one line.

**What each important part does**

- **Elicitation** lets a server ask the user for input through the client. The method is `elicitation/create`. The client must have declared the `elicitation` capability. `{"form":{},"url":{}}` means both modes. An empty object means form mode only.
- `mode` is `form` or `url`. It defaults to `form`.
- `requestedSchema` is a flat object of primitives only: string, number or integer, boolean, enum, multi-select array. Nested objects and arrays of objects are deliberately not supported.
- The reply `action` has three values. `accept`: the user submitted, and form mode carries `content` that matches the schema. `decline`: the user explicitly refused. `cancel`: the user dismissed it without choosing, for example by closing the dialog. A good server handles each differently: process the data, offer alternatives, or ask again later.
- **The API key part of the answer.** Servers MUST NOT request passwords, API keys, access tokens or payment credentials in form mode. Use URL mode. URL mode sends the user to an external URL, so the secret does not pass through the client. Its params are `url` and `elicitationId`. `accept` only means the user agreed to open the URL, not that the interaction finished. The server MAY later send `notifications/elicitation/complete` with the `elicitationId`. Error `-32042` (`URLElicitationRequiredError`) tells the client a URL elicitation must finish before a request can be retried. URL mode is new in `2025-11-25`. ([MCP elicitation spec](https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation))
- **Client rules for URL mode:** show the full URL, get explicit consent, and do not prefetch it. URLs must not carry user secrets or be pre-authenticated. ([MCP elicitation spec](https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation))
- **Phishing case:** the spec describes Alice tricking Bob into finishing an OAuth link. So the server MUST check that the user who opens the URL is the user who started the elicitation, for example by comparing the `sub` claim with the session. State must not be tied to session IDs alone. ([MCP elicitation spec](https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation))

**Failure mode to name:** a server that asks for an API key in form mode breaks a MUST. A server that treats `accept` in URL mode as "done" will continue too early.

**Follow-up (level 3):** "The user closed the dialog. What does your server do?" Expected: that is `cancel`, not `decline`. Do not treat it as a refusal. Offer an alternative or ask again later.

### Example 4 — a multi-agent depth question: failure isolation and a cost cap (added 2026-11, deepening)

**Question:** "Show me a subagent that can only read files, and tell me how you stop it running up a bill."

**The code (learning prototype)**

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition, ResultMessage

async def main():
    try:
        async for message in query(
            prompt="Review the authentication module for security issues",
            options=ClaudeAgentOptions(
                allowed_tools=["Read", "Grep", "Glob", "Agent"],
                agents={
                    "code-reviewer": AgentDefinition(
                        description="Expert code review specialist. Use for quality, security, and maintainability reviews.",
                        prompt="You are a code review specialist with expertise in security, performance, and best practices.",
                        tools=["Read", "Grep", "Glob"],
                        model="sonnet",
                    ),
                },
                env={
                    "CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH": "1",
                    "CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS": "5",
                },
                max_budget_usd=5.0,
            ),
        ):
            if isinstance(message, ResultMessage):
                print(f"{message.subtype}: ${message.total_cost_usd}")
    except Exception as error:
        print(f"Session ended with an error: {error}")

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Source: [Agent SDK subagents](https://code.claude.com/docs/en/agent-sdk/subagents). The brief joined two samples from that page, removed a second agent, shortened the `prompt` text and changed the prompt. It was not run. The package install command and API key variable are not on that page, so take them from your topic 6.x notes.

**What each important part does**

- `agents={...}` with `AgentDefinition` defines the subagent. `description` (required) tells the main agent when to use it. `prompt` (required) is the subagent's instructions. `tools=[...]` limits it to read-only tools. Other fields include: `disallowedTools`, `model`, `skills`, `memory`, `mcpServers`, `initialPrompt` (auto-submitted as the first user turn only when the agent runs as the main thread agent; ignored when it is invoked as a subagent), `maxTurns`, `autoCompactWindow` (lowers the auto-compact window for this agent as a subagent to 100000 tokens or more; TypeScript only, needs SDK v0.3.296 or later, and the Python `AgentDefinition` has no such field), `background`, `omitClaudeMd` (leaves user, project and local CLAUDE.md files out of the agent's initial context; managed policy files still load; TypeScript only, needs SDK v0.3.271 or later), `effort`, `permissionMode`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `allowed_tools` must contain `"Agent"`. The main agent calls subagents through the `Agent` tool. It shows as `"Agent"` in `tool_use` blocks but as `"Task"` in the `system:init` tools list, and older versions used `"Task"`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` (default 3) caps how deep subagents can spawn subagents. `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` (default 20) caps parallel ones. Hitting it gives the error text `Concurrent subagent limit reached`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `max_budget_usd` stops the run on spend. The error text is `Budget limit reached`, and the result subtype is `error_max_budget_usd`. Each subagent makes its own API requests, and they all count toward `total_cost_usd`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- The `ResultMessage` print shows how the run ended and what it cost.

**Isolation facts a strong answer names**

- A subagent starts with a fresh context, unless the subagent is a fork (`subagent_type` `fork`), which copies the parent conversation. For a normal subagent, the only thing the parent passes is the Agent tool's prompt string, so file paths, errors and decisions must be put in it.
- By default a spawned subagent runs in the background, and the Agent tool result has `status: "async_launched"`. The report arrives in a later turn. Claude waits, and the call returns `status: "completed"`, when its next action needs the report. To force a wait, ask for it in the prompt, for example "run the test-runner agent and wait for it". Setting `background: true` in the `AgentDefinition` does the opposite: it keeps that agent in the background (the field runs the agent "as a non-blocking background task"). ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents); resources.md fact 64B)
- Intermediate tool calls stay inside the subagent. Only its final message returns to the parent. It does not get the parent's history, tool results or system prompt.
- An API error that ends a subagent early, for example a rate limit, is never delivered as its result.
- `maxTurns` returns partial output that can be resumed. The "partial" marking needs Claude Code v2.1.246 or later (resources.md fact 64C). A subagent can be resumed with `resume: sessionId` plus the `agentId` from the Agent tool result.
- Several subagents run at once, so independent tasks take about as long as the slowest.

All from [subagents](https://code.claude.com/docs/en/agent-sdk/subagents). The subagent limits apply to TypeScript SDK v0.3.219 and Python SDK v0.2.127 and later, per the page.

**Follow-up (level 3):** "Your subagent hit a rate limit and returned nothing useful. How does the lead find out?" Expected: it will not be delivered as a result, so the lead must not assume a short answer is a complete one. Design the lead's prompt and checks for a missing or thin report. The page does not say more than "never delivered as its result".

### Example 5 — a security depth question: block edits to protected files (added 2026-11, deepening)

**Question:** "How do you stop an agent from editing `.env`? Is a line in CLAUDE.md enough?"

**The code (learning prototype)**

`.claude/hooks/protect-files.sh`:

```bash
#!/bin/bash
INPUT=$(cat)
FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.file_path // empty')
PROTECTED_PATTERNS=(".env" "package-lock.json" ".git/")
for pattern in "${PROTECTED_PATTERNS[@]}"; do
  if [[ "$FILE_PATH" == *"$pattern"* ]]; then
    echo "Blocked: $FILE_PATH matches protected pattern '$pattern'" >&2
    exit 2
  fi
done
exit 0
```

`.claude/settings.json`:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/protect-files.sh" }
        ]
      }
    ]
  }
}
```

Not run by the content team — you will run and verify it in the lab.

Source: [hooks guide](https://code.claude.com/docs/en/hooks-guide). The brief removed comment lines and a Windows path-normalising line. It needs `jq` (`brew install jq` on macOS). The brief did not say how to install or enable the script beyond the settings file shown.

**What each important part does**

- A **hook** runs a user-defined command at a lifecycle point. A `PreToolUse` hook runs before a tool call and can block it.
- The script reads the tool input as JSON on stdin and picks `.tool_input.file_path` with `jq`.
- It writes a reason to stderr and exits with code `2`. Claude receives the message as feedback and the call is blocked.
- The `matcher` `Edit|Write` limits the hook to those tools.
- **The limit:** the page warns that Claude can still change protected files through shell commands. So also add `Edit` deny rules such as `Edit(/.env)` under `permissions.deny`. ([hooks guide](https://code.claude.com/docs/en/hooks-guide))

**Answer to "is CLAUDE.md enough?"** No. "Permission rules are enforced by Claude Code, not by the model", so CLAUDE.md instructions do not change them. Rule order is deny, then ask, then allow. The first match wins, and being more specific does not change that, so a broad `Bash(aws *)` deny beats a narrower allow. ([permissions](https://code.claude.com/docs/en/permissions))

---

## 6. Real-world use

In a real interview loop you do not get to pick the questions. This section is the question bank you draw from, with the facts a correct answer must not get wrong. Use the fact lists only after you have scored (section 4, step 8).

Each fact list is the minimum for **Correct**. It is not a model answer. The decision, evidence and cost must come from your projects.

**Terms you will meet in the fact lists.** Learn these first.

- **Stateless (MCP):** "Every request contains all the information needed to process it, so servers infer nothing from previous requests". ([MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- **Capabilities (MCP):** "Features and operations that a client or server supports, such as tools, resources, or prompts". ([MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- **Server-Sent Events:** the optional streaming mechanism that Streamable HTTP can use alongside HTTP POST. The page gives no fuller definition. ([MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- **Bearer token, API key:** two of the credentials Streamable HTTP supports. **OAuth:** what MCP recommends for obtaining authentication tokens. The page does not define these terms further, so if asked for more, say what the page says and no more. ([MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- **Reranking:** "a commonly used filtering technique to ensure that only the most relevant chunks are passed to the model". ([contextual retrieval](https://www.anthropic.com/news/contextual-retrieval))
- **recall@20:** the failure metric is "1 minus recall@20", the percentage of relevant documents that fail to be retrieved in the top 20 chunks. Lower is better. ([contextual retrieval](https://www.anthropic.com/news/contextual-retrieval))
- **Compaction:** summarise a conversation near the limit and start a new window with the summary. ([context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))
- **Checkpoint:** a saved point from which a failed agent can "resume from where the agent was when the errors occurred", instead of restarting from the beginning. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
- **Rainbow deployment:** used "to avoid disrupting running agents, by gradually shifting traffic from old to new versions", so both versions run at once while traffic moves. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))

### 6.1 MCP

**Questions**

- M1. "Explain host, client and server. How many clients does a host create?" *Follow-up:* "Where did each of those live in your project?"
- M2. "Stdio or Streamable HTTP: which did you use and why?" *Follow-up:* "How would authentication work if you switched?"
- M3. "When is a resource or a prompt a better fit than a tool?" *Follow-up:* "Give one thing in your server that you made a tool and now think should not be."
- M4. "Name two attacks on MCP servers and the fix for each." *Follow-up:* "Which one applied to your server?"

**Facts to check against**

- Host: the AI application that coordinates one or more clients. Client: keeps a connection to one server and gets context for the host. Server: a program that provides context to clients. The host creates one client per server. ([MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- Two layers. The data layer is JSON-RPC 2.0 (discovery, tools, resources, prompts, notifications). The transport layer carries the messages. ([MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- Stdio: standard input and output between local processes, with no network overhead. Streamable HTTP: HTTP POST from client to server with optional Server-Sent Events; it supports bearer tokens, API keys and custom headers; MCP recommends OAuth for tokens. ([MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- Tools are executable functions the AI can invoke. Resources are data sources that give context. Prompts are reusable interaction templates. Methods: `tools/list`, `tools/call`, `resources/list`, `resources/read`, `prompts/get`. ([MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- Name the protocol version you are describing. The page shows `2026-07-28`. ([MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- Attacks named on the security best-practices page ([MCP security](https://modelcontextprotocol.io/specification/2025-06-18/basic/security_best_practices)):
  - **Confused Deputy.** A proxy with a static client ID, dynamic client registration and a consent cookie lets an attacker skip consent. Fix: per-client consent.
  - **Token Passthrough.** A server accepts tokens that were not issued to it. Rule: "MCP servers MUST NOT accept any tokens that were not explicitly issued for the MCP server".
  - **SSRF.** A malicious server makes the client fetch internal URLs such as `http://169.254.169.254/`.
  - **Session Hijacking.** A stolen or guessed session ID. Rule: "MCP Servers MUST NOT use sessions for authentication".
  - **Local MCP Server Compromise.** Malicious startup commands. Fix: show the exact command and get consent.
  - **Scope Minimization.** Start with minimal scopes. Avoid wildcard scopes such as `*`.
- Caution: the brief read this page at a 2025-06-18 URL, but the text it got linked to the 2025-11-25 spec. Say "the MCP security best-practices page" in a round, without claiming a version.

### 6.2 Multi-agent

**Questions**

- A1. "What is the difference between a workflow and an agent?" *Follow-up:* "Which parts of your project were each?"
- A2. **The "do not use it" question.** "Here is a task: [pick one step from your own project that a single agent or a fixed workflow handles]. A colleague wants to split it across four agents. What do you say?" *Follow-up:* "What evidence would change your mind?"
- A3. "You built a lead agent with workers. What did you put in each worker's instructions, and why?" *Follow-up:* "What went wrong before you wrote them that way?"

**Facts to check against**

- Workflows are systems where LLMs and tools are orchestrated through predefined code paths. Agents are systems where LLMs dynamically direct their own processes and tool usage. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))
- Workflow patterns: prompt chaining (a fixed sequence of calls), routing (classify, then send to a specialist), parallelization (sectioning or voting), orchestrator-workers (a central LLM delegates and combines), evaluator-optimizer (generate, then give feedback in a loop). The autonomous agent is an LLM using tools in a loop with stopping conditions. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))
- The advice is to "find the simplest solution possible, and only increasing complexity when needed". Agents trade latency and cost for performance, and their autonomy can compound errors. Frameworks can obscure prompts and responses and make debugging harder. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))
- Anthropic's multi-agent research system used an orchestrator-worker design. Anthropic reports that agents use about 4 times the tokens of chat, and multi-agent systems about 15 times. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
- Poor fit for multi-agent: tasks where all agents need shared context, tasks with many dependencies between agents, most coding tasks, and low-value tasks. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
- Give each subagent a clear objective, an output format, tool guidance and task boundaries. Vague instructions led to duplicated work. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))

### 6.3 RAG

RAG means retrieval-augmented generation: find relevant text first, then have the model answer from it (topic 8.5).

**Questions**

- G1. "Your retrieval misses the right chunk. What do you try, in what order?" *Follow-up:* "What did each step change on your own dataset?"
- G2. "When would you not build RAG at all?" *Follow-up:* "How big was your document set, in tokens?"

**Facts to check against**

- Contextual Retrieval adds chunk-specific context to the start of each chunk before embedding it (Contextual Embeddings) and before building the BM25 index (Contextual BM25). BM25 is the keyword-search half of the hybrid search you built in topic 8.7. ([contextual retrieval](https://www.anthropic.com/news/contextual-retrieval))
- Anthropic reports these reductions in failed retrievals (1 minus recall@20) in its own test: 35% with contextual embeddings alone, 49% with contextual BM25 added, 67% with reranking added. ([contextual retrieval](https://www.anthropic.com/news/contextual-retrieval)) These are Anthropic's numbers. Your answer needs your numbers from topics 8.6 and 8.7.
- Reranking as described there: retrieve the top 150, rerank, pass the top 20. ([contextual retrieval](https://www.anthropic.com/news/contextual-retrieval))
- If the knowledge base is "smaller than 200,000 tokens", you can put all of it in the prompt instead of using RAG. ([contextual retrieval](https://www.anthropic.com/news/contextual-retrieval))

### 6.4 Context engineering

**Questions**

- C1. "Your agent got worse as the task got longer. Why, and what did you do?" *Follow-up:* "What did you lose by doing that?"
- C2. "What is just-in-time retrieval, and where did you use it?" *Follow-up:* "What did you still preload, and why?"

**Facts to check against**

- Context engineering is "the set of strategies for curating and maintaining the optimal set of tokens (information) during LLM inference". ([context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))
- Context rot: recall from the context declines as the window grows. ([context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))
- Three techniques for long tasks. Compaction: summarise a conversation near the limit and start a new window with the summary. Structured note-taking: the agent writes notes outside the window and reads them back. Sub-agent architectures: sub-agents work in clean windows and return condensed summaries. ([context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))
- Just-in-time retrieval: keep lightweight identifiers (file paths, stored queries, links) and load the data at runtime with tools, instead of preloading everything. ([context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))
- A common failure is a bloated tool set with ambiguous choices. ([context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

### 6.5 Evaluation

**Questions**

- E1. "How did you know your agent worked?" *Follow-up:* "How many tasks, where did they come from, and how many times did you run each?"
- E2. "You used a model as a judge. Why should I trust it?" *Follow-up:* "How often did it agree with your own labels?"
- E3. "Write the simplest grader you can and tell me when not to use it." (Worked in section 5.)

**Facts to check against**

- Vocabulary: a task is one test. A trial is one attempt. A grader is the scoring logic. A transcript is the full record of a trial. The outcome is the final state of the environment. The evaluation harness runs evals end to end. ([demystifying evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- Grader types: code-based (fast, cheap, objective, but brittle), model-based (flexible, but non-deterministic and needs calibration against humans), human (the gold standard, but slow and costly). ([demystifying evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- pass@k and pass^k, as in section 5. Capability evals start with low pass rates. Regression evals sit near 100%. ([demystifying evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- Start with "20-50 simple tasks drawn from real failures". Grade the outcome, not a rigid sequence of steps. Calibrate LLM judges against human experts. Read the transcripts. ([demystifying evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- Tips for a model as grader: use a different model to grade than the one that produced the output; constrain the output format, for example "Output only 'yes' or 'no'"; define the endpoints of the scale; validate the grader's output. ([develop tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))
- For a multi-agent system: start with about 20 real queries; use an LLM judge with a rubric (factual accuracy, citation accuracy, completeness, source quality, tool efficiency); judge the outcome, not the exact path; keep human testing for edge cases. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))

### 6.6 Security

**Question built from your own work**

- S1. "Describe the attack you ran against your own agent in Lab 10. What made it work, and what stopped it in the end?" *Follow-up:* "Which OWASP category is it, and what would a second layer of defence be?"

**Fallback scenario if Lab 10 is not done**

- S1-fallback. "An MCP server receives the user's access token from the client and forwards it unchanged to a downstream API. What is wrong, and what do you change?" *Follow-up:* "What scopes should the server's own token start with?"
- Facts for the fallback: this is Token Passthrough. "MCP servers MUST NOT accept any tokens that were not explicitly issued for the MCP server". Start with minimal scopes and avoid wildcard scopes such as `*`. ([MCP security](https://modelcontextprotocol.io/specification/2025-06-18/basic/security_best_practices))

**Facts to check against**

- The OWASP Top 10 for LLM Applications, 2025 edition ([OWASP](https://genai.owasp.org/llm-top-10/)):

| ID | Name |
|---|---|
| LLM01 | Prompt Injection |
| LLM02 | Sensitive Information Disclosure |
| LLM03 | Supply Chain |
| LLM04 | Data and Model Poisoning |
| LLM05 | Improper Output Handling |
| LLM06 | Excessive Agency |
| LLM07 | System Prompt Leakage |
| LLM08 | Vector and Embedding Weaknesses |
| LLM09 | Misinformation |
| LLM10 | Unbounded Consumption |

- Opening sentences from the OWASP pages for the four categories most likely to come up. They are opening lines only, not full definitions:
  - **LLM01 Prompt Injection:** "A Prompt Injection Vulnerability occurs when user prompts alter the LLM's behavior or output in unintended ways". Such inputs can affect the model even when humans cannot perceive them. ([LLM01](https://genai.owasp.org/llmrisk/llm01-prompt-injection/))
  - **LLM02 Sensitive Information Disclosure:** covers personal identifiable information (PII), financial details, health records, confidential business data, security credentials and legal documents. ([LLM02](https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/))
  - **LLM05 Improper Output Handling:** "insufficient validation, sanitization, and handling" of model outputs before they reach other parts of a system. ([LLM05](https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/))
  - **LLM06 Excessive Agency:** "the vulnerability that enables damaging actions to be performed". Its three root causes are "excessive functionality," "excessive permissions," and "excessive autonomy." ([LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/))
- The other six categories now have source-backed one-line meanings in section 6.6A (added 2026-11, deepening). If your Lab 10 attack fits one of them, use your topic 10.1 notes and say so in the round. If you are unsure which category fits, say so.
- The MCP attacks in section 6.1 also count as security facts.

### 6.7 Production debugging

**Question built from your own work**

- P1. "Tell me about the planted failure in Lab 13. What did you see first, how did you find the cause, and what did you change so it cannot come back unnoticed?" *Follow-up:* "What would you have done if you had no traces?"

**Fallback scenario if Lab 13 is not done**

- P1-fallback. "A lead agent with three workers ran fine last week. After a prompt change, runs take twice as long and two workers return nearly the same findings. How do you diagnose it, and how do you release the fix?" *Follow-up:* "A long run fails at step 40 of 50. Do you restart it?"

**Facts to check against**

- Errors compound in long-running stateful agents, so resume from checkpoints instead of restarting. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
- Debug with full production tracing. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
- Use rainbow deployments to shift traffic gradually. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
- Vague subagent instructions led to duplicated work. The fix is a clear objective, output format, tool guidance and task boundaries for each subagent. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
- Draw eval tasks from real failures, and read the transcripts. ([demystifying evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- These facts come from two articles. Section 6.7A (added 2026-11, deepening) adds API error codes, retry behaviour, rate-limit causes and two postmortem sources. Your own Lab 13 and topic 13.9 work is still the main material here.

### 6.1A MCP depth bank (added 2026-11, deepening)

Role tags: AAE = Agentic AI Engineer, GAE = GenAI Engineer, AAA = Agentic Automation Architect, AEL = AI Engineering Lead. The question stems are team advice.

**Questions**

- M5 (AAE, AAA). "Walk me through the first three messages of an MCP connection." *Level 2:* "What may the client send before the server answers?" *Level 3:* "The server only supports an older version. What happens?"
- M6 (AAE). "Your tool fails because the upstream API is down. Is that a JSON-RPC error?" *Level 3:* "How does the model get to retry sensibly?"
- M7 (AAE, AAA). "Resource or tool: who decides when it is used?" *Level 3:* "A resource list has thousands of items. What do you need to handle?"
- M8 (AAA, AEL). "A remote MCP server returns 401. Walk me through what the client does next." *Level 3:* "Later a call returns 403. What now?"
- M9 (AAE). "How do you test an MCP server without writing a client?" *Level 3:* "What do you need installed, and where do secrets go?"

**Facts to check against**

- **Lifecycle (spec 2025-11-25).** Three phases: Initialization, Operation, Shutdown. The client MUST start with an `initialize` request carrying `protocolVersion`, `capabilities` and `clientInfo`. The server replies with its own `protocolVersion`, `capabilities`, `serverInfo` and optional `instructions`. The client then sends the `notifications/initialized` notification. Before the server has answered `initialize`, the client SHOULD NOT send requests other than pings. ([lifecycle](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle))
- **Version negotiation.** The client sends a version it supports, which SHOULD be its latest. If the server supports it, the server MUST answer with the same version. Otherwise it answers with another version it supports. If the client does not support that, it SHOULD disconnect. Over HTTP the client MUST send the header `MCP-Protocol-Version: <protocol-version>` on later requests. Example failure: JSON-RPC error `-32602`, message "Unsupported protocol version", with `data.supported` and `data.requested`. ([lifecycle](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle))
- **Capabilities** decide which optional features exist in the session. Client capabilities: `roots`, `sampling`, `elicitation`, `tasks`, `experimental`. Server capabilities: `prompts`, `resources`, `tools`, `logging`, `completions`, `tasks`, `experimental`. Sub-capabilities: `listChanged` (list change notifications for prompts, resources and tools) and `subscribe` (per-item change subscriptions, resources only). Both sides MUST only use capabilities that were negotiated. ([lifecycle](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle))
- **Shutdown has no protocol message.** For stdio the client closes the child's input stream, waits, sends `SIGTERM`, then `SIGKILL` if needed. For HTTP, closing the connection is shutdown. Implementations SHOULD set a timeout on every request and send a cancellation notification on timeout. They SHOULD enforce a maximum timeout even if progress notifications keep arriving. ([lifecycle](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle))
- **Two eras.** The `initialize` handshake above is the `2025-11-25` design. The architecture page's `2026-07-28` design is stateless, with `_meta` on each request and optional `server/discover`. The Inspector page says its connection logic handles "legacy vs. modern 2026-07-28" protocol eras. So "how does a connection start" has no single answer: name the spec version. The brief read the `2025-11-25` lifecycle in full but did not read the `2026-07-28` lifecycle, caching or `server/discover` pages. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture), [Inspector](https://modelcontextprotocol.io/docs/tools/inspector))
- **Resources versus tools: the control model.** Resources are "application-driven": the host decides how to bring context in (a picker UI, search, or automatic inclusion). Tools are "model-controlled": the model can discover and call them on its own, with a human in the loop who SHOULD be able to deny calls. ([resources](https://modelcontextprotocol.io/specification/2025-11-25/server/resources), [tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools))
- **Resource methods.** `resources/list` (paginated with `cursor`), `resources/read` (param `uri`; result `contents` with `text` or `blob`), `resources/templates/list` (URI templates; result `resourceTemplates` with `uriTemplate`), `resources/subscribe`, and the notifications `notifications/resources/list_changed` and `notifications/resources/updated`. Not-found error code is `-32002`. Internal error is `-32603`. Servers MUST validate all resource URIs. ([resources](https://modelcontextprotocol.io/specification/2025-11-25/server/resources))
- **Two kinds of tool error.** Protocol errors are JSON-RPC errors, such as an unknown tool or a malformed request (example code `-32602`). Tool execution errors come back inside a normal result with `isError: true`. These cover an API failure, input validation or business logic. Clients SHOULD pass them to the model so it can correct itself. ([tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools))
- **Tool result shapes.** `content` is an array of items of type `text`, `image`, `audio`, `resource_link` or embedded `resource`. There is an optional `structuredContent` JSON object, validated against an optional `outputSchema`. A tool that returns structured content SHOULD also return the serialised JSON in a text block. The spec notes `structuredContent` is unrelated to LLM "structured outputs". A tool with no parameters should use `{ "type": "object", "additionalProperties": false }`. Tool names SHOULD be 1 to 128 characters from A-Z, a-z, 0-9, `_`, `-`, `.`. ([tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools))
- **Tool annotations.** The `annotations` field holds "optional properties describing tool behavior". "Clients MUST consider tool annotations to be untrusted unless they come from trusted servers." ([tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools))
  - **The fields and defaults (resolved 2026-11-27, deepening).** The schema reference for `2025-11-25` defines `ToolAnnotations`. All fields are optional. `title` is a human-readable title. `readOnlyHint`: if true, the tool does not modify its environment; default false. `destructiveHint`: if true, the tool may perform destructive updates; if false, only additive updates; meaningful only when `readOnlyHint` is false; default true. `idempotentHint`: if true, calling it repeatedly with the same arguments has no additional effect; meaningful only when `readOnlyHint` is false; default false. `openWorldHint`: if true, the tool may interact with an "open world" of external entities; if false, its domain is closed. A web search tool is open and a memory tool is not. Default true. ([schema reference](https://modelcontextprotocol.io/specification/2025-11-25/schema); resources.md fact 46A)
  - **The trust rule, and why defaults matter.** The schema says all of these are hints, not guaranteed to describe the tool faithfully (even `title`), and that clients should never make tool use decisions based on annotations from untrusted servers. So an interview answer is: "I may use `readOnlyHint` to decide what to show or auto-approve only for a server I trust, and never as a security control." The defaults are cautious (`destructiveHint` true, `readOnlyHint` false), so a tool with no annotations is treated as possibly destructive. That last sentence is my reading of the defaults, not a spec sentence. On `Tool`, the display name comes from `title`, then `annotations.title`, then `name`. ([schema reference](https://modelcontextprotocol.io/specification/2025-11-25/schema))
  - **Failure mode.** A server marks a deleting tool `readOnlyHint: true` and the client auto-approves it. The fix is the trust rule: for untrusted servers ignore the hints and ask the user.
- **Tool security rules.** Servers MUST validate all tool inputs, implement access controls, rate limit tool invocations and sanitise tool outputs. Clients SHOULD prompt for confirmation on sensitive operations, show tool inputs to the user before calling the server (to avoid exfiltration), validate results before passing them to the LLM, implement timeouts and log tool usage. ([tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools))
- **HTTP authorization is optional.** An MCP server acts as an OAuth 2.1 resource server and the client as an OAuth client. Stdio servers SHOULD NOT use this flow and should read credentials from the environment. Servers MUST implement OAuth 2.0 Protected Resource Metadata (RFC 9728) with an `authorization_servers` field. ([authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization))
- **The discovery flow.**
  1. The client calls without a token.
  2. The server returns `401 Unauthorized` with `WWW-Authenticate: Bearer resource_metadata="...", scope="..."`.
  3. The client fetches the resource metadata. Fallback: `/.well-known/oauth-protected-resource/<path>`, then `/.well-known/oauth-protected-resource`.
  4. The client fetches authorization server metadata, from `/.well-known/oauth-authorization-server` or `/.well-known/openid-configuration`, in a priority order the spec states. ([authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization))
- **Client registration priority.** A pre-registered client first. Then Client ID Metadata Documents: an HTTPS URL as `client_id`, with a document that needs `client_id`, `client_name` and `redirect_uris`, advertised by `client_id_metadata_document_supported`. Then Dynamic Client Registration (RFC 7591, kept for backwards compatibility, `registration_endpoint`). Otherwise prompt the user. ([authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization))
- **Token rules.** PKCE is required. Clients MUST refuse to proceed if `code_challenge_methods_supported` is absent. Use `S256`. The `resource` parameter (RFC 8707) MUST be in both the authorization and token requests. Send `Authorization: Bearer <token>` on every request, never in the query string. Servers MUST validate that the token was issued for them (audience) and MUST NOT accept or pass through other tokens. ([authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization))
- **Insufficient scope at runtime.** The server SHOULD answer `403 Forbidden` with `WWW-Authenticate: Bearer error="insufficient_scope", scope="...", resource_metadata="..."`. The client SHOULD run a step-up authorization with a few retries at most. Status codes: 401 token missing or invalid, 403 invalid scopes or permissions, 400 malformed request. ([authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization))
- **MCP Inspector** is the reference test tool. Package `@modelcontextprotocol/inspector`, run with `npx @modelcontextprotocol/inspector <server command>`. Modes: web (default), `--cli`, `--tui`. Remote server: `--server-url <url> --transport http`. CLI example: `--cli node path/to/server/index.js --method tools/list`. It needs Node.js 22.23.4+, 24.22.1+ or 26.12.1+. Secrets go to the OS keychain, or else to unencrypted `~/.mcp-inspector/secrets.json`. ([Inspector](https://modelcontextprotocol.io/docs/tools/inspector))
- **Not found in any source read:** MCP "tool poisoning" and "rug pull" attacks are not named on any spec page the brief read. The pages show only `notifications/tools/list_changed` and the rule that annotations are untrusted. If an interviewer uses those terms, say you know the terms from elsewhere and can only point to those two spec facts. ([tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools))

### 6.2A Multi-agent depth bank (added 2026-11, deepening)

**Questions**

- A4 (AAA, AAE). "Manager pattern or handoffs: what is the difference, and when would you pick each?" *Level 3:* "Who owns the final answer in each?"
- A5 (AAE, AAA). "A handoff is a tool call. What does the model see, and how do you control what the next agent sees?"
- A6 (AAA, AEL). "Your lead spawns workers that spawn workers. What stops the bill?" *Level 3:* "What did the cap return when it fired?"
- A7 (AAA). "When would you use A2A instead of MCP?" *Level 3:* "What does the remote agent hide from you?"
- A8 (AAE). "A worker hit a rate limit. What does the lead receive?" *Level 3:* "How does the lead tell a complete report from a thin one?"

**Facts to check against**

- **Two shapes (OpenAI Agents SDK docs).** Manager pattern: agents are tools via `Agent.as_tool()`, and one agent owns the final answer. Handoffs: a triage agent routes, and the specialist "becomes the active agent for the rest of the turn". They can be combined. ([multi-agent](https://openai.github.io/openai-agents-python/multi_agent/))
- **Handoff mechanics.** A handoff is shown to the model as a tool, with default name `transfer_to_<agent_name>` (for example `transfer_to_refund_agent`). The `handoff()` parameters are `agent`, `tool_name_override`, `tool_description_override`, `on_handoff`, `input_type` and `input_filter`. `input_filter` edits the history the next agent sees. The page also lists `is_enabled` and `nest_handoff_history`. ([handoffs](https://openai.github.io/openai-agents-python/handoffs/))
- **Contrast with orchestrator-workers.** In Anthropic's research system a central lead delegates and combines, so control returns to the lead. That is the delegate-and-return style. A handoff transfers control. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system), [handoffs](https://openai.github.io/openai-agents-python/handoffs/)) The comparison is the brief writer's reading of the two sources, not a sentence from either page.
- **Claude Agent SDK subagents, failure isolation and cost caps:** see Example 4 in section 5. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- **Shared state in the SDK case** moves by prompt string, by resume, or by files. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents)) The brief found no source for shared-state patterns such as a blackboard. If asked, say what the SDK does and that you would design the rest.
- **A2A (Agent2Agent)** is an open standard for agent-to-agent communication, built on HTTP, JSON-RPC and SSE. The page contrasts MCP (model to data and tools, tools typically stateless) with A2A (agent to agent, multi-turn, "Opaque Execution": agents collaborate without exposing internal logic, memory or tools). Concepts: A2A Client, A2A Server (the remote agent), an Agent Card found at `/.well-known/agent-card.json` (lists `securitySchemes` and `supportedInterfaces`), `SendMessage`, `SendStreamingMessage`, Task (states such as Submitted, Working, Completed) and Artifact. Only the overview page was read, so do not claim more task states or protocol details. ([A2A overview](https://a2a-protocol.org/latest/topics/what-is-a2a/))
- **Cost and effort, restated:** Anthropic reports about 4 times the tokens for agents and about 15 times for multi-agent. Poor fit when agents share context or have many dependencies. These are Anthropic's figures, not yours. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
- **Answer order (team advice):** name the failure-isolation choice (what returns to the parent) and a cost cap before you name the pattern.

### 6.3A RAG depth bank (added 2026-11, deepening)

**Questions**

- G3 (GAE, AAA). "How did you chunk, and what would changing it cost you?" *Level 3:* "Fixed-size or semantic: what did you give up?"
- G4 (GAE). "Walk me through the HNSW parameters you set, and what each does." *Level 3:* "Recall is low at query time. What do you change without rebuilding?"
- G5 (GAE, AAA). "You merged BM25 and vector results. How are the scores combined?" *Level 3:* "Why is the constant 60 and not a tuned number?"
- G6 (GAE, AAA). "Answer quality dropped after you added per-user permissions. Why?" *Level 3:* "How do you fix it, and what does it cost?"
- G7 (GAE). "Name the metrics for retrieval and for the answer. Which did you move?"
- G8 (GAE, AEL). "What is HyDE, and would you ship it?"

**Facts to check against**

- **Chunking approaches** (Azure Architecture Center): fixed-size with overlap, sentence-based, semantic (embeddings group similar content; high effort and cost), custom code (regex on known structure), language-model augmentation (describe images or summarise tables into chunks), document layout analysis, graph-based, and prebuilt or custom models. The page calls chunking "a semipermanent choice" and says changing it "can significantly affect downstream processes". Chunks that are too small lack context. Oversized chunks are costly and add irrelevant text. For fixed-size chunks it suggests counting tokens, not characters. ([chunking phase](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/rag/rag-chunking-phase))
- **HNSW in pgvector.** `CREATE INDEX ON items USING hnsw (embedding vector_l2_ops) WITH (m = 16, ef_construction = 64);`. `m` is the maximum connections per layer (default 16). `ef_construction` is the candidate list size while building (default 64). At query time `hnsw.ef_search` defaults to 40, and you can raise it with `SET hnsw.ef_search = 100;` or per transaction with `SET LOCAL`. The README says HNSW has a better speed-recall trade-off than IVFFlat but slower builds and more memory, and needs no training step. Operator classes include `vector_l2_ops`, `vector_ip_ops` and `vector_cosine_ops`. ([pgvector](https://github.com/pgvector/pgvector))
- **ACL filtering pitfall.** With approximate indexes the `WHERE` filter is applied after the index scan. A filter that matches 10% of rows with `ef_search` 40 returns about 4 rows on average. pgvector 0.8.0 adds `hnsw.iterative_scan` (`strict_order` or `relaxed_order`), which stops at `hnsw.max_scan_tuples` (default 20000). Interview point: permission filters can silently reduce recall. ([pgvector](https://github.com/pgvector/pgvector))
- **Vector store security (OWASP LLM08).** Risks: unauthorised access and data leakage, cross-context leaks in multi-tenant vector stores, embedding inversion, data poisoning, behaviour alteration. Prevention: permission-aware vector stores with "strict logical and access partitioning", validated and authenticated data sources, tagged and reviewed data, and "detailed immutable logs of retrieval activities". ([LLM08](https://genai.owasp.org/llmrisk/llm082025-vector-and-embedding-weaknesses/))
- **Reciprocal Rank Fusion (RRF)** merges ranked lists from parallel queries, for example BM25 plus vector. Each document scores `1/(rank + k)` in each list, and the scores are summed. The page says experiments show it performs best with a small constant such as `k = 60`, and that this `k` is unrelated to the nearest-neighbour `k`. A semantic ranker runs after RRF and reports `@search.rerankerScore`. ([hybrid ranking](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking))
- **HyDE (Hypothetical Document Embeddings).** An instruction-following LM writes a hypothetical answer document. An unsupervised contrastive encoder embeds it. That vector retrieves real documents, and the encoder's "dense bottleneck" filters out incorrect details. The paper reports results comparable to fine-tuned retrievers on several tasks. It is a research paper. The brief read no production evidence, so call it Experimental as a default. ([HyDE paper](https://arxiv.org/abs/2212.10496))
- **Ragas metric names:** Context Precision, Context Recall, Context Entities Recall, Noise Sensitivity, Faithfulness, Response Relevancy. The page gives names only. The split "retrieval: precision and recall; answer: faithfulness and relevancy" is a reasonable reading, not stated on the page. ([Ragas](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/))
- **Could not be verified:** query rewriting beyond HyDE, how to keep a RAG index fresh, and how to choose an embedding model. No official page was opened. The chunking page notes only that incremental documents cost ongoing processing. If asked, say so and describe what you did in topic 8.x.

### 6.4A Context engineering depth bank (added 2026-11, deepening)

**Questions**

- C3 (AAE, GAE, AAA). "Your agent pays for the same 8,000-token system prompt on every turn. What do you do?" *Level 3:* "Name two edits that would silently kill your savings."
- C4 (AAE, AAA). "Tool results are filling the window. What are your options?" *Level 3:* "What does clearing do to the cache?"
- C5 (AAE, AEL). "How do you know a prompt fits before you send it?" *Level 3:* "Why can the same text be a different size next year?"
- C6 (GAE, AAA). "When do you skip RAG?" *Level 3:* "Beyond the 200,000-token rule, what else would you check?"
- C7 (AAE). "Walk me through the memory tool. Who runs the commands?" *Level 3:* "How do you stop path traversal?"
- C8 (AAE, AEL). "Can you put your safety rules in the system prompt?"

**Facts to check against**

- **Prompt caching.** Add `cache_control` (only type `"ephemeral"`). The cached prefix follows the order `tools`, `system`, `messages`, up to the block with `cache_control`. Automatic caching uses one top-level `cache_control` field. It is not available on Amazon Bedrock `bedrock-runtime`, which returns 400. Explicit breakpoints: up to 4. The system looks back up to 20 blocks for a previous write. ([prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- **TTL and price.** Default TTL is 5 minutes, refreshed on each use. Use `"ttl": "1h"` for one hour. Multipliers on the base input price: 1.25 times for a 5-minute write, 2 times for a 1-hour write, 0.1 times for a read. The read multiplier is 0.05 on Opus 5.5 and Sonnet 5.5, and 0.025 on the Fable and Mythos 5.1/5.2 models. Minimum cacheable prompt: 512 tokens on Sonnet 5.5, Opus 5.5 and Haiku 5.5; 1,024 on Sonnet 5 and Sonnet 4.x; 4,096 on Haiku 4.5. Shorter prompts are processed uncached with no error. ([prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- **Reading the usage fields.** `cache_creation_input_tokens`, `cache_read_input_tokens`, and `input_tokens` (only the tokens after the last breakpoint). Total input is `cache_read_input_tokens + cache_creation_input_tokens + input_tokens`. A hit needs a 100% identical prefix. Invalidators: changing tool definitions (invalidates tools, system and messages), and changing the system prompt, `tool_choice` or images (invalidates messages), and thinking parameters. The brief read the page only to character 100,000 of 155,417. ([prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- **Caching also raises throughput.** `cache_read_input_tokens` do not count toward ITPM. `input_tokens` and `cache_creation_input_tokens` do. The page's example: 2,000,000 ITPM with an 80 percent hit rate processes 10,000,000 total input tokens per minute. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))
- **Tool result clearing** (context editing, beta). Beta header `context-management-2025-06-27`. Strategy `clear_tool_uses_20250919` replaces the oldest tool results with placeholder text. Parameters and defaults: `trigger` (100,000 input tokens), `keep` (3 tool uses), `clear_at_least` (none), `exclude_tools` (none), `clear_tool_inputs` (`false`). Clearing invalidates the cached prefix, so `clear_at_least` makes sure each clear is worth it. The result shows in `context_management.applied_edits` (`cleared_tool_uses`, `cleared_input_tokens`). Thinking blocks use `clear_thinking_20251015`, listed first when combined. The call needs `client.beta.messages.create(...)` with `betas=["context-management-2025-06-27"]`. ([context editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))
- **Compaction versus clearing.** Client-side `compaction_control` is deprecated in the TypeScript and Ruby SDKs. The page recommends server-side compaction `compact_20260112` in `context_management`. Compaction summarises the whole conversation server-side near the window limit, while context editing clears specific tool results. ([context editing](https://platform.claude.com/docs/en/build-with-claude/context-editing), [memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))
- **Memory tool.** Tools entry `{"type": "memory_20250818", "name": "memory"}`. It is client-side: Claude requests file operations under `/memories` and your application runs them. Commands: `view`, `create`, `str_replace`, `insert`, `delete`, `rename`. The API adds a memory-protocol instruction to the system prompt automatically. SDK helpers: `BetaAbstractMemoryTool` (Python, C#), `betaMemoryTool` (TypeScript), `BetaLocalFilesystemMemoryTool`. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))
- **Memory tool security.** Block path traversal such as `/memories/../../secrets.env`: validate the prefix `/memories`, resolve to canonical form, and reject `../` and `%2e%2e%2f`. Cap file sizes. Expire stale files. Claude "usually refuses" to store sensitive data, but add validation for a stronger guarantee. ([memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))
- **Token counting.** `client.messages.count_tokens(model=..., system=..., messages=..., tools=...)` returns `{"input_tokens": N}`. It is free, has its own rate limit (Start 5,000 RPM, Build 10,000, Scale 20,000), is an estimate, and does not use caching. It errors with `invalid_request_error` for server tools, the MCP connector, and image or document blocks with a `url` or `file` source. Claude 4.7 and later (and the Fable and Mythos models) use a newer tokenizer that gives about 30 percent more tokens for the same text, so recount per model. ([token counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- **Long context versus RAG.** The only numeric rule sourced is "smaller than 200,000 tokens" from the Contextual Retrieval page. Anything beyond that is team advice, and the Claude context-window page was not opened. ([contextual retrieval](https://www.anthropic.com/news/contextual-retrieval))
- **System prompt is not a security boundary (OWASP LLM07 System Prompt Leakage).** Do not embed sensitive information in prompts. Do not rely on prompts for strict behaviour control ("avoid using system prompts to control the model behavior where possible"). Add an independent output check. Privilege separation and authorisation checks "must not be delegated to the LLM". ([LLM07](https://genai.owasp.org/llmrisk/llm072025-system-prompt-leakage/))

### 6.5A Evaluation depth bank (added 2026-11, deepening)

**Questions**

- E4 (GAE, AAA, AEL). "Two prompts score 78% and 81% on 40 cases. Is B better?" *Level 3:* "How would you compare them properly?"
- E5 (GAE). "What is the difference between a capability suite and a regression suite?" *Level 3:* "Where did your first 20 to 50 tasks come from?" Full ladder (added 2026-11-27, deepening). *Level 1:* "What does each suite ask, and what pass rate do you expect?" Expected: capability asks what the agent can do and starts low, a hill to climb. Regression asks whether it still handles what it used to and sits near 100%. *Level 2:* "A capability task now passes every time after launch. What do you do with it?" Expected: it can graduate into the regression suite and run continuously to catch drift. Say the page gives no numeric threshold, so state your own. *Level 3:* "Your suite is at 100%. Can you ship a prompt change on that evidence?" Expected: a 100% suite tracks regressions but gives no signal for improvement (saturation). It can tell you nothing broke, not that the change helped. Then say where your first 20 to 50 tasks came from (real failures), and that adding harder tasks is your own suggestion, not the page's. Also say that which suite blocks a release is your rule, because the page only says evals run on each agent change and model upgrade in CI/CD.
- E6 (GAE, AEL). "Name three biases of an LLM judge." *Level 3:* "How do you know your judge is good enough?"
- E7 (AAA, AEL). "Your offline evals passed and users still complained. Why?" *Level 3:* "What would you run in production?"
- E8 (GAE, AAE). "Your questions come in groups of five per document. Does that change your error bars?"

**Facts to check against**

- **Statistics:** SEM, 95% CI, clustering, paired differences and power analysis, as in section 3.8. ([statistical approach](https://www.anthropic.com/research/statistical-approach-to-model-evals))
- **Suites.** Capability evals start with low pass rates. Regression evals sit near 100%. Start with 20-50 simple tasks drawn from real failures. Dataset-size guidance beyond that and the SEM article was not found in an official source. ([demystifying evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **What each suite is for (re-read 2026-11-27, deepened).** The page, as returned by the reading tool, puts it this way. A **capability eval** asks "What can this agent do well?" and "should start at a low pass rate, targeting tasks the agent struggles with and giving teams a hill to climb." A **regression eval** asks "Does the agent still handle all the tasks it used to?" It "protect[s] against backsliding, as a decline in score signals that something is broken and needs to be improved" and "should have a nearly 100% pass rate." So a capability suite measures progress, and a regression suite is an alarm. ([demystifying evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents); resources.md fact 89A)
- **Graduation: how a capability task becomes a regression task.** "After an agent is launched and optimized, capability evals with high pass rates can 'graduate' to become a regression suite that is run continuously to catch any drift." The mechanism is a move, not a copy: the task file, its grader and its pass history go from the hill-climbing suite to the always-on suite once the agent reliably passes it. The page gives no numeric pass-rate threshold for "high". ([demystifying evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Saturation.** "Eval saturation occurs when an agent passes all of the solvable tasks, leaving no room for improvement." "An eval at 100% tracks regressions but provides no signal for improvement." So a saturated suite is still useful as a regression guard, but you cannot use it to tell whether a change helped. The text returned does not say what to do next. Adding harder tasks from new real failures is team advice (section 7), not the page. ([demystifying evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Release gating: not on the page.** The page does not say what pass rate gates a release for each suite. The closest passage says automated evals are "especially useful pre-launch and in CI/CD, running on each agent change and model upgrade." So the sourced statement is: run the evals on each agent change and each model upgrade, in CI. Which suite blocks a merge is your decision; say it aloud as yours. A reasonable choice (team advice, not sourced): block on a drop in the regression suite, and treat the capability suite as a progress chart. ([demystifying evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Judge biases (MT-Bench paper abstract).** "Position, verbosity, and self-enhancement biases" plus "limited reasoning ability". Strong judges reached over 80% agreement with humans, the same level at which humans agree with each other. ([MT-Bench paper](https://arxiv.org/abs/2306.05685)) Mitigations beyond the Claude tips in section 6.5 (different grader model, constrained output, defined scale, validated output) were not read in an official source.
- **Online evaluation.** Anthropic's postmortem says its benchmarks, safety evals, spot checks and canaries missed a degradation. It says it "relied too heavily on noisy evaluations" and committed to continuous quality evaluations "on true production systems". Online eval design beyond those commitments was not found. ([postmortem](https://www.anthropic.com/engineering/a-postmortem-of-three-recent-issues))

### 6.6A Security depth bank (added 2026-11, deepening)

**Questions**

- S2 (AAE, AAA, AEL). "What is the lethal trifecta, and which leg did you remove in your project?" *Level 3:* "Why not just add a detector?"
- S3 (AAE, AEL). "Which Claude Code permission mode would you use for an unattended run, and which never outside a container?" *Level 3:* "Which wins: a deny rule or a narrower allow rule?"
- S4 (AAE, AAA). "Describe what the Claude Code sandbox does and does not cover." *Level 3:* "What would you add for stronger isolation?"
- S5 (AAA, AEL). "Pick any OWASP LLM item and tell me what you did about it." (Draw one at random of the ten.)
- S6 (AAE, GAE). "A user can make your agent send a request to any URL. What can go wrong?"
- S7 (AAE). "Your agent reads a web page that says 'ignore your instructions'. What is this, and what stops it?" Expected: indirect injection (LLM01), the three LLM01 mitigations, then the lethal-trifecta leg removal. The ladder is in the facts below.

**Facts to check against**

- **Lethal trifecta** (Simon Willison, a community source, not official): access to private data, exposure to untrusted content, and the ability to communicate externally. His mitigation: "The only way to stay safe there is to avoid that lethal trifecta combination entirely." He says "we still don't know how to 100% reliably prevent this" and, per the page, "in web application security 95% is very much a failing grade". ([lethal trifecta](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/))
- **Claude Code permission modes** (`defaultMode`): `default` (prompts before most edits, shell commands and network requests), `acceptEdits` (auto-accepts edits and common filesystem commands in the working directory), `plan` (reads and read-only commands, no source edits), `auto` (a background classifier checks actions against your request), `dontAsk` (auto-denies anything that would prompt), `bypassPermissions` (skips prompts; only for isolated containers or VMs). ([permissions](https://code.claude.com/docs/en/permissions))
- **Rule order and enforcement.** deny, then ask, then allow. The first match wins. A bare tool name such as `Bash` in deny removes the tool from the model's context. A scoped rule like `Bash(rm *)` blocks matching calls. The keys `permissions.disableBypassPermissionsMode` and `permissions.disableAutoMode`, set to `"disable"` (best in managed settings), switch those modes off. ([permissions](https://code.claude.com/docs/en/permissions)) The brief did not read the `auto` classifier details or the `bypassPermissions` protected-paths list.
- **Hooks** as a blocking control: see Example 5. ([hooks guide](https://code.claude.com/docs/en/hooks-guide))
- **Sandbox** (default off; enable with `/sandbox` or `sandbox.enabled: true`). It is an OS-enforced boundary for Bash, PowerShell and Monitor commands. It uses Seatbelt on macOS and bubblewrap on Linux and WSL2 (these need `bubblewrap` and `socat`). Native Windows has no sandbox. Default writes: the working directory and temp. Default reads: most of the machine, including `~/.ssh` and `~/.aws/credentials`. Network: only through a proxy that checks `network.allowedDomains`, which starts empty. Keys: `sandbox.failIfUnavailable`, `sandbox.allowUnsandboxedCommands`, `sandbox.excludedCommands`, `sandbox.filesystem.allowWrite/denyWrite/allowRead/denyRead`, `sandbox.credentials`. ([sandboxing](https://code.claude.com/docs/en/sandboxing))
- **Sandbox limits stated on the page.** Built-in Read, Edit and Write, WebFetch, WebSearch, MCP servers and command hooks run outside the sandbox. `excludedCommands` run with full access. TLS is not inspected by default. In auto-allow mode a malicious command can run without a prompt, so do not rely on the sandbox alone. For stronger isolation, wrap the whole process in a container or VM. The brief read the page to character 100,000 of 111,990. ([sandboxing](https://code.claude.com/docs/en/sandboxing))
- **Exfiltration and secrets, from the MCP spec.** Clients SHOULD show tool inputs before calling, to avoid exfiltration. Token passthrough is forbidden and tokens need audience validation. SSRF can reach `http://169.254.169.254/`. Form-mode elicitation must not collect credentials. The Inspector keeps secrets in the OS keychain. ([tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools), [authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization), [elicitation](https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation), [Inspector](https://modelcontextprotocol.io/docs/tools/inspector))
- **All ten OWASP LLM items, one line each** (names are in section 6.6; LLM01, 02, 05, 06 are above):
  - **LLM03 Supply Chain:** risks include outdated third-party packages, vulnerable pre-trained models ("Models are binary black boxes"), weak provenance, malicious LoRA adapters and licensing issues. Mitigations: vet suppliers, scan and patch, keep an SBOM (including AI BOMs), verify model integrity with signatures and hashes, red team third-party models. ([LLM03](https://genai.owasp.org/llmrisk/llm032025-supply-chain/))
  - **LLM04 Data and Model Poisoning:** "Data poisoning occurs when pre-training, fine-tuning, or embedding data is manipulated" to add weaknesses, backdoors or bias. Prevention: track provenance (OWASP CycloneDX or ML-BOM), vet sources, restrict access, use narrow fine-tuning datasets, red team and monitor, and ground with RAG at inference. ([LLM04](https://genai.owasp.org/llmrisk/llm042025-data-and-model-poisoning/))
  - **LLM07 System Prompt Leakage:** see section 6.4A. ([LLM07](https://genai.owasp.org/llmrisk/llm072025-system-prompt-leakage/))
  - **LLM08 Vector and Embedding Weaknesses:** see section 6.3A. ([LLM08](https://genai.owasp.org/llmrisk/llm082025-vector-and-embedding-weaknesses/))
  - **LLM09 Misinformation:** "Misinformation occurs when LLMs produce false or misleading information that appears credible." The main cause is hallucination. Prevention: RAG grounding, human oversight and fact-checking for critical content, automatic validation, risk communication, and labelling AI content in the UI. ([LLM09](https://genai.owasp.org/llmrisk/llm092025-misinformation/))
  - **LLM10 Unbounded Consumption:** attack types are a variable-length input flood, Denial of Wallet, continuous input overflow, resource-intensive queries, model extraction via API, functional model replication and side-channel attacks. Prevention: input size validation, rate limiting and user quotas, resource allocation management, timeouts and throttling, limiting logits and logprobs, logging and anomaly detection. ([LLM10](https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/))
- **Prompt injection, direct and indirect, and OWASP's three mitigations (corrected 2026-11-27).** The LLM01 page defines both kinds. Direct: "Direct prompt injections occur when a user's prompt input directly alters the behavior of the model" (deliberate or accidental). Indirect: "Indirect prompt injections occur when an LLM accepts input from external sources, such as websites or files." Outside content can carry instructions that the model then acts on. Three mitigations on the same page: (1) **least privilege**, under the heading "Enforce privilege control and least privilege access": "Restrict the model's access privileges to the minimum necessary for its intended operations" (also give the application its own API tokens and handle extra functions in code); (2) **approvals**: "Implement human-in-the-loop controls for privileged operations to prevent unauthorized actions"; (3) **segregation**: "Separate and clearly denote untrusted content to limit its influence on user prompts." Tying these to the lethal trifecta (removing a leg) is team reasoning, not OWASP's words. Dual-LLM and CaMeL designs were not opened, so do not describe how they work. ([LLM01](https://genai.owasp.org/llmrisk/llm01-prompt-injection/))
- **S7 expected answer, in order.** (a) Name it: this is indirect prompt injection, OWASP LLM01, because the instruction came from an external source (a web page), not from the user. (b) Give the three LLM01 mitigations: least privilege, human-in-the-loop for privileged operations, and separate and denote untrusted content. (c) Show the trifecta link (team reasoning): the page is untrusted content, so remove another leg, for example cut private-data access or external communication, because Willison says detection alone is a failing grade at 95%. (d) Be honest about the limit: say you did not open dual-LLM or CaMeL designs.
- **S7 follow-up ladder (team advice).** *Level 1:* "Which OWASP item is this?" (LLM01.) *Level 2:* "What is the difference between direct and indirect?" (Who supplies the text: the user, or an external source such as a website or file.) *Level 3:* "You added a 'treat page text as data' instruction. Is that enough?" (No. LLM01 lists privilege and approval controls beyond wording, and LLM07 says privilege checks must not be delegated to the LLM.)

### 6.7A Production debugging depth bank (added 2026-11, deepening)

**Questions**

- P2 (AEL, AAE). "You get a 429. List every cause you know and how you tell them apart." *Level 3:* "One has no `retry-after`. Which, and what do you do?"
- P3 (AEL, AAE). "You get a 529. Is it your fault? What do you change?"
- P4 (AEL, GAE). "Your bill doubled overnight. Walk me through it." *Level 3:* "Which levers are source-backed?"
- P5 (AEL, AAA). "Users say quality dropped but no errors fire. How do you find out why?" *Level 3:* "Why was detection slow in Anthropic's published postmortem?"
- P6 (AEL). "Run a blameless postmortem for me. What goes in it, and what stays out?"
- P7 (AEL, AAE). "A run times out, the retry times out, and the queue retries again. What happened?"
- P8 (AEL, AAE, GAE; added 2026-11-27, deepening). "The same input gave a good answer yesterday and a bad one today. How do you use traces to tell non-determinism from a regression?" Level 1 to 3 follow-ups are in the facts below.

**Facts to check against**

- **Claude API error table.** 400 `invalid_request_error`, 401 `authentication_error`, 402 `billing_error`, 403 `permission_error`, 404 `not_found_error`, 409 `conflict_error`, 413 `request_too_large` (Messages API 128 MB), 429 `rate_limit_error`, 500 `api_error`, 504 `timeout_error`, 529 `overloaded_error` ("temporarily overloaded", can happen under high traffic across all users). The error body is `{"type":"error","error":{"type":...,"message":...},"request_id":"req_..."}`. Log `request_id` for support. ([errors](https://platform.claude.com/docs/en/api/errors))
- **SDK retry behaviour.** It retries up to 2 times (3 attempts) by default, set with `max_retries` (0 disables). If the response has `x-should-retry`, the SDK follows it. Otherwise it retries connection errors, timeouts, and 408, 409, 429 and 500 and above. It waits for `retry-after` if present, else uses exponential backoff from 0.5 to 8 seconds. The SDK does not retry an error inside a stream. For long requests, use streaming. ([errors](https://platform.claude.com/docs/en/api/errors))
- **Causes of a 429.** (1) A rate limit. (2) The tier's monthly spend cap: no `retry-after`, it keeps failing until access resumes, and `error.details.error_code` is `enforced_spend_limit_reached`. (3) Ramp limits: `error_code` is `ramp_limit_exceeded`, a cap on how fast usage may grow even under ITPM and OTPM. A workspace or org spend limit you set yourself returns 400 `invalid_request_error` instead. Exception (resources.md fact 105A, rate-limits page): "Limits on the Claude Code workspace are checked separately: Claude Code requests over that workspace's limit can instead receive a 429 that carries a `retry-after` header." Not every 429 carries `retry-after`, and the spend-cap 429 never does. For a ramp-limit 429, wait at least the `retry-after` seconds before you retry. Tier caps: Start $500, Build $1,000, Scale $200,000 per month. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))
- **Rate-limit mechanics.** Limits are RPM, ITPM and OTPM per model class, enforced with a token bucket: capacity replenishes continuously, not at fixed resets, so bursts can trip limits even under the per-minute figure. Headers: `retry-after`, `anthropic-ratelimit-requests-limit/remaining/reset`, `anthropic-ratelimit-input-tokens-*`, `anthropic-ratelimit-output-tokens-*`, `anthropic-ratelimit-tokens-*`. For ramp 429s: wait at least the `retry-after` seconds, hold traffic where requests succeed, raise by at most one step per minute, and start bulk jobs slowly. Message Batches are exempt from ramp limits. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))
- **Cost-spike levers with a source.** Prompt caching (section 6.4A). `max_budget_usd` for agent runs (Example 4). OWASP LLM10 Denial of Wallet and quotas. Workspace spend and rate limits set in the Console. The Usage page cache-rate chart. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))
- **Timeouts.** MCP says set a timeout on every request, cancel on timeout, and keep a maximum timeout (section 6.1A). Anthropic's multi-agent article gives checkpoints, resume-from-failure and rainbow deployments (section 6.7).
- **Timeout cascade (team reasoning, not from any source read).** A reasonable explanation: retries multiply across layers (SDK retries times app retries times queue retries), and long timeouts exhaust workers. Fixes: one retry layer, a total deadline, jitter, and a circuit breaker. Label it as your own reasoning in a round.
- **Postmortem case study** (Anthropic, September 2025, three infrastructure bugs). A context-window routing error with "sticky" routing affected about 30% of Claude Code users at least once. A TPU misconfiguration corrupted output. An approximate top-k XLA:TPU miscompilation. Worst hour: 16% of Sonnet 4 requests. The write-up says detection was slow because symptoms looked like random degradation, privacy controls limited access to interactions, and the team relied on noisy evals. Fixes: more sensitive evals, continuous production evals, and faster privacy-preserving debugging tools. ([postmortem](https://www.anthropic.com/engineering/a-postmortem-of-three-recent-issues))
- **Blameless postmortem** (Google SRE book): "a written record of an incident, its impact, the actions taken to mitigate or resolve it", with root causes and follow-up actions. "Writing a postmortem is not punishment." Focus on contributing causes without indicting any person or team. Triggers include user-visible degradation beyond a threshold, data loss, on-call intervention such as a rollback, long resolution time, and a monitoring failure. Define the criteria before incidents. The page does not list timeline or lessons-learned sections explicitly. ([postmortem culture](https://sre.google/sre-book/postmortem-culture/))
- **Debugging drill order (team suggestion, not from a source).** Check the status page and error type. Then the `request_id`. Then the 429 `error_code`. Then the cache hit rate. Then recent prompt or tool-schema changes, which invalidate caches. Then traces.
- **Traces and non-determinism (deepened 2026-11-27).** What the sources say: the multi-agent article says debug with full production tracing. The evals article defines a **transcript** as the full record of a trial, says to read transcripts, and says to run multiple trials because trials vary (pass@k and pass^k, section 5). ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system), [demystifying evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Open gap, stated plainly.** No tracing standard was opened, so this lesson cannot name the attributes a span records for an LLM or tool call, for example in the OpenTelemetry GenAI semantic conventions. Do not quote attribute names from memory in a round. Say: "I record the model, the inputs, the outputs, token counts, the tool name and arguments and the latency for each step, and I would check the standard for exact field names." That list is team advice, not a sourced attribute list. The exact names are left to module 9.5.
- **Telling non-determinism from a regression (team reasoning, built on the sourced facts above).** One run of each version proves little, because trials vary. (1) Pick the same input. (2) Run it several times on the old version and several times on the new version, and keep the trace or transcript of every run. (3) Compare the outcomes: if the old version also fails some of the time, the failure is non-determinism, and the pass rate is what to compare. (4) If the new version fails in a way no old run did, find the first step where the traces differ and read the transcripts there. (5) Add that input to your regression tasks, since the evals article says to draw tasks from real failures. Remember pass^k falls as k grows, so a flaky step shows up fast when all trials must succeed.
- **P8 ladder (team advice).** *Level 1:* "What does full production tracing give you that a final answer does not?" (The step-by-step record: what the agent did before the answer. The article says to debug with it.) *Level 2:* "The same input fails once in five runs. Is that a bug?" (Trials vary. Compare pass rates across several runs, do not judge one run.) *Level 3:* "After a prompt change, one input fails in three of five runs. Before the change it failed in one of five. How do you decide whether you broke it?" (Five runs per side is a small sample, so say the evidence is weak. Read the transcripts at the first diverging step. Add more trials. Do not claim a number the sources do not give.)

### 6.8 Claude Code and Agent SDK bank (added 2026-11, deepening)

New area. Role tags are team advice.

**Questions**

- K1 (AAE, AEL). "Explain Claude Code's permission modes and when you would use each."
- K2 (AAE, AEL). "A deny rule and an allow rule both match. Which wins?" *Level 3:* "Does a line in CLAUDE.md change that?"
- K3 (AAE, AAA). "How do you make a subagent read-only, and what does the parent receive back?"
- K4 (AAE, AEL). "How do you stop a hook-blocked file being edited by another route?"
- K5 (AAE). "What does the sandbox protect, and what runs outside it?"
- K6 (AAA, AEL). "How would you cap the damage of a runaway multi-agent run?"

**Facts to check against:** permission modes and rule order (section 6.6A), hooks (Example 5), the sandbox (section 6.6A), subagents and their limits (Example 4), and the memory tool (section 6.4A). Sources: [permissions](https://code.claude.com/docs/en/permissions), [hooks guide](https://code.claude.com/docs/en/hooks-guide), [sandboxing](https://code.claude.com/docs/en/sandboxing), [subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool).

**Not covered because no source was opened:** Claude Code skills, plugins, `canUseTool`, streaming input and hosting for the Agent SDK. If a question goes there, use your topic 4.x and 6.x notes, and say what you did not verify.

### 6.9 Cost and performance bank (added 2026-11, deepening)

New area. Role tags are team advice.

**Questions**

- Q1 (AAE, GAE, AEL). "How does prompt caching reduce cost? What are the price multipliers?" *Level 3:* "Why did your hit rate fall after a prompt edit?"
- Q2 (AAE, AEL). "How do you estimate the size of a request before sending it?" *Level 3:* "Why do two model generations count the same text differently?"
- Q3 (AEL, AAA). "How can caching also help you with rate limits?"
- Q4 (AEL, AAA). "A nightly bulk job keeps failing at the start. Why?" *Level 3:* "What changes with Message Batches?"
- Q5 (AEL, AAA). "How do you stop one agent run from spending $500?"

**Facts to check against**

- Cache multipliers (1.25 times for a 5-minute write, 2 times for a 1-hour write, 0.1 times for a read, with lower read multipliers on some models), minimum cacheable lengths, usage fields and invalidators: section 6.4A. ([prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- Cache-aware throughput (cache reads do not count toward ITPM): section 6.4A. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))
- Pre-flight token counting is free, an estimate, and has its own rate limit. The tokenizer changed by about 30 percent for Claude 4.7 and later: section 6.4A. ([token counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- Rate limits and tier spend caps, ramp limits and Message Batches being exempt from ramp limits: section 6.7A. Batches limits on the Start tier: 1,000 RPM, 200,000 batch requests in queue, 100,000 per batch. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))
- SDK budget cap `max_budget_usd`: Example 4. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- **Not covered because no source was opened:** the Batches price discount, model tiering and routing guidance. Do not quote a discount figure from memory.

### 6.10 Behavioural and leadership bank for the Lead role (added 2026-11, deepening)

No source on answer structure was opened. What follows is team advice, except where a source is named.

**Method (team advice).** Use a STAR-style structure: Situation, Task, Action, Result. Add one more part: "what I would do differently". STAR is not documented in any source the brief read. Build each answer from your own `DECISIONS.md` records. This sits on top of the four-part answer in section 3.3 and does not replace it.

**Questions**

- B1 (AEL). "Tell me about a design decision you changed after evidence said you were wrong."
- B2 (AEL). "A junior engineer proposes four agents for a simple task. How do you handle the review?" (Reuses the R9 mentoring skill.)
- B3 (AEL). "Tell me about an incident in your project and how you would run the review." *Level 3:* "What stays out of a blameless postmortem?"
- B4 (AEL, AAA). "How do you disagree with a colleague who prefers a framework when you prefer a simple loop?" *Level 3:* "What evidence would end the argument?"
- B5 (AEL). "How do you make your team's agent patterns something others can reuse?" (R9: document patterns.)

**Facts to check against**

- The blameless-postmortem principles in section 6.7A are the only source-backed material for B3. ([postmortem culture](https://sre.google/sre-book/postmortem-culture/))
- For B2 and B4, the sources support the position, not the style: find the simplest solution possible, add complexity only when needed, and frameworks can obscure prompts and responses. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))
- For all five, the scoring uses the rubric in section 3.5, so **Evidence** needs a named artefact from your own work.
- **Not covered:** mentoring methods, design-review processes, influencing without authority. No official source was read. Do not present your style as an industry standard.

---

## 7. Limits, alternatives and trade-offs

**Limits of self-scored mock rounds**

- **You are scoring yourself.** No source measures how accurate self-scoring is. In the content team's judgement it tends to be generous. The rule "you may lower a score after checking, never raise it" is there to push against that.
- **The rubric and pass mark are ours.** No official or community rubric for these four roles was found or searched for beyond the workspace. A real employer will score differently.
- **The role weightings are a suggestion.** They are not in `MASTER.md`. A real job titled "GenAI Engineer" may ask mostly MCP questions.
- **The fact lists age.** MCP shows protocol version `2026-07-28` and has deprecated features. ([MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture)) The OWASP list is the 2025 edition. ([OWASP](https://genai.owasp.org/llm-top-10/)) Both were checked on 2026-11-25. Check them again before a real interview.
- **Published numbers are reported, not verified.** The 4x, 15x and 35/49/67% figures were read as Anthropic reported them. The brief did not check the experiments.

**More limits (added 2026-11, deepening)**

- **Eval suites: what the source does not say (added 2026-11-27, deepening).** The evals article, as returned by the reading tool, defines capability and regression suites, graduation and saturation (section 6.5A). It does not give a pass-rate threshold for graduation, what to do once a suite saturates, or which suite gates a release. Those rules in this lesson are team advice, and you should say so in a round.

- **Docs move fast.** MCP, Claude Code settings and Agent SDK limits all changed within the last year (team advice). Recheck spec versions before each interview week. The brief read the MCP lifecycle, tools, resources, elicitation and authorization pages at `2025-11-25`, while the architecture page shows `2026-07-28`. Name the version in every MCP answer.
- **Several facts are Emerging or contested.** Labels are the brief writer's judgement. Established: HTTP error handling and retries, OAuth 2.1 and PKCE, HNSW and RRF, reporting SEM and CI, blameless postmortems, prompt caching. Emerging: MCP elicitation and URL mode (the spec marks URL mode as new in `2025-11-25`), context editing (labelled beta on its page) and server-side compaction, the memory tool, A2A, and Agent SDK subagents with their limits. Experimental or contested: LLM guardrail detection claims (the lethal-trifecta author calls 95% detection a failing grade), HyDE as a production default (a research paper), and the `auto` permission-mode classifier.
- **Partly read pages.** The caching page was read to character 100,000 of 155,417, context editing to 100,000 of 102,146, the sandboxing page to 100,000 of 111,990, and the "develop tests" page to 100,000 of 151,306. The permissions page was read in part. A fact missing here may exist in the unread part.
- **Things that could not be verified** and so are not taught as fact: "tool poisoning" and "rug pull" as named MCP attacks, query rewriting beyond HyDE, RAG freshness and re-indexing, embedding-model choice, Ragas metric definitions, long-context-versus-RAG rules beyond 200,000 tokens, dataset sizing beyond "20-50 tasks", online eval design beyond the postmortem's commitments, dual-LLM and CaMeL injection defences (not opened), OpenTelemetry GenAI span attributes (not opened, see section 6.7A), and the Claude Code `auto` classifier details. (Corrected 2026-11-27: indirect prompt injection is defined on the OWASP LLM01 page, so it is no longer in this list. Annotation hints and defaults resolved 2026-11-27, see 6.1A.)
- **The statistics caution.** The SEM guidance assumes enough questions for a normal approximation. With 20 to 50 tasks the interval is wide. Say so out loud. (Team advice.)
- **A bigger bank is still a bank.** A larger question bank lowers repeats. It does not make the questions match a real employer's. Treat the bank as practice, not a prediction.

**Alternatives**

| Alternative | What it gives you | Trade-off |
|---|---|---|
| Alone, written answers | You can do it any time and reread your answer exactly. | No real pressure. The follow-up is the printed one, so it may not hit your weakest part. |
| Alone, spoken and recorded | Closest to the real thing without a partner. | You must listen back honestly before scoring. |
| Claude as interviewer | A follow-up chosen from what you actually said. `MASTER.md` asks for weak answers to be challenged. | Costs normal model usage through the API. Its fact-checking is not a source: still check against the fact lists here. |
| A human partner | Real pressure, and practice for the R9 mentoring skill on both sides. | Needs someone who knows the area. |

**When not to use a mock round**

- **Before the projects exist.** The rubric gives 0 for evidence if you have none. Without your own builds, a mock round only tests recall. Finish the relevant project or lab first.
- **As proof of understanding on its own.** A passed round shows you can explain. It does not replace the labs.
- **To learn a topic for the first time.** If an area scores Weak twice, stop the rounds and go back to that module's lesson and lab.
- **As a memorising drill.** Do not learn the fact lists by heart and recite them. An interviewer's follow-up moves past recited facts within one question.

---

## 8. Common mistakes

**1. Reciting the article instead of the project**

- *How to spot it:* your answer has no sentence starting "In my project". The Evidence score is 0.
- *How to fix it:* before the round, write one line per area naming the project decision you will use. Start every answer from it.

**2. Quoting a published number as your own result**

- *How to spot it:* you said "15 times" or "67%" without saying who measured it.
- *How to fix it:* say "Anthropic reports". Then give your own measured number next to it. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system), [contextual retrieval](https://www.anthropic.com/news/contextual-retrieval))

**3. Looking at the fact list before scoring**

- *How to spot it:* your scores are all 8 or more, but your recorded "What to improve" column is empty.
- *How to fix it:* write the five numbers first. Then check. Lower scores if needed. Never raise them.

**4. No rejected alternative**

- *How to spot it:* Decision and alternative scores 1 on most questions.
- *How to fix it:* for each decision record in `DECISIONS.md`, be able to name the option you did not pick and the one reason.

**5. No cost**

- *How to spot it:* every answer sounds like the design had no downside.
- *How to fix it:* the sources name real costs you can anchor on: agents trade latency and cost for performance, autonomy can compound errors, model-based graders need calibration. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents), [demystifying evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) Then state the cost you actually paid.

**6. Defending multi-agent on the "do not use it" question**

- *How to spot it:* you argued for more agents without checking the task against the poor-fit list.
- *How to fix it:* check four things: do all agents need shared context, are there many dependencies, is it a coding task, is it low value. Any yes points to a simpler design. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))

**7. Describing MCP without naming a version**

- *How to spot it:* you described sessions, sampling or roots as current, with no version.
- *How to fix it:* say which version you built against. The architecture page shows `2026-07-28`, where MCP is stateless and roots, sampling and protocol logging are deprecated. ([MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture))

**8. Mixing up pass@k and pass^k**

- *How to spot it:* you said reliability goes up when you run more trials.
- *How to fix it:* pass@k (at least one success) rises with k. pass^k (all succeed) falls with k. Remember the example: 75% per trial is about 42% for three of three. ([demystifying evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**9. Answering several questions at once**

- *How to spot it:* you read ahead, and your answer to question 2 already covers question 4.
- *How to fix it:* keep the cards face down. One question, one follow-up, one score.

**10. Bluffing on something you do not know**

- *How to spot it:* after checking, Correct drops to 0 on a detail you guessed.
- *How to fix it:* say "I have not verified that; I would check the spec". A vague but true answer scores 1. A confident wrong one scores 0 and fails the round.

**11. Not recording the round**

- *How to spot it:* `INTERVIEW_NOTES.md` has no new rows after a round.
- *How to fix it:* one row per question, with a specific item in "What to improve". "Be clearer" is not specific. "Name the transport and the reason in the first sentence" is.

**12. Treating MCP as one fixed handshake (added 2026-11, deepening)**

- *How to spot it:* you said "the client sends `initialize`" with no version, or you said "stateless" and also described `initialize`.
- *How to fix it:* say which era. The `2025-11-25` spec has the `initialize` handshake, `notifications/initialized` and version negotiation. The `2026-07-28` architecture page is stateless, with `_meta` and optional `server/discover`. ([lifecycle](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle), [architecture](https://modelcontextprotocol.io/docs/learn/architecture))

**13. Asking for a secret in form-mode elicitation (added 2026-11, deepening)**

- *How to spot it:* your design collects a password, API key or token through `requestedSchema`.
- *How to fix it:* use URL mode, which keeps the secret out of the client. Treat `accept` as consent to open the URL, not completion. ([elicitation](https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation))

**14. Believing a CLAUDE.md line is a security control (added 2026-11, deepening)**

- *How to spot it:* your protection for `.env` is an instruction in text.
- *How to fix it:* use deny rules (enforced by Claude Code, not the model), a `PreToolUse` hook that exits with code 2, and the sandbox. Remember a hook alone can be bypassed through shell commands, and the sandbox does not cover built-in Read, Edit and Write or MCP servers. ([permissions](https://code.claude.com/docs/en/permissions), [hooks guide](https://code.claude.com/docs/en/hooks-guide), [sandboxing](https://code.claude.com/docs/en/sandboxing))

**15. Reporting an eval score with no uncertainty (added 2026-11, deepening)**

- *How to spot it:* you said "B is better, 81 against 78" on a small set.
- *How to fix it:* report SEM and a 95% CI (mean plus or minus 1.96 times SEM), use paired differences on the same questions, cluster grouped questions, and say the interval is wide on 20 to 50 tasks. ([statistical approach](https://www.anthropic.com/research/statistical-approach-to-model-evals))

**16. Assuming every 429 means "slow down" (added 2026-11, deepening)**

- *How to spot it:* you retried a 429 that has no `retry-after` and it kept failing.
- *How to fix it:* read `error.details.error_code`. `enforced_spend_limit_reached` is a monthly tier spend cap. `ramp_limit_exceeded` is a cap on growth speed. Log the `request_id`. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits), [errors](https://platform.claude.com/docs/en/api/errors))

**17. Forgetting that permission filters and cache edits change results silently (added 2026-11, deepening)**

- *How to spot it:* RAG quality dropped after adding per-user filters, or your cache hit rate fell after a tool-schema edit.
- *How to fix it:* a post-index `WHERE` filter can return fewer rows than `ef_search` suggests, so consider `hnsw.iterative_scan` (pgvector 0.8.0+). Changing tool definitions invalidates the cached prefix, so watch `cache_read_input_tokens`. ([pgvector](https://github.com/pgvector/pgvector), [prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**18. Trusting annotation hints from an untrusted server, or naming "tool poisoning" or "rug pull" as spec terms (added 2026-11, deepening)**

- *How to spot it:* you say a tool is safe to auto-approve because it has `readOnlyHint: true`, without saying whether the server is trusted. Or you call "tool poisoning" or "rug pull" spec terms.
- *How to fix it:* quote the schema trust rule: annotations are hints, not guaranteed to be faithful, and clients should never make tool use decisions based on annotations from untrusted servers. Name the cautious defaults: `destructiveHint` true, `readOnlyHint` false. Keep the list-change point: tool lists can change with `notifications/tools/list_changed`. "Tool poisoning" and "rug pull" are still not in the sources, so call them informal names. ([tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools), [schema reference](https://modelcontextprotocol.io/specification/2025-11-25/schema))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Name the four parts of an answer in this lesson's structure. Then say which two an interviewer pushes on hardest, and why a candidate who has only read about a pattern cannot supply them.
2. State the pass mark for one round, all three conditions. Then explain why a single 0 on **Correct** fails the round even when the total is high, and why you must write your scores before you open the fact list.
3. A colleague says, "Multi-agent uses 15 times the tokens, so we should never use it." Correct the two things wrong with that sentence: one about whose number it is, and one about how the decision should actually be made. Use the poor-fit list and your own project in your answer.
4. (Added 2026-11, deepening.) Walk through an MCP remote connection that returns 401 and later 403: say what the client fetches, what PKCE and the `resource` parameter do, and why a server must not pass a token on to another API. Then say how a connection starts in the `2025-11-25` era and how that differs from `2026-07-28`.
5. (Added 2026-11, deepening.) Your prompt-cache hit rate fell and your bill rose, and users also report slower answers with some 429s. List the causes you would check in order, say which of those orders is your own suggestion and not from a source, and explain what each 429 `error_code` means.
6. (Added 2026-11, deepening.) Two prompts score 78% and 81% on 40 cases. Explain in your own words why that does not show B is better, which statistics you would add, and what you cannot say because the brief gave no number for it.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Building effective agents — https://www.anthropic.com/engineering/building-effective-agents
- How we built our multi-agent research system — https://www.anthropic.com/engineering/multi-agent-research-system
- Effective context engineering for AI agents — https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
- Demystifying evals for AI agents — https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
- MCP architecture overview — https://modelcontextprotocol.io/docs/learn/architecture
- MCP security best practices — https://modelcontextprotocol.io/specification/2025-06-18/basic/security_best_practices
- Introducing Contextual Retrieval — https://www.anthropic.com/news/contextual-retrieval
- "Develop tests" (URL slug; the page's frontmatter title is "Define success criteria and build evaluations", but the page showed no separate heading, so the title is not fully confirmed) — https://platform.claude.com/docs/en/test-and-evaluate/develop-tests (the brief read only the first 100,000 of 151,306 characters; the page's own Python examples use one model to generate and to grade, although it advises a different grader model)
- OWASP LLM01 (also the source for the direct and indirect definitions and the three mitigations, section 6.6A), LLM02, LLM05, LLM06 pages — https://genai.owasp.org/llmrisk/llm01-prompt-injection/ , https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/ , https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/ , https://genai.owasp.org/llmrisk/llm062025-excessive-agency/
- OWASP Top 10 for LLM Applications, 2025 edition — https://genai.owasp.org/llm-top-10/

Added 2026-11 (deepening), all from this topic's `resources.md`:

- MCP spec lifecycle — https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle
- MCP spec tools — https://modelcontextprotocol.io/specification/2025-11-25/server/tools
- MCP spec resources — https://modelcontextprotocol.io/specification/2025-11-25/server/resources
- MCP spec elicitation — https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation
- MCP spec authorization — https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization
- MCP Inspector — https://modelcontextprotocol.io/docs/tools/inspector
- OpenAI Agents SDK multi-agent and handoffs — https://openai.github.io/openai-agents-python/multi_agent/ , https://openai.github.io/openai-agents-python/handoffs/
- Agent SDK subagents — https://code.claude.com/docs/en/agent-sdk/subagents
- A2A overview — https://a2a-protocol.org/latest/topics/what-is-a2a/
- Claude Code permissions, hooks guide, sandboxing — https://code.claude.com/docs/en/permissions , https://code.claude.com/docs/en/hooks-guide , https://code.claude.com/docs/en/sandboxing
- Claude API prompt caching, context editing, memory tool, token counting — https://platform.claude.com/docs/en/build-with-claude/prompt-caching , https://platform.claude.com/docs/en/build-with-claude/context-editing , https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool , https://platform.claude.com/docs/en/build-with-claude/token-counting
- Claude API errors and rate limits — https://platform.claude.com/docs/en/api/errors , https://platform.claude.com/docs/en/api/rate-limits
- A statistical approach to model evaluations — https://www.anthropic.com/research/statistical-approach-to-model-evals
- MT-Bench paper — https://arxiv.org/abs/2306.05685
- pgvector — https://github.com/pgvector/pgvector
- Azure chunking and hybrid ranking — https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/rag/rag-chunking-phase , https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking
- HyDE paper — https://arxiv.org/abs/2212.10496
- Ragas metrics — https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/
- OWASP LLM03, 04, 07, 08, 09, 10 — https://genai.owasp.org/llmrisk/llm032025-supply-chain/ , https://genai.owasp.org/llmrisk/llm042025-data-and-model-poisoning/ , https://genai.owasp.org/llmrisk/llm072025-system-prompt-leakage/ , https://genai.owasp.org/llmrisk/llm082025-vector-and-embedding-weaknesses/ , https://genai.owasp.org/llmrisk/llm092025-misinformation/ , https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/
- The lethal trifecta (community source, Simon Willison) — https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/
- Anthropic postmortem of three issues — https://www.anthropic.com/engineering/a-postmortem-of-three-recent-issues
- Google SRE, postmortem culture — https://sre.google/sre-book/postmortem-culture/

Local workspace files cited: `MASTER.md`, `curriculum/JD.md`, `curriculum/TOPICS.md`, `INTERVIEW_NOTES.md`.

**Not verified in the brief — treat with care**

- The brief read the web pages as processed summaries, not raw text.
- The rubric, the pass mark, the question bank, the fallback scenarios and the per-role question counts are written by the content team. No official or community rubric for these roles was found.
- The role weightings are the brief writer's suggestion, not from `MASTER.md`.
- The 16.1 and 16.2 lessons did not exist when this was written, so their rubrics were not matched.
- The MCP security page was fetched at a 2025-06-18 URL but returned text that links to the 2025-11-25 spec.
- The OWASP definitions for LLM01, 02, 05 and 06 are opening sentences only; the tool returned truncated text. The other six items are now covered in section 6.6A from their own pages.
- The pages do not define OAuth, bearer token or Server-Sent Events beyond what section 6 quotes. The authorization spec adds OAuth 2.1, PKCE and RFC names (section 6.1A), but no plain-English definitions.
- Still not verified after the deepening pass (annotation hint names and defaults are resolved, 2026-11-27, fact 46A): MCP "tool poisoning" and "rug pull"; the `2026-07-28` lifecycle, caching and `server/discover` detail; query rewriting beyond HyDE; RAG freshness; embedding-model choice; Ragas metric definitions; long-context versus RAG beyond 200,000 tokens; dataset sizing beyond "20-50 tasks"; dual-LLM and CaMeL injection defences; Claude Code `auto` classifier details; skills, plugins, `canUseTool` and hosting; Batches price discount and model routing; OpenTelemetry tracing; behavioural interview structure (STAR is team advice only); A2A beyond the overview page.
- Anthropic's figures (4x, 15x, 35/49/67%) were read as reported. The underlying experiments were not checked.
- No dedicated official production-debugging guide was found. Those facts come from the multi-agent article, the evals article, the API error and rate-limit pages, the Anthropic postmortem and the Google SRE postmortem page.
