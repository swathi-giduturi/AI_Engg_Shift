Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 5.2 Guided lab — connect, inspect, limit and break the Everything server

**What you do:** connect the lesson's Everything reference server to Claude Code, list what it offers in three ways, limit its tools with permission rules, and prove the limit. Then you break the setup on purpose in eight ways, so that you recognise each failure when you meet it later.

**Time:** about 75 to 100 minutes for steps 0 to 15. Steps 16 to 22 (added 2026-11, deepening) add about 60 to 80 minutes.

**Cost of the added steps (added 2026-11, deepening).** Steps 17 and 18 run two small offline Python scripts that need only the standard library: free, no network. Step 16 sends about 3 one-line prompts, step 17 part B one, and step 19 two: a very small amount of normal model usage. Steps 20 to 22 send no prompt. No step needs a real secret: the one made-up value, `practice-not-a-real-secret`, goes in your shell only.

**Quality label:** learning prototype, not production.

**Cost — read this first.** The Everything server needs no account and costs nothing. The terminal commands (`claude mcp add`, `claude mcp list`, `claude mcp get`, the Inspector) send no prompt to a model. Steps 5 to 9 send short prompts inside a Claude Code session, and that is normal model usage: about 10 to 15 one-line prompts in total, so a very small amount. The content team did not check current prices, so we cannot give a figure. Watch your usage page if you pay per use.

**Safety.** A stdio server is code that runs on your machine with your rights. This lab uses only the official reference server `@modelcontextprotocol/server-everything`. Type the package names exactly as written, including the deliberately wrong one in step 10. Do not invent your own misspelt package names: `npx -y` downloads and runs whatever package has the name you give it.

**What the brief did not see.** The exact output of `claude mcp list`, the look of the `/mcp` screens, and the tool names of the Everything server are not in `resources.md`. Where this lab says "you should see", it gives the status text quoted from the docs and describes the rest in general terms.

---

## Step 0 — Setup

**Do this**

1. Check Claude Code is installed and logged in (topic 3.1).

   ```bash
   claude --version
   ```

2. Check Node.js. It is needed for `npx` and for the MCP Inspector.

   ```bash
   node --version
   ```

3. Make an empty working folder inside this topic folder and move into it. Run every command of this lab from this folder.

   ```bash
   mkdir -p work/lab && cd work/lab
   ```

4. No environment variable is required for the Everything server. Step 13 uses one variable, `EVERYTHING_PACKAGE`, and tells you when to set it. No secret is used anywhere in this lab.

**You should see:** a Claude Code version (the newest listed when this was written is 2.1.332; `/mcp reconnect all` needs 2.1.284 or later), and a Node.js version of 22.23.4 or later, 24.22.1 or later, or 26.12.1 or later. The Inspector needs one of those.

**Why:** local scope means "this project only", so a fresh folder starts with no local servers and no project `.mcp.json`. That keeps the lab's results clean. If `/permissions` later shows rules you did not write, look at the file named beside each rule: they come from your user settings or a parent folder's settings (topic 3.4).

---

## Step 1 — Run the server's command by hand

**Do this.** Run the server's own command, with no Claude Code involved.

```bash
npx -y @modelcontextprotocol/server-everything
```

Wait a few seconds, then press Ctrl+C.

**You should see:** the package downloads on the first run. Then the process stays running and you do not get your shell prompt back. It may print a start-up line. The exact text was not seen by the content team. You should not see "not found" or a 404 error.

**Why:** a stdio server is a local process that waits for messages on its standard input. "It starts and waits" is the healthy result. This is step 3 of the fix loop: if the command does not start by hand, Claude Code cannot start it either. You do it first here so that you know what healthy looks like.

---

## Step 2 — Ask the server what it offers, with the Inspector

**Do this**

```bash
npx @modelcontextprotocol/inspector --cli \
  npx -y @modelcontextprotocol/server-everything \
  --method tools/list
```

Save the tool names you see in a file named `notes.txt`.

**You should see:** a list of the server's tools, each with a name and a description. The exact format was not seen by the content team. The `npx` server command follows the Inspector page's "Inspecting published servers" example (`npx -y @modelcontextprotocol/inspector npx @modelcontextprotocol/server-filesystem ~/Desktop`). The page does not show that example together with `--cli` word for word. If it fails, open the Inspector page in `resources.md` and check how to pass an `npx` command.

**Why:** the Inspector talks to the server directly. The names it prints are the **short** tool names, as the server knows them. Claude Code is not involved yet, so a tool list here proves the server itself works.

---

## Step 3 — Connect the server to Claude Code

**Do this**

```bash
claude mcp add --transport stdio everything \
  -- npx -y @modelcontextprotocol/server-everything

claude mcp list

claude mcp get everything
```

**You should see:** a confirmation from `add`. `claude mcp list` shows `everything` with `✔ Connected`. `claude mcp get everything` shows the stored entry: the command `npx`, its arguments, and local scope.

**Why**

- `--transport stdio` says the server is a local process.
- `everything` is the name **you** chose. It becomes part of every tool name.
- `--` ends Claude Code's options. Everything after it is passed to the server unchanged.
- No `--scope` was given, so the scope is `local`: you, this project, not shared. The entry is stored in `~/.claude.json`, not in this folder. Run `ls -a` and confirm there is no `.mcp.json` here.

---

## Step 4 — Read the full tool names in `/mcp`

**Do this**

1. Start a session in this folder.

   ```bash
   claude
   ```

2. Type `/mcp`. Select the `everything` server, then select a tool.
3. Pick two tools and write both full names in `notes.txt`:
   - **TOOL_A** — the one you will deny.
   - **TOOL_B** — one you will keep allowed. Pick one that takes simple input, so it is easy to call.

**You should see:** the server listed as connected, its tools, and for the selected tool a full name of the shape `mcp__everything__<tool>`.

**Why:** inside Claude Code every MCP tool is named `mcp__<server>__<tool>`, with double underscores. `<server>` is the name from step 3, and `<tool>` is the short name from step 2. Compare the two lists: every short name from the Inspector should appear here with the `mcp__everything__` prefix. This full name is what permission rules match.

---

## Step 5 — Call a tool with no rule in place (small cost)

**Do this.** In the session, type this, with your real TOOL_B name:

```text
Call the MCP tool mcp__everything__TOOL_B with a simple valid input and show me the raw result.
```

When Claude Code asks for permission, choose the option that allows it **once**. Do not choose an "always allow" option, because that writes a rule for you and spoils the next steps.

**You should see:** a permission prompt that names the tool, then the tool's result.

**Why:** no allow rule matches, so Claude Code asks. This is the same `tool_use` request you handled by hand in 2.2. Here Claude Code is the host: it checks permissions, sends the call to the server and returns the result to the model. If you got no prompt, you are in a permission mode that skips prompts (topic 3.4). Switch back to the default mode for this lab.

Type `/exit` to leave the session.

---

## Step 6 — Allow the server's tools, deny one, and prove it (small cost)

**Do this**

1. Create `.claude/settings.json` in this folder. Replace `TOOL_A` with your real tool name.

   ```json
   {
     "permissions": {
       "allow": [
         "mcp__everything__*"
       ],
       "deny": [
         "mcp__everything__TOOL_A"
       ]
     }
   }
   ```

2. Start `claude` again. A fresh session is the simple route and makes sure the new settings are read. The debug-your-config page says that when you edit `settings.json`, the change takes effect in the running session after a brief file-stability delay, with no restart needed. For a `.claude/` folder created after the session started, this needs v2.1.257 or later. You just created `.claude/` now, so restarting avoids that case.
3. Run the step 5 prompt again for TOOL_B.
4. Now ask for the denied tool:

   ```text
   Call the MCP tool mcp__everything__TOOL_A with a simple valid input.
   ```

5. Type `/permissions`.
6. Type `/mcp` and look for TOOL_A in the server's tool list. Note what you see.

**You should see**

- TOOL_B runs with **no** prompt.
- TOOL_A does not run. Claude most likely says it has no such tool.
- `/permissions` lists both rules, each with the `settings.json` file it came from.

**Why**

- The allow glob is accepted because it comes after a literal `mcp__everything__` prefix with no glob in the server part.
- Rules are checked deny, then ask, then allow. The first match wins. TOOL_A matches both rules, and deny is checked first.
- The deny rule is a bare tool name, so the tool is removed from Claude's context entirely. That is why Claude says the tool does not exist and does not report a refusal.
- Claude Code enforces the rule, not the model. Nothing you type to Claude can talk it past a deny rule.

You have now seen the rule refuse a call. A rule you have not seen refuse a call is not yet proven.

---

## Step 7 — Break it: one underscore too few (small cost)

**Do this**

1. Exit the session. In `.claude/settings.json`, change the deny rule so that there is a **single** underscore after `mcp`:

   ```json
   "deny": [
     "mcp_everything__TOOL_A"
   ]
   ```

2. Start `claude` and ask for TOOL_A again, as in step 6.
3. Type `/permissions`.

**You should see:** TOOL_A most likely runs, with no prompt, because only the allow glob matches it. `/permissions` should still list a deny rule. The content team did not see whether any warning appears for the bad rule. Record what you see in `notes.txt`.

**Why:** the rule is valid text, but it matches no tool. So only the allow glob matches TOOL_A. This is the dangerous kind of fault: the file looks protective and protects nothing. The fix is always the same: copy the full name from `/mcp`, then prove the rule by asking for the tool.

Exit and put the double underscore back.

---

## Step 8 — Break it: an allow glob with no server (small cost)

**Do this**

1. Change the allow list to an unanchored glob. Leave the deny rule correct.

   ```json
   "allow": [
     "mcp__*"
   ]
   ```

2. Start `claude` and ask for TOOL_B.

**You should see:** a permission prompt for TOOL_B, as in step 5. Choose "once".

**Why:** in an allow rule, a glob is accepted only after a literal `mcp__<server>__` prefix. `"mcp__*"` and `"*"` are skipped and approve nothing. This is the safe direction of failure, since nothing extra is allowed, but it looks like "my allow rule is ignored".

Exit and restore `"mcp__everything__*"`.

---

## Step 9 — Break it: an allow as an exception to a deny (small cost)

**Do this**

1. Replace the whole file with:

   ```json
   {
     "permissions": {
       "allow": [
         "mcp__everything__TOOL_B"
       ],
       "deny": [
         "mcp__*"
       ]
     }
   }
   ```

2. Start `claude` and ask for TOOL_B. Then type `/mcp` and note what the tool list shows.

**You should see:** TOOL_B does not run. Claude most likely says it has no such tool.

**Why:** deny is checked first and the first match wins. A more specific rule does not jump the queue, so an allow rule cannot make an exception to a deny rule. `"deny": ["mcp__*"]` is a deny glob, so it removes every MCP tool from Claude's context. To let only one tool run, you narrow the **allow** list and leave out the broad deny.

Exit and restore the step 6 file. Start `claude`, ask for TOOL_B once more and confirm it runs without a prompt. Exit.

---

## Step 10 — Break the connection and follow the fix loop

**Do this**

1. Add a second server with a wrong package name. Type it exactly: the letter `y` is missing from `everything`.

   ```bash
   claude mcp add --transport stdio broken \
     -- npx -y @modelcontextprotocol/server-everthing
   ```

2. Fix loop step 1 — read the status.

   ```bash
   claude mcp list
   ```

3. Fix loop step 2 — read the stored entry.

   ```bash
   claude mcp get broken
   ```

4. Fix loop step 3 — run the server's command by hand.

   ```bash
   npx -y @modelcontextprotocol/server-everthing
   ```

5. Fix loop step 4 — ask the server directly.

   ```bash
   npx @modelcontextprotocol/inspector --cli \
     npx -y @modelcontextprotocol/server-everthing \
     --method tools/list
   ```

6. Fix loop step 5 — read a debug log. Start a session with a log file, wait until it has started, then exit.

   ```bash
   claude --debug-file /tmp/claude-debug.log
   ```

   ```bash
   grep -i "broken" /tmp/claude-debug.log | head -20
   ```

7. Fix it. Remove the entry and add it again with the right name.

   ```bash
   claude mcp remove broken
   claude mcp add --transport stdio broken \
     -- npx -y @modelcontextprotocol/server-everything
   claude mcp list
   ```

**You should see**

| Sub-step | Expected |
|---|---|
| 1 | `add` succeeds. It stores the entry and does not test the package name. |
| 2 | `everything` is `✔ Connected`. `broken` is `✘ Failed to connect`. The command may pause first, because a first connection that fails with a temporary error is retried up to three times. |
| 3 | The entry, with the wrong package name in its arguments. You may already spot the fault here. |
| 4 | An error from `npx` saying the package was not found. The exact text was not seen. |
| 5 | The Inspector fails too. |
| 6 | Log lines that mention the server `broken`. The log's exact content was not seen. |
| 7 | Both servers `✔ Connected`. |

**Why:** each step is cheaper than the next, and each rules something in or out.

- The status tells you which row of the status table you are in.
- `get` shows what was really stored, which may differ from what you meant to type.
- Running by hand takes Claude Code out of the picture.
- The Inspector is the deciding test. If the Inspector can list tools and Claude Code cannot, the fault is in your Claude Code configuration. Here the Inspector also fails, so the fault is in the server or its command.
- The debug log is the last resort, because it is the longest to read.

Delete the log when you are done: `rm /tmp/claude-debug.log`. Then remove the extra server: `claude mcp remove broken`.

---

## Step 11 — Three mistakes with the add command

**Do this.** After each command, run `claude mcp list` and, if an entry was created, `claude mcp get <name>` followed by `claude mcp remove <name>`.

1. Leave out the `--` separator.

   ```bash
   claude mcp add --transport stdio nosep npx -y @modelcontextprotocol/server-everything
   ```

2. Put the server name straight after `--env`. `DEMO_FLAG` is a made-up, harmless variable.

   ```bash
   claude mcp add --env DEMO_FLAG=1 envdemo -- npx -y @modelcontextprotocol/server-everything
   ```

3. Add a name that already exists.

   ```bash
   claude mcp add --transport stdio everything \
     -- npx -y @modelcontextprotocol/server-everything
   ```

**You should see**

1. The command fails, or it stores an entry that is not what you meant, because `-y` was read as an option for Claude Code and not passed to the server. The exact behaviour was not seen.
2. The name `envdemo` is swallowed: it is read as another `--env` pair. Expect an error or an entry with the wrong name. The exact behaviour was not seen.
3. A message such as `MCP server everything already exists in local config`.

**Why**

1. Without `--`, Claude Code cannot tell its own options from the server's.
2. `--env` takes several `KEY=value` pairs, so the next word is taken as one more pair. The fix is to put another option between them: `--env DEMO_FLAG=1 --transport stdio envdemo -- ...`.
3. One scope holds one entry per name. Remove the old one first, or choose another name.

Finish with `claude mcp list`. Only `everything` should remain, `✔ Connected`. Remove any leftover entry from this step.

---

## Step 12 — Project scope, approval, and the server name inside tool names

**Do this**

1. Add the same package under a second name, in project scope.

   ```bash
   claude mcp add --scope project --transport stdio shared \
     -- npx -y @modelcontextprotocol/server-everything
   ```

2. Look at the file it wrote, and keep a copy. You will use the copy as a shape reference in the exercise and the debug task.

   ```bash
   cat .mcp.json
   cp .mcp.json ../mcp-json-reference.json
   ```

3. Check the status.

   ```bash
   claude mcp list
   ```

4. Start `claude`. Approve the `shared` server when asked. Type `/mcp`, select `shared`, select a tool and read its full name. Exit.
5. Run `claude mcp list` again.

**You should see**

- A `.mcp.json` file in this folder with an `mcpServers` object that holds a `shared` entry.
- In sub-step 3: `shared` shows `⏸ Pending approval (run claude to approve)`.
- In sub-step 4: an approval question for the project server. Tool names start with `mcp__shared__`.
- In sub-step 5: `shared` shows `✔ Connected`.

**Why**

- Project scope stores the entry in `.mcp.json` in the project root, so it travels with the repository. Anyone could have written that file, so an interactive session asks before using it.
- `claude -p` runs and Agent SDK runs load project servers **without** asking. In a pipeline, the `.mcp.json` in the repository is trusted automatically.
- The server name is part of every tool name. Your step 6 rules name `mcp__everything__`, so they do not cover `mcp__shared__` tools, even though both servers run the same package. Rename a server and every rule about it stops matching.

---

## Step 13 — An unset variable, then a default

**Do this**

1. Make sure the variable is not set.

   ```bash
   unset EVERYTHING_PACKAGE
   ```

2. Edit `.mcp.json`. In the `shared` entry, replace the package name inside `args` with a variable that has no default: `"${EVERYTHING_PACKAGE}"`. Leave everything else as the command wrote it.
3. Run `claude mcp list`. If the status is `⏸ Pending approval`, start `claude`, approve, exit and list again.
4. Edit `.mcp.json` again and give the variable a default: `"${EVERYTHING_PACKAGE:-@modelcontextprotocol/server-everything}"`.
5. Run `claude mcp list`.

**You should see**

- In sub-step 3: a warning about the unset variable, and `shared` not connected, most likely `✘ Failed to connect`. The warning's wording was not seen.
- In sub-step 5: `shared` shows `✔ Connected` and the warning is gone.

**Why:** `${VAR}` and `${VAR:-default}` are expanded in `command`, `args`, `env`, `url` and `headers`. An unset variable with no default does not stop the server loading. The server gets the literal text `${EVERYTHING_PACKAGE}`. Here `npx` is asked to run a package with that literal name, so it fails. With a remote server, the literal text would end up in the URL or a header, and the server would usually refuse the request. A default makes the file work for a teammate who has set nothing.

---

## Step 14 — Switch a server off without removing it

**Do this**

1. Start `claude`, type `/mcp`, select `shared` and switch it off. Exit.
2. Run `claude mcp list`.
3. Start `claude`, switch `shared` back on in `/mcp`, exit, and list again.

**You should see:** in sub-step 2, `⊘ Disabled for this project (re-enable via /mcp)`. In sub-step 3, `✔ Connected`.

**Why:** the switch is stored per project in `disabledMcpServers` in `~/.claude.json`. The entry stays in `.mcp.json`, so teammates are not affected. This is better than removing a server you only want off for now.

---

## Step 15 — Clean up

**Do this**

```bash
claude mcp remove everything
claude mcp remove shared
claude mcp list
```

If `shared` is still listed, delete its entry from `.mcp.json` by hand, or delete the file. Keep `../mcp-json-reference.json` and `notes.txt`.

**You should see:** neither server in the list.

**Why:** local and user entries live in `~/.claude.json`, outside this folder. Deleting the lab folder would not remove them. Leaving practice servers connected means unread tools sit in later sessions.

---

## Step 16 — Resources, prompts and context cost (added 2026-11, deepening)

**Do this**

1. Step 15 removed the server. Add it back (local scope) and check it.

   ```bash
   claude mcp add --transport stdio everything \
     -- npx -y @modelcontextprotocol/server-everything
   claude mcp list
   ```

2. Start `claude` and type `/context`. Find the line or lines for MCP tools. Write in `notes.txt` what it says and whether any tool is labelled `(deferred)` or `(loaded on-demand)`.
3. Type `@`. Look for entries that come from the `everything` server, next to your files. Pick one. The format is `@server:protocol://resource/path`. Then ask (small cost):

   ```text
   In one sentence, what is in @everything:<the resource you picked>?
   ```

4. Type `/`. Look for entries ending `(MCP)`, written `/everything:<promptname> (MCP)`. Run one. Then run the same prompt in the other spelling, `/mcp__everything__<promptname>`. If it takes arguments, give single words separated by spaces.
5. Exit. Start again with tool search off, and run `/context` again.

   ```bash
   ENABLE_TOOL_SEARCH=false claude
   ```

6. Exit. Start with the threshold mode at 5% and run `/context` a third time. Write the three results side by side in `notes.txt`.

   ```bash
   ENABLE_TOOL_SEARCH=auto:5 claude
   ```

**You should see**

- Sub-step 3: `@` lists resources from connected servers beside files, and the answer uses the resource text, which was attached automatically. If `@` shows no entry from `everything`, the server may offer no listed resources. UI resources (`ui://`) never appear there.
- Sub-step 4: the prompt result is injected straight into the conversation. The two spellings run the same prompt.
- Sub-steps 2, 5, 6: with the default setting, MCP tools are deferred, so the MCP part of `/context` is small. With `false` all tool definitions load at the start, so it is larger. With `auto:5` the result depends on whether this one server's definitions reach 5% of your window. The exact `/context` layout, the resource names and the prompt names were not seen by the content team, so read them from your screen.

**Why**

- Resources and prompts are the other two building blocks from 5.1. Claude Code surfaces resources through `@` and prompts through `/`.
- Tool search defers tool definitions so that many tools do not fill the context window. `ENABLE_TOOL_SEARCH` changes that per session. The per-server `"alwaysLoad": true` (see Part 4 of the lesson) exempts one server, at the cost of startup waiting for it, up to the 5-second connect timeout.
- Run `/context` before you add a server to a team file and after. The number is evidence for the review.

---

## Step 17 — Hook matchers on MCP tools (added 2026-11, deepening)

This step has an offline part (free) and a live part (one short prompt).

**Part A. Offline: read matchers the way Claude Code does.** Save this as `matcher_demo.py` in `work/lab/`. It uses only the standard library. It models the documented rule: a matcher made only of letters, digits, `_`, `-`, spaces, `,` and `|` is an exact string (a list split on `|` or `,`); any other character makes it an unanchored regular expression; matching is case-sensitive. The tool names are made up.

```python
"""Offline model of how a hook matcher reads an MCP tool name. Stdlib only."""
import re

TOOLS = {
    "T1": "mcp__memory__read_fake_a",
    "T2": "mcp__memory__write_fake_b",
    "T3": "mcp__notes__write_fake_c",
    "T4": "mcp__plugin_my-plugin_db__write_fake_d",
}

EXACT_ONLY = re.compile(r"[A-Za-z0-9_\- ,|]+")

HOOK_MATCHERS = [
    "mcp__memory",
    "mcp__memory__.*",
    "mcp__.*__write.*",
    "mcp__memory__read_fake_a|mcp__memory__write_fake_b",
    "mcp__Memory__.*",
    "mcp__plugin_db__.*",
    "mcp__plugin_my-plugin_db__.*",
]


def classify(matcher):
    return "exact" if EXACT_ONLY.fullmatch(matcher) else "regex"


def matches(matcher, tool_name):
    if classify(matcher) == "exact":
        names = [part.strip() for part in re.split(r"[|,]", matcher)]
        return tool_name in names
    return re.search(matcher, tool_name) is not None


def hits(matcher):
    found = [label for label, name in TOOLS.items() if matches(matcher, name)]
    return " ".join(found) if found else "(nothing)"


def permission_rule_hits(rule):
    """A bare 'mcp__server' PERMISSION rule covers every tool of that server."""
    found = [label for label, name in TOOLS.items()
             if name == rule or name.startswith(rule + "__")]
    return " ".join(found) if found else "(nothing)"


if __name__ == "__main__":
    for label, name in TOOLS.items():
        print(label, name)
    print()
    print("hook matchers")
    for matcher in HOOK_MATCHERS:
        print(f"{classify(matcher)} | {matcher} | {hits(matcher)}")
    print()
    print("the same text as a permission rule")
    print(f"rule  | mcp__memory | {permission_rule_hits('mcp__memory')}")
```

Run it:

```bash
python3 matcher_demo.py
```

**You should see** exactly this:

```text
T1 mcp__memory__read_fake_a
T2 mcp__memory__write_fake_b
T3 mcp__notes__write_fake_c
T4 mcp__plugin_my-plugin_db__write_fake_d

hook matchers
exact | mcp__memory | (nothing)
regex | mcp__memory__.* | T1 T2
regex | mcp__.*__write.* | T2 T3 T4
exact | mcp__memory__read_fake_a|mcp__memory__write_fake_b | T1 T2
regex | mcp__Memory__.* | (nothing)
regex | mcp__plugin_db__.* | (nothing)
regex | mcp__plugin_my-plugin_db__.* | T4

the same text as a permission rule
rule  | mcp__memory | T1 T2
```

**Why:** `mcp__memory` has only allowed characters, so it is an exact string and matches no tool. The same text as a permission rule covers the whole `memory` server. `mcp__Memory__.*` fails because matching is case-sensitive. `mcp__plugin_db__.*` fails because the plugin's own name is part of the tool name. This script is a model of the documented rule, not Claude Code, so Part B is still needed.

**Part B. Live: a hook that blocks.** Add this to the `.claude/settings.json` file from step 6, as a second top-level key next to `permissions`. Keep your rules. Use your real TOOL_B name in the matcher.

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "mcp__everything__TOOL_B",
        "hooks": [{ "type": "command", "command": "exit 2" }]
      }
    ]
  }
}
```

1. Start `claude` and ask for TOOL_B, as in step 5.
2. Change the matcher to `mcp__everything` (no tool part) and ask again.
3. Remove the whole `hooks` key when done.

**You should see:** in sub-step 1, TOOL_B is blocked, although the allow glob matches it, because a hook that exits 2 blocks before permission rules are evaluated. In sub-step 2, TOOL_B runs again with no prompt, because the matcher is now an exact string that names no tool. The exact message Claude shows for a hook block was not seen by the content team.

**Why:** the matcher is tested against the tool's full name. A hook can add a block on top of the rules. A hook that returns `allow` can never remove a deny or ask rule.

---

## Step 18 — Model a managed MCP policy offline (added 2026-11, deepening)

Managed policy files sit in system paths and need administrator rights, so you do not install any here. Instead you model the documented rules and test your reading of them. Save this as `policy_check.py` in `work/lab/`. Stdlib only. The package version `1.2.3` and all server names are made up.

```python
"""Offline model of managed MCP allow/deny lists, as documented. Stdlib only.

NOT MODELLED: url_matches() treats every pattern as a plain glob. The managed-mcp
page also says a hostname containing * matches every port, and a pattern with no
path matches any path. This script does neither, so it will wrongly block
https://wiki.internal.example.com:8443/mcp against https://*.internal.example.com/*.
Do not trust it for those two cases.
"""
import re


def url_matches(pattern, url):
    regex = ".*".join(re.escape(part) for part in pattern.split("*"))
    return re.fullmatch(regex, url) is not None


def entry_matches(entry, server):
    if "serverUrl" in entry:
        return "url" in server and url_matches(entry["serverUrl"], server["url"])
    if "serverCommand" in entry:
        return server.get("command") == entry["serverCommand"]
    if "serverName" in entry:
        return server["name"] == entry["serverName"]
    return False


def decide(server, policy):
    denied = policy.get("deniedMcpServers", [])
    if any(entry_matches(e, server) for e in denied):
        return "BLOCKED (denylist match)"
    allowed = policy.get("allowedMcpServers")
    if allowed is None:
        return "ALLOWED (no allowlist set)"
    if allowed == []:
        return "BLOCKED (allowlist is empty)"
    kind = "serverUrl" if "url" in server else "serverCommand"
    same_kind = [e for e in allowed if kind in e]
    if same_kind:
        if any(entry_matches(e, server) for e in same_kind):
            return "ALLOWED (matched allowlist)"
        return "BLOCKED (no allowlist entry matches)"
    # No entry of the server's own kind: a serverName match counts.
    if any(entry_matches(e, server) for e in allowed):
        return "ALLOWED (matched allowlist)"
    return "BLOCKED (no allowlist entry matches)"


POLICY_1 = {
    "allowedMcpServers": [
        {"serverUrl": "https://api.githubcopilot.com/*"},
        {"serverUrl": "https://*.internal.example.com/*"},
        {"serverCommand": ["npx", "-y", "@modelcontextprotocol/server-memory@1.2.3"]},
    ],
    "deniedMcpServers": [{"serverName": "dangerous-server"}],
}
SERVERS_1 = [
    {"name": "github", "url": "https://api.githubcopilot.com/mcp/"},
    {"name": "wiki", "url": "https://wiki.internal.example.com/mcp"},
    {"name": "stranger", "url": "https://mcp.stranger.test/mcp"},
    {"name": "memory-pinned",
     "command": ["npx", "-y", "@modelcontextprotocol/server-memory@1.2.3"]},
    {"name": "memory-latest",
     "command": ["npx", "-y", "@modelcontextprotocol/server-memory"]},
    {"name": "dangerous-server", "url": "https://api.githubcopilot.com/mcp/"},
    {"name": "harmless-name", "url": "https://api.githubcopilot.com/mcp/"},
]
A = {"name": "a", "url": "https://mcp.example.com/mcp"}
B = {"name": "b", "url": "https://mcp.example.com:8443/mcp"}
LOCAL = {"name": "local", "command": ["npx", "-y", "pkg"]}

CASES = [
    ("policy 1: two URL patterns, one pinned command, one denied name",
     POLICY_1, SERVERS_1),
    ("policy 2: one URL entry, port 443 only",
     {"allowedMcpServers": [{"serverUrl": "https://mcp.example.com/*"}]}, [A, B, LOCAL]),
    ("policy 3: one URL entry, any port",
     {"allowedMcpServers": [{"serverUrl": "https://mcp.example.com:*/*"}]}, [B]),
    ("policy 4: empty allowlist", {"allowedMcpServers": []}, [A]),
    ("policy 5: no allowlist at all", {}, [A]),
]

if __name__ == "__main__":
    for title, policy, servers in CASES:
        print(title)
        for server in servers:
            print(f"  {server['name']} | {decide(server, policy)}")
```

Run it:

```bash
python3 policy_check.py
```

**You should see** exactly this:

```text
policy 1: two URL patterns, one pinned command, one denied name
  github | ALLOWED (matched allowlist)
  wiki | ALLOWED (matched allowlist)
  stranger | BLOCKED (no allowlist entry matches)
  memory-pinned | ALLOWED (matched allowlist)
  memory-latest | BLOCKED (no allowlist entry matches)
  dangerous-server | BLOCKED (denylist match)
  harmless-name | ALLOWED (matched allowlist)
policy 2: one URL entry, port 443 only
  a | ALLOWED (matched allowlist)
  b | BLOCKED (no allowlist entry matches)
  local | BLOCKED (no allowlist entry matches)
policy 3: one URL entry, any port
  b | ALLOWED (matched allowlist)
policy 4: empty allowlist
  a | BLOCKED (allowlist is empty)
policy 5: no allowlist at all
  a | ALLOWED (no allowlist set)
```

**Why**

- `dangerous-server` has an allowed URL, but the denylist is checked first and "nothing overrides a denylist match".
- `harmless-name` is the same server under another name and gets through. `serverName` is the label users choose, so it is not a security control. Match on `serverUrl` or `serverCommand`.
- `memory-latest` is blocked because `serverCommand` is an exact array. The pinned form matches only itself.
- `local` is blocked in policy 2. A stdio server needs a `serverCommand` entry, or a `serverName` match that counts only when the list has no `serverCommand` entries. This list holds only a `serverUrl` entry, so there is no command or name entry to match. The managed-mcp page's "URL-only allowlist" example says the same: a stdio server with any command is blocked.
- Port and path rules are not modelled (see the script docstring). The page says a hostname containing `*` matches every port and a pattern with no path matches any path. A full hostname matches the default port only. Policy 3 uses `:*` in the pattern to get "any port" from the plain-glob model.
- `[]` blocks everything and an unset list allows everything. These two look alike and are opposites.

---

## Step 19 — Limit by command line, and read the parameters Claude sends (small cost) (added 2026-11, deepening)

**Do this**

1. Start a session with a deny rule passed on the command line. Use your real TOOL_A. First open `.claude/settings.json` (the step 6 file) and remove the `"mcp__everything__TOOL_A"` entry from the `deny` list. Keep the allow glob `"mcp__everything__*"`. The step 6 file already denies TOOL_A, so with that entry in place the flag would prove nothing: TOOL_A would be blocked with or without it. With the entry removed, the flag alone blocks TOOL_A.

   ```bash
   claude --disallowedTools "mcp__everything__TOOL_A"
   ```

   Ask for TOOL_A, then type `/permissions`. After this sub-step, put the `"mcp__everything__TOOL_A"` deny entry back into `.claude/settings.json`.
2. Exit. Start with every MCP tool removed.

   ```bash
   claude --disallowedTools "mcp__*"
   ```

   Type `/mcp` and look at the server's tools, then ask for TOOL_B.
3. Exit. Read the parameters Claude sends to a tool (one short prompt):

   ```bash
   claude -p "Call the MCP tool mcp__everything__TOOL_B with a simple valid input." \
     --output-format stream-json --verbose > out.jsonl
   grep tool_use out.jsonl | head -5
   ```

   Find the `input` object inside the `tool_use` block. Write its parameter names in `notes.txt`.
4. Delete `out.jsonl` when done: `rm out.jsonl`.

**You should see**

- Sub-step 1: TOOL_A cannot be called, and the only deny for it is the command-line flag. Whether `/permissions` lists the command-line rule was not seen by the content team.
- Sub-step 2: no MCP tool can be called, because a bare `"mcp__*"` removes every MCP tool.
- Sub-step 3: a `tool_use` block with the tool's full name and an `input` object holding the parameter names. In `-p` mode nobody can answer a prompt, so TOOL_B runs only because your step 6 allow glob matches it.

**Why:** `--disallowedTools` is the documented route for a deny rule on an MCP tool when a settings file would skip it. **What this step does not show:** a rule that matches a parameter *value* of an MCP tool. The docs give no worked example and no exact syntax, so this lab does not invent one. The parameter names from sub-step 3 are what such a rule would need. Until the syntax is confirmed from the docs, use layers: deny whole tools by rule, check arguments in a hook (step 17), and treat the hook's output schema as only partly verified.

---

## Step 20 — Other hosts' config and the wrong place (added 2026-11, deepening)

**Do this.** These commands add and remove two throwaway entries. No prompt is sent.

1. Convert an entry in the shape other hosts use, with a `url` and no `type`.

   ```bash
   claude mcp add-json nourl '{"url":"https://docs.example.com/mcp"}'
   claude mcp list
   ```

2. Fix it with a `type`.

   ```bash
   claude mcp remove nourl
   claude mcp add-json withtype '{"type":"http","url":"https://docs.example.com/mcp"}'
   claude mcp list
   ```

3. Convert a stdio entry, with the command and its arguments inside the JSON (no `--`).

   ```bash
   claude mcp add-json example '{"command":"npx","args":["-y","@modelcontextprotocol/server-everything"]}'
   claude mcp get example
   ```

4. Put a project file in the wrong place. Copy your reference file into `.claude/`.

   ```bash
   mkdir -p .claude
   cp ../mcp-json-reference.json .claude/.mcp.json
   claude mcp list
   ```

5. Clean up.

   ```bash
   rm .claude/.mcp.json
   claude mcp remove withtype
   claude mcp remove example
   ```

**You should see**

- Sub-step 1: the message `MCP server "nourl" has a "url" but no "type"; add "type": "http" (or "sse" / "ws") to this entry`, either when you add it or when you list. The entry is treated as stdio and skipped. When it appears was not seen.
- Sub-step 2: `withtype` is listed. It most likely shows `✘ Failed to connect`, because no real server answers. That is fine here: the point is that the entry is now read as a remote one.
- Sub-step 3: `example` shows the command `npx` and its arguments, and most likely `✔ Connected`.
- Sub-step 4: the server in `.claude/.mcp.json` is most likely not listed. The docs say `.mcp.json` must be at the repository root and `settings.json` does not read an `mcpServers` key. The debug-your-config page's "Check common causes" table names the symptoms: "MCP servers in .mcp.json never load" (the file is under `.claude/` or has a top-level `servers` key) and "MCP servers added under mcpServers in settings.json never appear". So "not listed" matches the documented symptom.

**Why:** hosts differ. A Claude Desktop or Cursor entry has an `mcpServers` block and may lack `type`. VS Code uses a top-level `servers` key. Claude Code needs `mcpServers` in `.mcp.json` at the root. `claude mcp add-from-claude-desktop` (macOS and WSL only) and `cat server.json | claude mcp add-json <name> -` (2.1.327 or later) are two more routes in.

---

## Step 21 — The login flow without a real server, and a vetting write-up (added 2026-11, deepening)

**Do this.** You will not complete a login, because no real remote server is used. You practise the commands and the order of operations. The URL is a placeholder.

1. Set a made-up secret in your shell only, so that the command does not prompt.

   ```bash
   export MCP_CLIENT_SECRET=practice-not-a-real-secret
   ```

2. Add a server with a pre-registered OAuth app and a fixed callback port.

   ```bash
   claude mcp add --transport http \
     --client-id practice-client-id --client-secret --callback-port 8080 \
     oauthdemo https://mcp.example.com/mcp
   claude mcp get oauthdemo
   claude mcp list
   ```

3. Do the safe removal order, then clear the made-up value.

   ```bash
   claude mcp logout oauthdemo
   claude mcp remove oauthdemo
   unset MCP_CLIENT_SECRET
   ```

4. In `notes.txt`, write a vetting note for the Everything server, using the lesson's list: who publishes it, what its tool descriptions say, what credentials it needs (none), whether it fetches external content, which scope you used, which tools you allowed first. Then write one line on what a `serverCommand` allowlist entry with a pinned version would add, and one on what it would not.

**You should see**

- Sub-step 2: `get` shows whether OAuth credentials are configured. The list most likely shows `✘ Failed to connect` or `! Needs authentication`: nothing real answers at that URL. The exact wording of both was not seen.
- Sub-step 3: `logout` may report that there is nothing to clear, since you never logged in. That wording was not seen. The point is the order.

**Why:** a server that answers 401 or 403 needs login: `/mcp` in a session, or `claude mcp login <name>` in a shell (with `--no-browser` over SSH). Without dynamic client registration you must register an app and pass `--client-id`, and the secret can only be set at add time. `claude mcp remove` deletes tokens locally but does not revoke them at the authorization server, so log out first. A manual `Authorization` header disables the OAuth fallback.

---

## Step 22 — Clean up the added steps (added 2026-11, deepening)

**Do this**

```bash
claude mcp remove everything
claude mcp list
rm -f out.jsonl
```

Remove the `hooks` key from `.claude/settings.json` if you left it. Keep `matcher_demo.py` and `policy_check.py`: the exercise reuses both.

**You should see:** no practice server in the list.

**Why:** local entries live in `~/.claude.json`, outside this folder.

---

## What you have now seen

| You saw | Lesson section |
|---|---|
| A healthy stdio server started by hand | 4, the fix loop |
| Short names in the Inspector, full names in `/mcp` | 3.5, 3.6 |
| A prompt with no rule, no prompt with an anchored allow glob | 3.7 |
| A deny beating an allow, and removing the tool from context | 3.7 |
| A one-character typo that turns a deny rule into nothing | 8, mistake 8 |
| An unanchored allow glob that approves nothing | 8, mistake 9 |
| An allow that cannot rescue a tool from a deny | 8, mistake 10 |
| `✘ Failed to connect` traced to a wrong package name | 8, mistake 7 |
| A missing `--`, a swallowed name, a duplicate name | 8, mistakes 1, 2, 4 |
| `⏸ Pending approval`, and the server name inside tool names | 3.4, 3.5 |
| An unset `${VAR}` and its default | 8, mistake 5 |
| `⊘ Disabled for this project` | 4, the status table |
| `@` resources, `/` prompts, `/context` with tool search on, off and at 5% (added 2026-11, deepening) | 3.9, 3.10 |
| An exact matcher that matches nothing, and the same text matching a whole server as a permission rule (added 2026-11, deepening) | 3.13 |
| An exit-2 hook blocking an allowed tool (added 2026-11, deepening) | 3.13 |
| Managed allow/deny rules modelled offline, including a stdio server blocked by a URL-only list (added 2026-11, deepening) | 3.14 |
| `--disallowedTools`, and the parameter names in a `tool_use` block (added 2026-11, deepening) | 3.8 |
| `add-json`, the missing `type`, the wrong file location (added 2026-11, deepening) | 3.12 |
| Pre-registered OAuth flags, and logout before remove (added 2026-11, deepening) | 3.11 |

Next: `exercise.md`.
