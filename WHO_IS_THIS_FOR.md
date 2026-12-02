# Who is this for?

This course teaches you to become an **agent engineer**: someone who designs, builds, tests, secures, deploys and maintains software where a language model decides what to do next and calls tools to do it. It covers the Claude API, Claude Code, the Claude Agent SDK, MCP (Model Context Protocol), context engineering and retrieval, evaluation, security, cost, CI/CD and deployment, cloud platforms, and interview preparation. It has 87 topics, 13 module labs and 3 projects, and the estimates add up to about 635 hours.

It was written for an experienced software-quality engineer (years of test automation and a first couple of years testing LLM applications) who wanted to move from testing AI systems to building them. It does not skip anything because of that background. It was written from scratch, so someone with a different background can follow it if they meet the starting point below.

## The starting point

You need these before topic 1.1. Nothing else is assumed.

**Programming**
- Basic Python: variables, functions, classes, loops, imports, `try` / `except`. You do not need to be an expert. Topic 1.1 sets up the working environment, and 1.2 to 1.5 teach type hints and data models, JSON and schemas, async code and HTTP calls, because agents depend on them.
- Python 3.11 or newer installed (the first lab checks this).

**Working environment**
- You can open a terminal, change folders, run a script and edit a text file. The lessons were written and checked on macOS. Linux should work the same way. On Windows, some commands differ; the lessons mention it where they know.
- You can read a short error message and search for it.

**Helpful, but not required**
- Experience as a QA engineer, test automator, developer or SRE. Knowing what a REST API, a unit test and a pull request are makes the early topics faster. Topic 13.1 teaches Git from the start.
- Any earlier use of an AI assistant. No knowledge of how language models work is assumed: topic 1.7 explains it from the ground up.

## Self-check

If you can answer yes to all of these, start at topic 1.1:

1. Can you write a Python function that loops over a list of dictionaries and returns a filtered list?
2. Can you run `python your_script.py` in a terminal and read what it prints?
3. Do you know what JSON looks like?
4. Can you install a package with a package manager such as `pip`?

If not, spend a few days on a beginner Python course first. This course does not teach programming from zero.

## What it costs, in time and money

- **Time.** About 635 estimated hours. Nobody has timed it with a real learner, so treat the number as a guess. The roadmap gives estimates per topic.
- **Money.** Topics 1.1 to 1.7 cost nothing. From 1.8 on, many labs call the Claude API and each call costs a small amount; repeated and evaluation runs add up. Set a spending limit on your API account before module 2. Most labs offer a mock route that needs no key. A few topics (13.6, 13.7, 13.8, 15.1, 15.2) may need a cloud account. `START_HERE.md` section 9 lists them.
- **Access.** Modules 3 and 4 use Claude Code, which needs its own access. You do not need Claude Code to read the lessons or use the study app.

## Who this is probably not for

- **Complete beginners to programming.** See the self-check above.
- **People who want a certificate or a human-graded course.** Everything here was written by AI agents and reviewed by other AI agents against official sources. No expert has signed it off, and nobody grades your work. Each topic gives you the checks, rubric and reference solution to grade yourself.
- **People who want a no-code or low-code route.** Everything is code.
- **People who want a shortcut.** The course is deliberately thorough. A topic only counts as complete when you can explain it in your own words and your exercise passes its rubric. Reading is not enough.

## What you will be able to do at the end

Design, build, evaluate, secure, deploy and explain agentic systems, and show it in three projects: an agentic QA engineering platform, an enterprise knowledge agent and an autonomous developer assistant. You will also have practised the interview rounds for the role: a coding round, a system-design round and a project deep-dive.

## Where to go next

- **[START_HERE.md](START_HERE.md)** — how a topic works, the folder map, tracking your progress, and setup.
- **[ROADMAP.md](ROADMAP.md)** — all modules and topics in order, with estimated hours.
- **[HOW_THIS_WAS_BUILT.md](HOW_THIS_WAS_BUILT.md)** — how the course was made, what went wrong, and what that means for how far to trust it.
