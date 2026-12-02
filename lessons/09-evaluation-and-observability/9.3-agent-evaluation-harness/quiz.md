# 9.3 Quiz — the agent evaluation harness

10 questions, from easy to hard. Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer. Questions 11 to 16 (added 2026-11, deepening) cover the deepening material; aim for 5 of 6.

---

## Questions

**1. (easy)** In the lesson's vocabulary, what is the difference between a task and a trial?

**2. (easy)** Name the four measures the harness reports, and for each say where its number comes from.

**3. (easy)** What is the difference between an evaluation harness and an agent harness (a scaffold)? Which one do you write in this topic, and which one does it test?

**4. (easy)** True or false: "If a trial's `subtype` is `success`, the agent got the answer right." Explain.

**5. (medium)** An agent passes 4 of 6 trials. Task A passes 3 of 3 trials. Task B passes 1 of 3. What accuracy and what reliability (share of tasks that passed every trial) does the lesson's report print?

**6. (medium)** Explain pass@k and pass^k in one sentence each. Using the lesson's 75% example, what is pass^3, and which of the two would you show the owner of a customer-facing agent?

**7. (medium)** A single-shot `query()` hits `max_turns`. Describe what the harness receives, and what `run_agent` must do so that the run becomes a record and not a crash. Name the three combinations of result and error that are possible.

**8. (medium)** Your harness adds `record["cost_usd"] or 0.0` to a running total and prints the total as the cost of the run. Give two problems this causes, and say how the lesson treats a `total_cost_usd` of `None`.

**9. (hard)** Every trial of one task fails, and every one of them has `subtype` `success`. Your colleague says the agent is not capable enough. What does the lesson say to check first, and why does the pattern "all failed, none errored" point there?

**10. (hard)** A team has a 500-task suite, four people who need to browse results, and tasks that must run in containers. Your harness has a temporary folder per trial and a JSONL file. Should they adopt a framework such as Inspect? Name three things it would add, two costs, and the rule of thumb from the lesson. Also say what the temporary folder does not protect against.

---

## Added 2026-11, deepening: questions 11 to 16

**11. (medium)** Your run of 60 trials ends with 9 trials that have no result at all (a 529 after retries) and 12 trials that stopped with `error_max_turns`. Which of these would you rerun, which not, and how would you report accuracy?

**12. (medium)** A trial of the task "create `summary.txt` containing DONE" passes because the agent's final message is `DONE`. Why can this be a wrong pass, and what do you grade instead? In which order would you run a state check, a code check and a model judge, and why?

**13. (medium)** Your harness runs trials with an `asyncio.Semaphore(4)`. Name one thing that must be true of every trial for the results not to depend on the order in which trials finish, and one reason not to set the number very high.

**14. (hard)** Every call fails with HTTP 429 and no `retry-after` header, and your harness has `MAX_RETRIES = 2`. What could this error be, what should the harness do, and what does the Anthropic SDK itself already do about retries?

**15. (hard)** Run A and run B were made on the same 20 tasks. B has a higher overall accuracy by 4 points. How do you decide whether this is a real difference, which unit and which standard error do you use, and what do you write if the difference is within the band?

**16. (hard)** In Inspect, a sample ran for 3 epochs and 2 of them were correct. What do the reducers `pass_k_3` and `pass_k_2` report for it, using the formula from the lesson, and how does `pass_k_3` differ from the "all trials passed" check in `harness.py`?

---

## Answers

**1.** A task is a single test with defined inputs and success criteria. A trial is one attempt at a task. Outputs vary between runs, so each task is run for several trials. (Lesson section 3.1.)

**2.** Accuracy: the grader's pass or fail for each trial. Reliability: whether all trials of one task pass, taken together. Latency: a clock in the harness, and `duration_ms` on `ResultMessage`. Cost: `total_cost_usd` on `ResultMessage`. (Section 3.3.)

**3.** An evaluation harness is the infrastructure that runs evaluations end to end: gives instructions and tools, runs tasks, records steps, grades and aggregates. An agent harness (scaffold) is the system that lets a model act as an agent, such as the Agent SDK loop. You write the evaluation harness. It tests the agent harness and the model together. (Section 3.2.)

**4.** False. `success` means the loop finished and a `result` exists. The answer can still be wrong. In the lab, a task with a wrong expected value gave `success` and a failed grade. The grader decides correctness. (Section 5, Part 3 notes; lab step 4.)

**5.** Accuracy: `4/6 trials passed (67%)`. Reliability: `1/2 tasks passed every trial`, because only task A passed all its trials. (Section 5, Part 4; lab step 6.)

**6.** pass@k is the likelihood of at least one correct solution in k attempts, and it rises as k rises. pass^k is the probability that all k trials succeed, and it falls as k rises. With 75% per trial, pass^3 is 0.75 cubed, about 42%. For a customer-facing agent, show pass^k, because consistency is essential there. (Section 3.4.)

**7.** `query()` yields an error result (subtype `error_max_turns`) and then raises. `run_agent` keeps the last `ResultMessage` in `final` and wraps the loop in `try` / `except`, storing the exception text in `error`. The three combinations: a result and no error (finished); a result and an error (an error subtype); no result and an error (a connection or process failure). The harness then records a failed trial with a label (`error_max_turns` or `no_result`). (Sections 3.6 and 5, Part 2.)

**8.** First, an unknown cost is counted as free, so the total is too low and the unknown trials are hidden. Second, the budget guard never grows for those trials, so a run whose costs are all `None` would never stop. The lesson treats `None` as unknown, not zero: sum only the known values and print how many were unknown. For the stop check, the lab charges the per-trial cap for an unknown cost. (Section 5, Part 3 and Part 4; lab step 9; mistake 5.)

**9.** Check the task and the grader first. A 0% pass rate across many trials usually signals a broken task or grader, not an incapable agent. "All failed, none errored" means the agent finished every time and gave answers the grader rejected, for example a wrong `expected` value or a grader that fails a correct answer with a trailing full stop. Read one trial's output by eye. In lab step 8 this is exactly what a wrong `expected` produced. (Section 3.6; mistake 7.)

**10.** Yes, probably. They need sandboxes or containers, large scale and shared browsing of results, which are the lesson's triggers for adopting a framework. Three additions (any three): dataset management; logs and a viewer; sandboxed or containerized environments; built-in scorers and reducers; parallelism controls; scale across providers. Two costs: new concepts to learn, one more dependency, and a possible mismatch with the agent loop (an Inspect custom agent takes and returns an `AgentState` holding only `messages` and `output`, so `run_agent` needs an adapter). Rule of thumb: write the first harness yourself to learn the measures, and adopt a framework when you need sandboxes, large scale, team dashboards or benchmarks. A temporary folder gives clean files but is not a sandbox: it does not stop the agent reaching other files or the network. (Section 7; section 5, Part 4.)

**Answers to questions 11 to 16 (added 2026-11, deepening)**

**11.** The 9 trials with no result are `infra_error` (a failure of the network or API, not of the agent): rerun them, with a small cap on retries. The 12 `error_max_turns` trials are `limit`: do not rerun them. Whether a limit counts as an agent failure is a design choice, so state which you chose. Report accuracy over the non-infra trials, which here means 51 trials (or 60 minus the 9), and print the infra-error count beside it. Never rerun plain `fail` trials: that inflates accuracy. (Lesson section 3.9; lab step 13.)

**12.** The agent can write "DONE!" and have done nothing: the message is a claim, not the outcome. The article defines the outcome as the final state in the environment (for example, a row in a database). So grade the state: does `summary.txt` exist and contain `DONE`? Run it before the folder is deleted. Order: the cheap state check first, then other code graders, then the model judge, stopping at the first failure, so the judge's cost is paid only when the cheap checks pass. Store each grader's result separately so the combining rule can change without re-running the agent. (Section 3.8; lab step 16.)

**13.** Each trial must have its own folder and its own state (and results must be stored by key, such as `(task_id, trial)`), so that no trial depends on another and the finish order does not matter. Without it you get correlated failures. A very high number risks rate-limit errors (429), and shared resource limits make trials "not independent", so the results become unreliable for measuring the agent. Start at 3 to 5 and lower it if 429s appear. (Section 4, "Concurrent trials"; mistake 16.)

**14.** Without a `retry-after` header and failing every time, it may be the tier spend-cap 429, which "keeps failing until access resumes". It is not a transient rate limit, so the harness should check the error code and abort the whole run, not retry. (A sharp rise in usage can also cause an ordinary 429 while you are under your limits, and that kind is worth a slow retry or a lower concurrency.) The Anthropic SDK already retries a failed request up to two times (three attempts in all), waiting for `retry-after` if present, otherwise with exponential backoff, so stacking more retries multiplies the wait. It was not verified whether the Agent SDK's CLI subprocess retries 429 or 529 itself. (Section 3.9; mistake 15.)

**15.** Compare per task, not pooled: for each task take the difference between B's pass rate and A's, with the tasks as the unit. The headline is the mean of those differences, and the standard error is the sample standard deviation of the differences divided by the square root of the number of tasks. With 20 tasks the band is wide. If the mean is within about two standard errors (a rough rule of thumb), write "inconclusive" and read the transcripts of the tasks that moved, instead of declaring a winner. This is a different question from "which run has the higher accuracy": that is the size of the gap, and this asks whether the gap is bigger than the noise. Read the error-bars paper (arXiv:2411.00640) before relying on an interval; the lesson read only its abstract. (Section 5, Part 8; mistake 18.)

**16.** The Inspect reference describes `pass_k` as `C(correct, k) / C(total, k)`. With 3 epochs and 2 correct: `pass_k_3` is C(2,3) / C(3,3) = 0 / 1 = 0, and `pass_k_2` is C(2,2) / C(3,2) = 1/3. The "all trials passed" check in `harness.py` is a yes or no for the exact set of trials that ran; with `k` equal to the number of epochs the two agree (here 0), but for a smaller `k` the reducer gives a probability built from your counts. (Section 3.11; lab step 20.)
