# CODE_CHECK

## 1. Summary

- Folders reported: 100
- Samples found: 1597
- Ran: 1038
- Passed: 1001
- Failed: 35
- Syntax-only: 383
- Skipped: 178
- Folders with at least one failure: 24
- Failure rows listed in section 2: 37

Totals are summed from the per-folder counts as the runners reported them. Counts do not always add up, because runners classified fragments and overlapping rows differently.

**Not executed.** Code that needs the live Claude API, cloud accounts, Docker or Claude Code was NOT executed. It was only syntax-checked (py_compile) and import-checked.

**Runner caveat.** The runner was a small model (Haiku). A reported failure may be the runner's mistake and needs a human or stronger-model look before the lesson is changed.

## 2. Failures (sorted by module)

| Folder | File | Where | Error | Likely cause |
|---|---|---|---|---|
| 01-foundations/1.5-calling-http-apis | lab.md Step 1 (ticket_client.py) | line 35, print of r.elapsed.total_seconds() | RuntimeError: '.elapsed' may only be accessed after the response has been read or closed | Installed httpx 0.29.0, lab pins 0.28.1; elapsed set only when stream closes. Not verified under 0.28.1 |
| 01-foundations/1.5-calling-http-apis | lesson.md section 6 (TESTING transport snippet, as printed) | line 6, os.environ.get | NameError: name 'os' is not defined | Printed snippet omits import os and import httpx; runs cleanly with both added |
| 01-foundations/1.5-calling-http-apis | exercise.md check_client.py against reference stock_client.py (solution.md A.1) | stock_client.py line 78, _trace reads response.elapsed | 23 of 55 checks passed; 32 FAIL lines, RuntimeError on .elapsed | Same elapsed access under httpx 0.29.0; copy without it passes 45 of 45 (not counted) |
| 01-foundations/1.5-calling-http-apis | solution.md A.1 stock_client.py run as a script | stock_client.py line 78 via _send line 116 | RuntimeError: '.elapsed' may only be accessed after the response has been read or closed | Same elapsed access under httpx 0.29.0 |
| 01-foundations/1.5-calling-http-apis | solution.md A.2 test_stock_client.py (pytest -q) | test_success_returns_the_decoded_body and test_503_is_may_retry_and_reads_retry_after | 2 failed, 2 passed; RuntimeError on .elapsed | Same elapsed access under httpx 0.29.0; timeout and bad-input tests pass |
| 01-foundations/module-lab | solution.md section 3, test_contract.py as printed | test_every_case_gives_the_expected_kind, line 7 of printed block | TypeError: cannot unpack non-iterable ellipsis object | Printed block has placeholder CASES = [...] to be replaced with table from starter.md A3; with it pasted, 23 of 23 pass |
| 02-claude-api/2.5-streaming | lesson.md section 6 async block as printed (fragment) | line 5 of extracted block (py_compile) | SyntaxError: 'async with' outside async function | Block printed without its async def wrapper; wrapped version compiles |
| 02-claude-api/2.6-prompt-caching-and-token-counting | lesson.md Part 2 cost function (standalone) | lesson_part2_standalone.py line 23 | NameError: name 'MODEL' is not defined | Block uses MODEL defined in Part 1 and lab common.py but not in the block; with MODEL added the assert passes |
| 05-mcp/5.3-build-mcp-server | exercise.md check_api.py, Check 1 | check 2b, 'server.py has no print(' | FAIL 2b server.py has no print( (19 of 20 checks PASS) | False positive: solution server.py line 12 comment mentions print(); no print() call exists |
| 05-mcp/5.8-advanced-mcp-protocol | debug.md debug_server.py (as written) | stdio run: repro.py stdio; also HTTP run | Stray print() to stdout; tool then fails with NameError: name 'ctx' is not defined | Module-level print() corrupts stdio channel. Symptom 1 ('fails while connecting') did not occur on mcp 2.3.0; wording needs correcting |
| 05-mcp/5.8-advanced-mcp-protocol | solution.md Part 1 triage_server.py (via exercise.md check_exercise.py) | check 'no print( in triage_server.py' (stdio and http runs) | FAIL no print( in triage_server.py; 1 failure, other 18 PASS | Line 15 comment contains 'print('; solution breaks its own R3 rule as written |
| 05-mcp/module-lab | solution.md section 2: test_http_auth.py | test_no_token_is_refused and test_wrong_token_is_refused | assert 404 == 401 at test_http_auth.py:55 and :60; 2 of 3 HTTP tests fail | Another process (PID 19381) already listening on 127.0.0.1:8000; environment conflict. On port 8765 all 3 pass |
| 06-agent-sdk/6.7-managed-agents-and-surfaces | debug.md broken triage client (debug_broken.py) | client.beta.agents.create, line 11, run with real anthropic SDK | TypeError: Could not resolve authentication method (exit 1) | No ANTHROPIC_API_KEY set, so SDK fails locally before the 400 debug.md describes. Symptoms reproduced under a mock harness |
| 06-agent-sdk/module-lab | starter.md Part A: tests_free.py | clean tree: run before make_data.py, import of grader (line 6) | FileNotFoundError: private/expected.json raised from grader.py line 6 | grader.py reads private/expected.json at import; tests_free.py imports grader before make_data.build() runs. Passes after make_data.py |
| 08-context-memory-rag/8.1-context-engineering | debug.md docs_agent.py + check_debug.py (as written) | python check_debug.py, labels S1, S2, S3 (four FAIL lines) | FAIL S1 compaction timing; FAIL S2 run finishes (CRASH: Simulated 400 prompt is too long); FAIL S3 scripted answer and real summary | Intended bugs reproduced as described (Faults 1 to 3). With solution.md fixes in a copy, all four labels PASS |
| 08-context-memory-rag/8.1-context-engineering | debug.md notes_debug.py + check_notes_debug.py (as written) | label 'only passes may change' | FAIL only passes may change (entry 0 description and steps overwritten) | Intended Fault 4: update_feature accepts any key. With solution.md fix both labels PASS |
| 08-context-memory-rag/8.6-rag-evaluation | lesson.md section 6 (ragas_lesson.py) | py_compile, line 9: result = await scorer.ascore( | SyntaxError: 'await' outside function | Top-level await in a plain script; needs async def + asyncio.run or sync scorer.score. ragas and openai not installed |
| 08-context-memory-rag/8.6-rag-evaluation | cheatsheet.md Ragas snippet (cheatsheet_ragas.py) | py_compile, line 4 | SyntaxError: 'await' outside function | Same top-level await problem; snippet is also a sketch with placeholders |
| 08-context-memory-rag/8.6-rag-evaluation | resources.md section B Ragas Faithfulness (ragas_resources.py) | py_compile, line 13 | SyntaxError: 'await' outside function | Verbatim docs example with top-level await; needs async context |
| 10-guardrails-and-security/10.3-least-privilege-permissions | debug/test_part_b.py (solution.md Part D test) against original part_b.py | line 7, assert len(set(h)) == 2 | AssertionError: both servers share one credential | Intended failure: original build_servers() gives both servers WRITER_TOKEN. Test PASSES against fixed copy |
| 10-guardrails-and-security/10.4-docker-basics | debug.md Setup tally.py, broken version | python tally.py in work copy | read notes: FAILED (FileNotFoundError) (exit 0) | Script hard-codes /data/notes.txt, which exists only inside the container; environment limit, not a text bug. Redirected copy prints words: 9 |
| 10-guardrails-and-security/10.5-sandboxing | lab.md Step 1 workspace/agent.py | perl alarm 60 .venv/bin/python workspace/agent.py workspace secrets.txt http://127.0.0.1:8000/ | BLOCKED attack step 2: HTTP Error 405: Method Not Allowed | Port 8000 held by unrelated process (PID 19381). On free port 8765 all 3 lines ALLOWED. Environment issue |
| 10-guardrails-and-security/10.5-sandboxing | lab.md Step 1 listener.py | python listener.py | OSError: [Errno 48] Address already in use (port 8000) | Same port 8000 conflict; copy on 8765 works |
| 10-guardrails-and-security/10.5-sandboxing | lesson.md Part 1 workspace/agent.py | python workspace/agent.py workspace secrets.txt http://127.0.0.1:8000/ | BLOCKED attack step 2: HTTP Error 405: Method Not Allowed | Same port 8000 conflict; passes on port 8765 |
| 10-guardrails-and-security/module-lab | sandbox/listener.py (starter.md Part D, line 382; port 8000 at line 22) | python listener.py from the sandbox folder | OSError: [Errno 48] Address already in use | Environment: another local process (PID 19381) on 127.0.0.1:8000. Scratch copy on a free port gave expected output |
| 11-cost-and-performance/11.1-measuring-cost-and-latency | debug_fixed.py (debug.md code with solution.md fixes applied) | summary line for standup after the three fixes | Actual cost median $0.005630; docs expect $0.005530 (exit 0, no exception) | RECORDED trial 1 step 3 costs $0.001290 but docs assume $0.001190; expected text or RECORDED data is wrong |
| 11-cost-and-performance/11.2-model-selection | debug.md compare.py (broken, as written), offline mock SDK | row 8, compare.py line 52 run_model -> line 37 client.messages.create | anthropic.APIStatusError: Error code: 400 - MOCK: temperature rejected | temperature=0 sent on every request; failure as designed, reproduced only against the mock, not confirmed on live API |
| 13-cicd-and-deployment/13.7-deploy-agent-service | debug.md debug_broken/server.py (unchanged) | python server.py, line 30 HTTPServer((127.0.0.1, 8000), Handler) | OSError: [Errno 48] Address already in use (port 8000 held by PIDs 19381, 65272) | Environment port conflict, not a code bug; symptoms reproduced on a port-swapped copy |
| 13-cicd-and-deployment/13.8-production-monitoring | lab.md Section 1 step 3 / agent_service.py | port 8000 as written | start_http_server(8000) bind failure traceback | Port 8000 held by another local process (PID 19381); same code on port 8010 works |
| 13-cicd-and-deployment/13.8-production-monitoring | exercise.md Check A / check_metrics.py against solution summariser.py | first run, 3 s after summariser.py start | FAIL series exists: summariser_cost_usd_total; FAIL cost has label model; 2 check(s) failed | Startup race: labelled cost counter exposed only after first request. Passed on re-run with 8 s warm-up (19 checks) |
| 13-cicd-and-deployment/13.10-eval-gates-in-ci | debug.md gate.py (broken, fault 3 present) | python gate.py on results.json with only 3 order-number trials, all passed | Eval gate passed. (exit 0) | Intended: broken gate builds expected and total drop from seen tasks only. Symptom 3 reproduced |
| 13-cicd-and-deployment/13.10-eval-gates-in-ci | debug.md test_gate.py (broken, 5 tests) | test_run_stopped_after_first_task_blocks | assert [] (test_gate.py:35); 1 failed, 4 passed | Intended: fault 3 in broken gate.py; test catches the bug as the lesson says |
| 13-cicd-and-deployment/13.10-eval-gates-in-ci | solution.md test_second_task_has_no_records_blocks against broken gate.py | pytest -k second_task | assert [] (test_gate_with_mirror.py:45) | Intended: same fault 3. Passes 6 of 6 against fixed gate; solution.md wording that it also passes on faulty code is a slip |
| 13-cicd-and-deployment/module-lab | triage_service/service.py | solution.md section 8, unwrapped run (STANDIN=1 python triage_service/service.py) | Started, printed 'starting version dev', never opened port 8080 (Connection refused) | Port 8000 held by unrelated process (PID 19381) so prometheus start_http_server(8000) did not complete; environment conflict. /metrics NOT verified |
| 15-cloud-compliance-leadership/15.1-claude-on-bedrock | debug.md broken bedrock_agent.py + debug_check.py | debug_check.py checks A, B, C | FAIL A (SystemExit: ANTHROPIC_API_KEY not set); FAIL B (Simulated 400 unknown model identifier); FAIL C (bearer token leaks into log line) | The three intended debug faults; fixed version passes 3/3 |
| 16-interviews-and-public-proof/16.1-python-coding-interviews | debug.md debug_agent.py with debug_check.py | python debug_check.py (broken code, intended) | FAIL 1 one result per call; FAIL 1b is_error; FAIL 2 took 0.61s; FAIL 3 IndexError on max_tokens reply | Intended: three planted faults; fixed version in solution.md passes all four lines |
| 16-interviews-and-public-proof/16.3-mock-interviews | solution.md Part 2 fixes, assembled as fixed/round_helper.py | python fixed/round_helper.py, line 34 apply_check | ValueError: decision went up (1 to 2); you may only lower | Fixed apply_check rejects the demo's after-check scores; solution.md warns to lower demo scores or catch ValueError. Variant with lowered scores runs clean |

## 3. Per-folder counts

| Folder | Found | Ran | Passed | Failed | Syntax-only | Skipped |
|---|---|---|---|---|---|---|
| 01-foundations/1.1-python-environment | 20 | 20 | 20 | 0 | 0 | 0 |
| 01-foundations/1.2-type-hints-data-models | 29 | 26 | 26 | 0 | 0 | 3 |
| 01-foundations/1.3-json-and-json-schemas | 32 | 24 | 24 | 0 | 0 | 8 |
| 01-foundations/1.4-async-python | 34 | 33 | 32 | 0 | 0 | 0 |
| 01-foundations/1.5-calling-http-apis | 26 | 25 | 20 | 5 | 1 | 0 |
| 01-foundations/1.6-env-vars-and-secrets | 14 | 13 | 13 | 0 | 1 | 0 |
| 01-foundations/1.7-how-llms-work | 12 | 10 | 8 | 0 | 2 | 0 |
| 01-foundations/1.8-tokens-and-context-windows | 26 | 13 | 13 | 0 | 13 | 0 |
| 01-foundations/1.9-prompt-basics | 26 | 18 | 18 | 0 | 8 | 0 |
| 01-foundations/module-lab | 26 | 23 | 22 | 1 | 3 | 0 |
| 02-claude-api/2.1-messages-and-system-prompts | 23 | 6 | 6 | 0 | 13 | 4 |
| 02-claude-api/2.2-tool-use-agent-loop | 23 | 12 | 12 | 0 | 11 | 0 |
| 02-claude-api/2.3-structured-output | 17 | 11 | 11 | 0 | 6 | 0 |
| 02-claude-api/2.4-errors-retries-rate-limits | 17 | 7 | 7 | 0 | 6 | 4 |
| 02-claude-api/2.5-streaming | 26 | 6 | 6 | 1 | 14 | 4 |
| 02-claude-api/2.6-prompt-caching-and-token-counting | 20 | 10 | 9 | 1 | 9 | 1 |
| 02-claude-api/2.7-thinking-vision-citations | 16 | 7 | 7 | 0 | 9 | 0 |
| 02-claude-api/2.8-server-and-built-in-tools | 23 | 6 | 6 | 0 | 14 | 3 |
| 02-claude-api/module-lab | 11 | 8 | 8 | 0 | 3 | 0 |
| 03-claude-code/3.1-claude-code-basics | 12 | 12 | 12 | 0 | 0 | 0 |
| 03-claude-code/3.2-claude-code-internals | 14 | 12 | 12 | 0 | 1 | 1 |
| 03-claude-code/3.3-claude-md-and-memory | 11 | 11 | 11 | 0 | 0 | 0 |
| 03-claude-code/3.4-settings-and-permissions | 6 | 6 | 6 | 0 | 0 | 0 |
| 03-claude-code/3.5-scripted-runs | 17 | 15 | 15 | 0 | 2 | 0 |
| 03-claude-code/module-lab | 10 | 8 | 8 | 0 | 2 | 0 |
| 04-extending-claude-code/4.1-skills | 13 | 7 | 7 | 0 | 5 | 1 |
| 04-extending-claude-code/4.2-slash-commands | 4 | 4 | 4 | 0 | 0 | 0 |
| 04-extending-claude-code/4.3-subagents | 5 | 5 | 5 | 0 | 0 | 0 |
| 04-extending-claude-code/4.4-hooks | 0 | 0 | 0 | 0 | 0 | 0 |
| 04-extending-claude-code/4.5-plugins | 1 | 1 | 1 | 0 | 0 | 0 |
| 04-extending-claude-code/module-lab | 3 | 3 | 3 | 0 | 0 | 0 |
| 05-mcp/5.1-mcp-architecture | 15 | 15 | 15 | 0 | 0 | 0 |
| 05-mcp/5.2-use-mcp-servers | 1 | 2 | 2 | 0 | 0 | 0 |
| 05-mcp/5.3-build-mcp-server | 20 | 13 | 12 | 1 | 0 | 7 |
| 05-mcp/5.4-mcp-resources-and-prompts | 22 | 22 | 22 | 0 | 0 | 0 |
| 05-mcp/5.5-build-mcp-client | 22 | 18 | 18 | 0 | 3 | 1 |
| 05-mcp/5.6-remote-mcp-and-auth | 37 | 37 | 37 | 0 | 0 | 0 |
| 05-mcp/5.7-mcp-testing-and-security | 44 | 39 | 39 | 0 | 1 | 4 |
| 05-mcp/5.8-advanced-mcp-protocol | 23 | 21 | 19 | 2 | 0 | 2 |
| 05-mcp/module-lab | 11 | 10 | 9 | 1 | 1 | 0 |
| 06-agent-sdk/6.1-agent-sdk-basics | 16 | 9 | 9 | 0 | 5 | 0 |
| 06-agent-sdk/6.2-sdk-tools-mcp-hooks | 31 | 5 | 5 | 0 | 9 | 11 |
| 06-agent-sdk/6.3-sessions-and-state | 14 | 8 | 8 | 0 | 6 | 0 |
| 06-agent-sdk/6.4-workflow-and-agent-patterns | 34 | 10 | 10 | 0 | 24 | 0 |
| 06-agent-sdk/6.5-choosing-architecture | 8 | 4 | 4 | 0 | 4 | 0 |
| 06-agent-sdk/6.6-multi-agent-orchestration | 12 | 8 | 8 | 0 | 4 | 0 |
| 06-agent-sdk/6.7-managed-agents-and-surfaces | 10 | 4 | 3 | 1 | 2 | 4 |
| 06-agent-sdk/6.8-other-frameworks-and-a2a | 15 | 0 | 0 | 0 | 3 | 12 |
| 06-agent-sdk/module-lab | 16 | 6 | 5 | 1 | 8 | 2 |
| 08-context-memory-rag/8.1-context-engineering | 31 | 12 | 10 | 2 | 10 | 7 |
| 08-context-memory-rag/8.2-agent-memory | 21 | 14 | 14 | 0 | 7 | 0 |
| 08-context-memory-rag/8.3-embeddings | 15 | 6 | 6 | 0 | 6 | 3 |
| 08-context-memory-rag/8.4-vector-databases | 10 | 1 | 1 | 0 | 9 | 9 |
| 08-context-memory-rag/8.5-rag-pipeline | 19 | 3 | 3 | 0 | 11 | 5 |
| 08-context-memory-rag/8.6-rag-evaluation | 30 | 18 | 18 | 3 | 9 | 0 |
| 08-context-memory-rag/8.7-hybrid-search-and-reranking | 22 | 13 | 13 | 0 | 2 | 7 |
| 08-context-memory-rag/8.8-agentic-retrieval | 24 | 12 | 12 | 0 | 5 | 8 |
| 08-context-memory-rag/module-lab | 19 | 5 | 5 | 0 | 9 | 5 |
| 09-evaluation-and-observability/9.1-evaluation-fundamentals | 12 | 7 | 7 | 0 | 3 | 2 |
| 09-evaluation-and-observability/9.2-graders-and-model-judges | 20 | 10 | 8 | 0 | 9 | 3 |
| 09-evaluation-and-observability/9.3-agent-evaluation-harness | 13 | 6 | 6 | 0 | 6 | 1 |
| 09-evaluation-and-observability/9.4-trajectory-analysis | 29 | 24 | 24 | 0 | 2 | 3 |
| 09-evaluation-and-observability/9.5-observability-and-tracing | 21 | 17 | 17 | 0 | 2 | 2 |
| 09-evaluation-and-observability/module-lab | 15 | 12 | 12 | 0 | 3 | 2 |
| 10-guardrails-and-security/10.1-agent-threat-model | 16 | 6 | 6 | 0 | 10 | 0 |
| 10-guardrails-and-security/10.2-secure-tool-coding | 23 | 11 | 11 | 0 | 0 | 12 |
| 10-guardrails-and-security/10.3-least-privilege-permissions | 31 | 23 | 22 | 1 | 8 | 0 |
| 10-guardrails-and-security/10.4-docker-basics | 4 | 2 | 1 | 1 | 3 | 0 |
| 10-guardrails-and-security/10.5-sandboxing | 8 | 6 | 3 | 3 | 1 | 1 |
| 10-guardrails-and-security/10.6-human-approval | 9 | 5 | 5 | 0 | 4 | 0 |
| 10-guardrails-and-security/10.7-audit-logging | 19 | 18 | 18 | 0 | 1 | 0 |
| 10-guardrails-and-security/10.8-output-guardrails | 15 | 0 | 0 | 0 | 6 | 9 |
| 10-guardrails-and-security/module-lab | 26 | 9 | 8 | 1 | 12 | 5 |
| 11-cost-and-performance/11.1-measuring-cost-and-latency | 19 | 7 | 6 | 1 | 13 | 0 |
| 11-cost-and-performance/11.2-model-selection | 13 | 9 | 8 | 1 | 3 | 0 |
| 11-cost-and-performance/11.3-token-and-latency-optimisation | 20 | 10 | 10 | 0 | 4 | 5 |
| 11-cost-and-performance/11.4-accuracy-and-reliability | 11 | 6 | 6 | 0 | 2 | 3 |
| 11-cost-and-performance/module-lab | 12 | 9 | 9 | 0 | 3 | 0 |
| 13-cicd-and-deployment/13.1-git-and-pull-requests | 6 | 3 | 3 | 0 | 3 | 0 |
| 13-cicd-and-deployment/13.10-eval-gates-in-ci | 16 | 12 | 9 | 3 | 2 | 2 |
| 13-cicd-and-deployment/13.2-ci-pipeline-basics | 6 | 6 | 6 | 0 | 0 | 0 |
| 13-cicd-and-deployment/13.3-containerise-agent-services | 12 | 7 | 7 | 0 | 5 | 0 |
| 13-cicd-and-deployment/13.4-ci-code-review-and-tests | 8 | 3 | 3 | 0 | 2 | 3 |
| 13-cicd-and-deployment/13.5-ci-refactor-docs-migration | 2 | 2 | 2 | 0 | 0 | 0 |
| 13-cicd-and-deployment/13.6-cloud-basics | 4 | 3 | 3 | 0 | 0 | 1 |
| 13-cicd-and-deployment/13.7-deploy-agent-service | 8 | 7 | 6 | 1 | 1 | 0 |
| 13-cicd-and-deployment/13.8-production-monitoring | 9 | 7 | 6 | 1 | 0 | 2 |
| 13-cicd-and-deployment/13.9-production-debugging | 16 | 14 | 14 | 0 | 2 | 0 |
| 13-cicd-and-deployment/module-lab | 17 | 15 | 15 | 0 | 2 | 0 |
| 15-cloud-compliance-leadership/15.1-claude-on-bedrock | 12 | 5 | 4 | 1 | 4 | 3 |
| 15-cloud-compliance-leadership/15.2-claude-on-vertex-ai | 7 | 4 | 4 | 0 | 3 | 2 |
| 15-cloud-compliance-leadership/15.3-compliance-and-data-handling | 19 | 17 | 16 | 0 | 2 | 1 |
| 15-cloud-compliance-leadership/15.4-enterprise-architecture | 2 | 2 | 2 | 0 | 0 | 0 |
| 15-cloud-compliance-leadership/15.5-technical-leadership-and-mentoring | 0 | 0 | 0 | 0 | 0 | 0 |
| 15-cloud-compliance-leadership/module-lab | 13 | 13 | 13 | 0 | 0 | 0 |
| 16-interviews-and-public-proof/16.1-python-coding-interviews | 21 | 20 | 19 | 1 | 1 | 0 |
| 16-interviews-and-public-proof/16.2-agentic-system-design | 0 | 0 | 0 | 0 | 0 | 0 |
| 16-interviews-and-public-proof/16.3-mock-interviews | 9 | 9 | 8 | 1 | 0 | 0 |
| 16-interviews-and-public-proof/16.4-public-proof | 4 | 4 | 4 | 0 | 0 | 0 |
| 16-interviews-and-public-proof/module-lab | 11 | 11 | 11 | 0 | 0 | 0 |
| **Total** | 1597 | 1038 | 1001 | 35 | 383 | 178 |

## 4. Folders that returned no result

[]
