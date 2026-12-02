Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 15 — One agent, three routes, a data-handling review and a route decision

## Goal

You work for a made-up regulated company, Northgate Mutual (an insurer). You must pick how its claims assistant reaches Claude: the direct API, Amazon Bedrock or Google Cloud Vertex AI.

You build the evidence, write the review, and write the decision record that picks a route. Then you review a weak route proposal from a made-up colleague and teach one pattern to another person.

You finish with these files:

- `route_evidence.json` and `what-changed.md`: what you ran on each route and what had to change.
- `route_check.py` and its tests: a check of the agent's features against each route.
- `review.md`: a data-handling review that a reviewer could sign off or reject.
- `adr/ADR-001-route-choice.md`: the decision record.
- `proposal-review.md` and `teaching-log.md`: the leadership part.

This lab follows the Build and Needs columns of the Lab 15 row in `curriculum/TOPICS.md`.

## Extensions from GAP_ANALYSIS.md Step 6

Step 6 of `curriculum/GAP_ANALYSIS.md` lists extensions for Labs 2, 4, 5, 10 and 13 only. It lists none for Lab 15. So nothing is added for that reason.

The topic 15.3 extension (NIST AI RMF and the EU AI Act) is part of the topic, so milestone 4 includes a frameworks section. That is not a new item.

## What it combines

| Topic | What you use it for | Milestone |
|---|---|---|
| 15.1 Claude on Amazon Bedrock | The Bedrock route, its two access gates, model ID prefix, feature gaps | 1, 2, 3 |
| 15.2 Claude on Google Cloud Vertex AI | The Vertex route, `region` values, the three-route comparison | 1, 2, 3, 5 |
| 15.3 Compliance and data handling | Inventory, processors, retention, residency, deletion test, checklist, AI RMF and EU AI Act sections | 4 |
| 15.4 Enterprise architecture | Quality requirements and a decision record with options and confidence | 5 |
| 15.5 Technical leadership and mentoring | A labelled written review and a teaching session | 6 |

Earlier work reused through those topics: the 2.2 agent loop, the 13.6 cloud basics, the 10.7 audit log, Project 3 (12.2) and your three projects (14.3). Every one has a fallback in `starter.md`.

## Prerequisites

- Topics 15.1 to 15.5 done, with their "Explain it back" answers written.
- Python 3.10 or later, and `pytest` from topic 1.1.
- Nothing else. A cloud account is optional (see below).

## Setup

1. Make a working folder outside the curriculum, for example `~/practice/lab-15`. Make a virtual environment inside it.
2. Install only the extras you will use:
   - Direct route: `pip install -U anthropic`
   - Bedrock route: `pip install -U "anthropic[bedrock]"`
   - Vertex route: `pip install -U "anthropic[vertex]"`
   - Tests: `pip install pytest`
3. Set environment variables only for the routes you will run. Never write a value into a file.

| Route | Variables |
|---|---|
| direct | `ANTHROPIC_API_KEY` |
| bedrock | `AWS_REGION`, and either `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` and optional `AWS_SESSION_TOKEN`, or `AWS_BEARER_TOKEN_BEDROCK` |
| vertex | `NORTHGATE_GCP_PROJECT` and optional `NORTHGATE_VERTEX_REGION` (default `global`), plus a Google login from `gcloud auth application-default login` |

The two `NORTHGATE_` names are this lab's own. The Vertex lesson did not record which variable names the Vertex client reads (`15.2-claude-on-vertex-ai/resources.md`, section 8), so the lab reads its own and passes the values to the client.

4. Add a `.gitignore` with `.env` and `route_evidence.json` before you create any other file.

Sources: `lessons/15-cloud-compliance-leadership/15.1-claude-on-bedrock/resources.md` (section 2), `lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/resources.md` (section 2).

## Time

About 3 hours (estimate, from `curriculum/TOPICS.md`). Add time if you must get Bedrock model access or enable a Claude model in Model Garden first.

| Part | Estimate |
|---|---|
| Setup and milestone 1 | 30 min |
| Milestone 2 | 25 min |
| Milestone 3 | 15 min |
| Milestone 4 | 75 to 90 min |
| Milestone 5 | 25 min |
| Milestone 6 (written review only) | 15 min |
| Milestone 6 teaching session with a person | Scheduled separately, not in the total |

The total of about 3 hours assumes you use the starters to save time: S6 for the stores, S7 for the `review.md` skeleton, and S1 to S4 if your own code is missing. If you write everything from blank, expect more than 3 hours.

## Cost and accounts — read before you start

- **The free route.** Milestones 1 to 6 all work with no account. The `fake` route runs your loop against a scripted client. The paper route fills the evidence from the docs. The offline fake client proves the loop still runs when the client is swapped. It cannot prove that Bedrock or Vertex access works (`15.1-claude-on-bedrock/resources.md`, section 2).
- **The paid route.** A live run needs an AWS account with Bedrock model access, a Google Cloud project with billing and a Claude model enabled in Model Garden, or an Anthropic account. Each live call costs money. No price was verified in the topics, so do not quote one.
- **Spending limit for this lab.** At most 3 live runs per route. The loop stops at 10 turns and each request asks for at most 1024 output tokens. The task needs about 3 requests, so a full lab is roughly 9 to 27 short requests per route. The cost should be small, but it is unverified.
- **Set a budget alert first** on each cloud account (topic 13.6). An alert is a warning, not a cap. The turn limit is the real stop. On the direct route, workspaces can set lower limits (`15.2-claude-on-vertex-ai/resources.md`, fact 26). Check the Console.
- **Clean up.** Unset every token you exported. Delete or disable the Google Cloud project when you finish (team advice in `15.2` resources, section 7).
- **Secrets.** Only environment variables. No token in a file, a log, a commit or a review document.
- **Synthetic data only.** Every customer, claim and email in this lab is made up. The email domain `example.test` is reserved for examples.

## Files in this folder

| File | Use |
|---|---|
| `lab.md` | The milestones. Start here. |
| `starter.md` | Fallback starters and synthetic data. Use one only after you tried. |
| `solution.md` | Reference design and key code. Read it after the lab. |
| `rubric.md` | Grade yourself. |

## Sources used

Only these files were used for facts. Each holds its own web links.

- `lessons/15-cloud-compliance-leadership/15.1-claude-on-bedrock/resources.md` and `lesson.md`
- `lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/resources.md` and `lesson.md`
- `lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/resources.md` and `lesson.md`
- `lessons/15-cloud-compliance-leadership/15.4-enterprise-architecture/resources.md` and `lesson.md`
- `lessons/15-cloud-compliance-leadership/15.5-technical-leadership-and-mentoring/resources.md` and `lesson.md`

This is engineering practice, not legal advice. Every legal point in your review gets an owner (legal or the privacy officer).
