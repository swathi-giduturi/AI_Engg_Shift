Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 13.8 Guided lab — watch three alerts fire on a stand-in agent

**Outcome of this lab:** you run an instrumented stand-in agent and a local Prometheus, then watch the error alert, the latency alert and the cost alert go to firing, and watch them clear. Then, in the required Section 8, you do the same for your 13.7 service (local Docker Compose run). **Done check:** one alert on your 13.7 service went pending, then firing, and you recorded its `ALERTS` row in `lab-notes.md`. **Not covered:** running metrics collection on a cloud-hosted deployment (for example Cloud Run). Lesson section 6 now teaches Cloud Run's platform metrics and the managed Prometheus sidecar, and Step 37 asks you to read it, but this lab does not deploy anything there because it needs a cloud account with billing.

**Time:** about 60 to 75 minutes for Sections 0 to 7, plus about 15 to 20 minutes for the Section 8 bridge and about 75 to 90 minutes for Section 9 (added 2026-11, deepening), plus about 30 minutes for Section 9.11 (Alertmanager and silences). Most of it is waiting for alerts.

**Cost:** none. The agent is a stand-in function. It makes no model call, so you do not need `ANTHROPIC_API_KEY` and you must not put any key in any file.

**Account note:** monitoring a hosted deployment from 13.7 may need a cloud account (13.7 deploys to Google Cloud Run). This lab does not. It runs a stand-in service and Prometheus on your own machine, and neither needs an account. Everything you write here (instrumentation and rules) does not depend on the host. How metrics get collected from a hosted platform does. Lesson section 6 covers that for Cloud Run, but this lab does not run it.

**What the stand-in covers, and the exact gap:** the stand-in teaches the alerting skill: counters, a histogram, rules, `for`, `ALERTS`, and seeing an alert fire and clear. It is not your 13.7 `notes-agent`. Three things are not shown by Steps 1 to 7: (1) feeding the cost counter from a real model response (the stand-in returns fixed token counts), (2) scraping a service deployed on Cloud Run (lesson section 6 covers the platform metrics and the sidecar route, but this lab does not run them because they need a cloud account), and (3) cache-token usage in the cost counter. The cache fields themselves are confirmed by the prompt-caching page (`resources.md` fact 55: `cache_creation_input_tokens`, `cache_read_input_tokens`, with `input_tokens` counting only tokens after the last cache breakpoint). Step 29 reads them offline, and Step 23 points to the lesson code that counts them. What stays unverified is the cache-write price multiplier. Section 8 at the end is required. It points the same metrics and rules at a local run of the 13.7 service, and says what is still missing.

**Environment variables to set:** none.

All data is synthetic. All numbers in the rules are **lesson values**, short on purpose so that you can watch them fire. Section 5, Part 3 of `lesson.md` ("These numbers are lesson values") explains why production values are longer.

---

## 0. Setup

You need two terminal windows. Call them **T1** (the service) and **T2** (Prometheus). Use a third for file commands, or reuse T1 after stopping the service.

1. Make a lab folder and a virtual environment.

```bash
mkdir -p ~/lab-13-8/work && cd ~/lab-13-8/work
python3 -m venv .venv
source .venv/bin/activate
pip install prometheus-client
```

**You should see:** `pip` ends with a line like `Successfully installed prometheus-client-...`. The version checked on 2026-11-25 was 0.26.0, needing Python 3.9 or later.

**Why:** the Python client creates the counters and histogram and publishes them over HTTP.

2. Download a Prometheus release from https://prometheus.io/download/ for your operating system. Versions checked on 2026-11-25: 3.16.0 latest, 3.13.5 LTS. Either is fine. Unpack it next to your work folder:

```bash
cd ~/lab-13-8
tar xvfz prometheus-*.tar.gz
ls
```

**You should see:** a `work` folder and a `prometheus-<version>...` folder. Inside the second one is a file named `prometheus`. Write down its full path. Below it is called `$PROM`. For example:

```bash
export PROM=~/lab-13-8/prometheus-<your-version-and-platform>/prometheus
```

Fill in your real folder name. This variable only holds a file path. It is not a secret. Step 8 uses `$PROM` in T2, so **run this `export PROM=...` line in T2 as well** (and in any other terminal where you start Prometheus). Each terminal has its own variables.

**Why:** the getting-started guide runs `./prometheus --config.file=prometheus.yml`. We run the same program but from the `work` folder, so that your config, your rules and Prometheus's `./data` folder all sit in one place you can delete.

---

## 1. Write and run the instrumented service

3. In `~/lab-13-8/work`, save this as `agent_service.py`. It is the code from `lesson.md` section 5, Part 1.

```python
import os, random, time
from prometheus_client import Counter, Histogram, start_http_server

REQUESTS = Counter('requests_total', 'Agent requests handled', namespace='agent')
ERRORS = Counter('errors_total', 'Agent requests that failed', namespace='agent')
COST = Counter('cost_usd_total', 'Estimated model spend in USD', namespace='agent')
LATENCY = Histogram('request_duration_seconds', 'Agent request latency',
                    namespace='agent', buckets=[.5, 1, 2, 5, 10, 20, 30, 60, 120])

# Claude Haiku 5.5 list price "from" $0.10 input / $0.50 output per million tokens.
PRICE_IN, PRICE_OUT = 0.10 / 1_000_000, 0.50 / 1_000_000

def fake_agent_run():
    """Stand-in for the real agent. Returns (input_tokens, output_tokens)."""
    if os.path.exists('FAULT_ERROR'):       # planted fault 1: every run fails
        raise RuntimeError('planted failure')
    if os.path.exists('FAULT_SLOW'):        # planted fault 2: every run is slow
        time.sleep(8)
    else:
        time.sleep(random.uniform(0.2, 1.0))
    return 1200, 300

def handle_request():
    REQUESTS.inc()
    with LATENCY.time():
        try:
            tokens_in, tokens_out = fake_agent_run()
        except Exception:
            ERRORS.inc()
            return
    COST.inc(tokens_in * PRICE_IN + tokens_out * PRICE_OUT)

if __name__ == '__main__':
    start_http_server(8000)  # exposes metrics at http://localhost:8000/metrics
    while True:              # stand-in for real traffic: about one request a second
        handle_request()
        time.sleep(1)
```

4. In T1, run it from the `work` folder with the virtual environment active:

```bash
cd ~/lab-13-8/work && source .venv/bin/activate
python agent_service.py
```

**You should see:** nothing printed. The program just sits there running. That is correct.

**Why:** `start_http_server(8000)` runs a small web server in a background thread. The `while` loop is a stand-in for user traffic: one request, then one second of rest.

5. In a browser open `http://localhost:8000/metrics`. Refresh it a few times. Also try `http://localhost:8000/`.

**You should see:** a page of plain text. Find these series:

- `agent_requests_total` (a number that grows on each refresh)
- `agent_errors_total` (stays `0.0`)
- `agent_cost_usd_total` (a small number that grows)
- `agent_request_duration_seconds_bucket{le="0.5"}` and the other bounds up to `le="120.0"` and `le="+Inf"`
- `agent_request_duration_seconds_sum` and `agent_request_duration_seconds_count`

You may see extra lines you do not recognise. Ignore them for now. The `/metrics` page is the one the counter docs name. The HTTP exporter page says to visit `/`. Note which of the two works for you.

**Why:** the names are not the ones in the Python code. The `agent` namespace is put in front, and `_total` is added when a counter is published. This is common mistake 8 in `lesson.md`: always copy series names from this page, not from the code. Bucket counts are cumulative, so `le="1.0"` is never smaller than `le="0.5"`.

---

## 2. Start Prometheus and read the numbers

6. In `~/lab-13-8/work`, save this as `prometheus.yml`:

```yaml
global:
  scrape_interval: 15s      # read every target's metrics every 15 seconds
  evaluation_interval: 15s  # evaluate rules every 15 seconds

rule_files:
  - agent_alerts.yml

scrape_configs:
  - job_name: agent
    static_configs:
      - targets: ['localhost:8000']
```

7. Save the three alert rules from `lesson.md` section 5, Part 3, as `agent_alerts.yml` in the same folder. Copy them exactly:

```yaml
groups:
- name: agent
  rules:
  - alert: AgentHighErrorRatio
    expr: rate(agent_errors_total[2m]) / rate(agent_requests_total[2m]) > 0.1
    for: 1m
    labels:
      severity: page
    annotations:
      summary: "Agent error ratio is {{ $value }} (limit 0.1)"
      first_check: "Was there a release? Then read failed traces (topic 13.9)."
  - alert: AgentSlowP95
    expr: histogram_quantile(0.95, rate(agent_request_duration_seconds_bucket[2m])) > 5
    for: 1m
    labels:
      severity: page
    annotations:
      summary: "Agent p95 latency is {{ $value }} seconds (limit 5)"
      first_check: "Compare span durations in a slow trace to find the slow step."
  - alert: AgentCostOverBudget
    expr: increase(agent_cost_usd_total[1h]) > 2
    labels:
      severity: ticket
    annotations:
      summary: "Agent spent {{ $value }} USD in the last hour (budget 2)"
      first_check: "Has traffic risen, or has cost per request risen?"
```

**Why:** `rule_files` in `prometheus.yml` points at this file. Section 5 of the lesson explains each field. Note that the cost rule has no `for`.

8. In T2, start Prometheus:

```bash
cd ~/lab-13-8/work
$PROM --config.file=prometheus.yml
```

**You should see:** log lines scroll by, ending with a message that the server is ready to receive requests. If it exits at once with a config error, read the message. It names the file and line. The lesson says the `prometheus.yml` layout was assembled from field names, so compare yours with the sample in the getting-started guide.

**Why:** Prometheus now scrapes `localhost:8000` every 15 seconds and checks the rules every 15 seconds. It writes its data to `./data` inside `work`.

9. Open `http://localhost:9090`. Wait about 30 seconds. In the query box run each of these in turn and press Execute:

```text
agent_requests_total
rate(agent_requests_total[2m])
rate(agent_errors_total[2m]) / rate(agent_requests_total[2m])
histogram_quantile(0.95, rate(agent_request_duration_seconds_bucket[2m]))
increase(agent_cost_usd_total[1h])
```

**You should see:**

| Query | Expected result |
|---|---|
| `agent_requests_total` | one row, a number that grows |
| `rate(agent_requests_total[2m])` | about 0.6 to 0.7 (one request per run time plus the 1 second rest) |
| error ratio | `0` |
| p95 | a number under 1 (runs take 0.2 to 1.0 seconds) |
| cost increase | a few hundredths of a dollar at most |

If a query shows "Empty query result", wait another 30 seconds. `rate()` needs at least two scrapes inside the window. If it stays empty, check that the name matches the `/metrics` page exactly.

**Why:** these are the same expressions the alert rules use. Always run a rule's expression in this box first. An expression that returns nothing can never fire.

---

## 3. Show the error alert firing

10. In the browser, find the **Alerts** view in Prometheus's top menu (the address may be `http://localhost:9090/alerts`; the content team did not confirm the path). Expand the rules.

**You should see:** the three rules, all inactive (green).

11. Open a third terminal, go to `~/lab-13-8/work`, and plant fault 1. Note the clock time.

```bash
cd ~/lab-13-8/work
touch FAULT_ERROR
```

**Why:** `fake_agent_run` checks for this file on every call. Every run now fails at once and `ERRORS` goes up.

12. Watch the Alerts view and refresh it every 15 seconds. Write down the clock time at each change.

**You should see, in order:**

1. `AgentHighErrorRatio` turns **pending** after roughly 15 to 45 seconds. The 2-minute window must fill with enough failures for the ratio to pass 0.1, and the next evaluation must run.
2. It turns **firing** one minute after that (`for: 1m`).
3. The summary shows the real value, for example `Agent error ratio is 0.6 (limit 0.1)`. The `{{ $value }}` was replaced by the number.

Total from the fault to firing: roughly 1.5 to 3 minutes.

**Why:** this is the life of one alert from `lesson.md` section 4. While pending, nobody would be disturbed yet. Be careful about what "slack" means here. The `rate(...[2m])` window keeps the failures in the ratio for about 2 minutes after they happen, so the time the condition holds is the length of the fault plus about the window. This stacks with `for`. If you delete the file during the pending state, the alert does **not** necessarily go away: the failures are still inside the window, the ratio stays above 0.1, and the alert can still reach firing. `for` only gives slack against a condition that stops holding sooner than that, for example when failures are under 10% of what the window holds (a single failure among about 75 requests). Step 20 tests this.

13. In the query box run:

```text
ALERTS
```

**You should see:** a row with `alertname="AgentHighErrorRatio"`, `alertstate="firing"`, `severity="page"` and the value `1`.

**Why:** Prometheus stores each pending or firing alert as a series of its own. This is how you confirm the state without opening the Alerts view. Before the `for` period ended, the same query showed `alertstate="pending"`.

14. Repair the service and watch the alert resolve.

```bash
rm FAULT_ERROR
```

**You should see:** the ratio falls below 0.1 once failures are less than a tenth of what the 2-minute window holds, about 2 minutes later. The alert returns to inactive and `ALERTS` no longer lists it.

**Why:** an alert you have never seen resolve is only half tested. Also note the delay on the way down: the window is slow to forget.

---

## 4. Show the latency alert firing

15. Plant fault 2.

```bash
touch FAULT_SLOW
```

**You should see:** `AgentSlowP95` goes pending, then firing, roughly 2 to 4 minutes after you create the file. Each run now takes 8 seconds, which falls in the `(5, 10]` bucket, so p95 becomes a number above 5. The summary shows it, for example `Agent p95 latency is 6.9 seconds (limit 5)`. The error alert stays inactive because the runs succeed.

**Why:** p95 is the value that 95% of runs are at or below. It needs more than 5% of runs in the window to be slow before it moves, so it reacts more slowly than a rule on a simple counter. Slow runs also make fewer samples per window. The number is an estimate: `histogram_quantile` interpolates inside a bucket.

16. Run `ALERTS` again to confirm, then remove the fault.

```bash
rm FAULT_SLOW
```

**You should see:** the alert clears a few minutes later.

---

## 5. Show the cost alert firing

At normal traffic this stand-in costs about $0.00027 per request. At about one request every 1.6 seconds that is about $0.60 an hour, well under the $2 budget, so the alert stays quiet. To watch it fire, we lower the budget for a moment. This is a demonstration only.

17. Stop Prometheus in T2 (Ctrl+C). Edit `agent_alerts.yml` and change the cost rule threshold from `2` to `0.01`:

```yaml
    expr: increase(agent_cost_usd_total[1h]) > 0.01
```

Start Prometheus again with the same command as step 8. Leave the service running.

**Why:** restarting loads the new rule file, and it is the simple route for this lab. Rule files can also be reloaded without a restart: Prometheus re-reads them when the process receives `SIGHUP`, and applies the change only if all rule files are well-formed (`resources.md` fact 41, recording-rules page). The page does not mention a `/-/reload` endpoint, and the brief does not cover reloading `prometheus.yml` itself, so restart Prometheus whenever you change that file. The data in `./data` is kept, so your history survives the restart.

18. Wait about 30 seconds, then open the Alerts view.

**You should see:** `AgentCostOverBudget` goes straight to **firing**, with no pending state, because the rule has no `for`. Its summary shows the dollars spent in the last hour, a few hundredths. Run `ALERTS` to see it listed with `severity="ticket"`.

**Why:** without `for`, an alert is active on the first evaluation where the condition holds. The one-hour window already smooths out blips, which is why the lesson left `for` off.

19. Put the threshold back to `2` and restart Prometheus.

**You should see:** the alert clears after the first evaluation.

**Why:** leaving a test value in place would make a real alert useless. Always restore it and check that it clears.

---

## 6. Record what you learned

20. In a file `lab-notes.md` write the clock times you noted, and answer in one line each:

- How long from planting the error fault to pending? To firing? To resolved?
- Add up the delays for the error alert: scrape interval, window, evaluation interval and `for`. Which one did you feel most?
- What would you change in each of those if the service were real and paged a person at night? Why not keep the lab values?
- The service fails for 20 seconds, then recovers. Which alert, if any, fires? Why? Work it out first, then test it: create `FAULT_ERROR`, wait 20 seconds, delete it, and watch the Alerts view for about 3 minutes.
- Now the service fails for one or two requests only (create the file and delete it at once). Which alert, if any, fires? Why?

**You should see (check yourself):**

- 20-second fault: `AgentHighErrorRatio` **does fire**. About 20 failures land in a window that holds roughly 60 to 75 other requests, so the ratio is about 0.2 to 0.25, above 0.1. The failures stay inside the 2-minute window until they age out, about 140 seconds after the fault started, so the condition holds for roughly 2 minutes, which is longer than `for: 1m`. Expect pending after about 15 to 30 seconds, firing about a minute later, and resolved at about 2.5 to 3 minutes. Times are approximate. This is the point about slow clearing: the window keeps a short burst alive, and the window and `for` stack.
- One or two failures: no alert. One failure among about 75 requests is a ratio of about 0.013, and two is about 0.03, below 0.1. The ratio never passes the threshold, so there is not even a pending state. A fault has to be a meaningful share of the window to alert. To make a short burst fire less, you would need a shorter window, and the price is a noisier alert.

---

## 7. Clean up

21. Press Ctrl+C in T1 and T2. Delete any `FAULT_*` files. You may delete `~/lab-13-8/work/data` to remove Prometheus's stored data. Keep `agent_service.py` and `agent_alerts.yml`: topic 13.9 and the module lab use these alert rules.

---

## 8. Bridge: point the metrics and rules at your 13.7 service

This section is required. It is what ties the lab to a deployed agent. If you have not built the 13.7 service, finish 13.7 first. It uses the 13.7 service names: the agent is `notes-agent` and it calls the `notes-mcp` server (13.7 lesson, section 5). 13.7 deploys to Google Cloud Run and gives a no-account route, Docker Compose on your own machine (13.7 section 5, Part 5). Use that local route. It may cost money if the agent makes real model calls. Haiku is cheapest, and a few test requests cost a fraction of a cent at the listed prices. Set `ANTHROPIC_API_KEY` in your shell only, as you did in 13.7. Never write it into a file.

22. In your `notes-agent` code, add the same four metrics as `agent_service.py` (`requests_total`, `errors_total`, `cost_usd_total`, `request_duration_seconds`, with a namespace such as `notes_agent`). Keep the same shape: count the request first, time the call, count an exception in `ERRORS`, add cost only on success. Start the metrics server on a port that is **different from the one your agent already serves on**, for example `start_http_server(9100)`.

23. Feed the cost counter from the real response. The Messages API docs' example responses show a `usage` object with two fields: `"usage": {"input_tokens": 12, "output_tokens": 6}`. (The prompt-caching page adds the cache fields: see the Limit below.) Read those two numbers from your response in the way you did in 2.2 and 2.6, then use a price table:

```python
# USD per token: list price per million tokens / 1,000,000 (resources.md key fact 26).
PRICES = {
    'claude-haiku-5-5': (0.10 / 1_000_000, 0.50 / 1_000_000),
    'claude-sonnet-5-5': (2 / 1_000_000, 10 / 1_000_000),
}

def cost_usd(model, input_tokens, output_tokens):
    price_in, price_out = PRICES[model]
    return input_tokens * price_in + output_tokens * price_out

# after a successful call, with the two usage numbers read from the response:
# COST.inc(cost_usd(model, input_tokens, output_tokens))
```

**Limit:** the cache fields are confirmed by the prompt-caching page (`resources.md` fact 55): `usage` can also carry `cache_creation_input_tokens` and `cache_read_input_tokens`, and total input is `cache_read_input_tokens + cache_creation_input_tokens + input_tokens`. The `cost_usd` function above uses only `input_tokens` and `output_tokens`, so it ignores prompt caching and will read wrong if your agent uses caching (cache reads cost 10% of the base input price, 5% on Opus 5.5 and Sonnet 5.5, fact 26). If you use caching, do not stop here. Copy `record_response()` from lesson Part 7, which counts the three input kinds separately, and use the "Cost with caching" formula in that Part: `input * price_in + cache_read * 0.10 * price_in + cache_creation * price_in * WRITE_MULT + output * price_out` (use 0.05 instead of 0.10 for Sonnet 5.5 and Opus 5.5). The cache-write multiplier is not in `resources.md`, so `WRITE_MULT` stays a placeholder: read it from the pricing page. Step 29 shows the three kinds being counted from synthetic usage dicts.

24. Run the agent with your 13.7 Compose file. Publish the metrics port to your machine in the same way you published ports in 13.3. Open `http://localhost:9100/metrics` (use your port) and copy the real series names from the page.

25. In your `prometheus.yml`, add a second job whose target is that port. Change the series names in a copy of `agent_alerts.yml` to the ones you copied in step 24, and list the copy under `rule_files`. Restart Prometheus. Run each rule expression in the query box. Send a few requests to the agent and check that every expression returns a number.

**You should see:** the same rows as in step 9, now driven by real traffic. The cost series moves by a few thousandths of a dollar per request.

26. Plant a fault in the real service. Use a safe one: for example point `MCP_SERVER_URL` at a wrong address in the Compose file and restart the agent, so that tool calls fail, or stop the `mcp` container. Send requests at about one a second, watch the error alert go pending then firing, run `ALERTS`, then restore the setting.

**Done check (required):** paste the `ALERTS` row for your 13.7 service's alert (with `alertstate="firing"`) and the clock times of pending and firing into `lab-notes.md`. Without that row, the lab is not finished.

**What is still not practised:** scraping the same metrics on Cloud Run. The container contract in 13.7 sends requests to one port (`PORT`). Lesson section 6 gives the documented route (platform metrics, plus a sidecar for custom metrics) and Step 37 below has you read it. The Cloud Monitoring alerting-policy steps were not verified, so they are not taught. If you deploy to Cloud Run, the instrumentation and the rules are the same, and the collection step is the sidecar.

If a step failed, the usual causes are: a name that differs from the `/metrics` page, a rule file that is not in the folder Prometheus was started from, or Prometheus not restarted after a change to the rules.

---

## 9. Deeper monitoring: SLOs, quantiles, dead-man rules, agent signals, routing (added 2026-11, deepening)

This section practises lesson sections 3.12 to 3.18 and Parts 4 to 7. Steps 27 to 31 are small Python scripts. They run offline, need no Prometheus and cost nothing. They are toy models of documented behaviour, written so that you can see the arithmetic. They are not Prometheus or Alertmanager. Steps 32 to 36 use the stand-in service and Prometheus from Sections 0 to 2 (Step 36 needs only `promtool`). Steps 37 and 38 are reading, writing and an optional extra. Section 9.11 (Steps 40 to 44) runs a real Alertmanager, connects Prometheus to it, shows a notification and its resolved message arriving at a local listener, and creates a silence. Expected outputs for the scripts come from hand calculation by the content team, because nothing was run. If your output differs, check your typing first, then the arithmetic.

Make a folder for the scripts and use the same virtual environment:

```bash
mkdir -p ~/lab-13-8/deepen && cd ~/lab-13-8/deepen
source ~/lab-13-8/work/.venv/bin/activate
```

### 9.1 Burn-rate arithmetic (offline)

27. Save as `burn.py` and run `python burn.py`.

```python
SLO_WINDOW_HOURS = 720   # 30 days: the window the SRE Workbook page states ("With an SLO of 99.9% over a time window of 30 days ...", resources fact 31).

def threshold(burn_rate, slo):
    """Error ratio at which the budget burns at burn_rate times the allowed speed."""
    return burn_rate * (1 - slo)

def hours_to_exhaust(burn_rate):
    return SLO_WINDOW_HOURS / burn_rate

def budget_consumed(burn_rate, window_hours):
    """Fraction of the whole error budget used if the burn lasts window_hours."""
    return burn_rate * window_hours / SLO_WINDOW_HOURS

def would_page(long_ratio, short_ratio, burn_rate, slo):
    limit = threshold(burn_rate, slo)
    return long_ratio > limit and short_ratio > limit

# (severity, long window in minutes, short window in minutes, burn rate): the page's Table 5-8
TIERS = [("page", 60, 5, 14.4), ("page", 360, 30, 6), ("ticket", 4320, 360, 1)]
for sev, long_m, short_m, burn in TIERS:
    print(f"{sev:<6} long={long_m}m short={short_m}m burn={burn} "
          f"threshold={threshold(burn, 0.999):.4f} "
          f"budget={budget_consumed(burn, long_m / 60) * 100:.1f}% "
          f"exhaust={hours_to_exhaust(burn):.0f}h")

print("threshold at 99% SLO, burn 14.4:", round(threshold(14.4, 0.99), 3))
print("burning now, both windows high:", would_page(0.02, 0.02, 14.4, 0.999))
print("errors stopped, short window clean:", would_page(0.02, 0.00, 14.4, 0.999))
print("both windows below the limit:", would_page(0.01, 0.01, 14.4, 0.999))
print("a single 1h window alone would still say:", 0.02 > threshold(14.4, 0.999))
```

**You should see:**

```text
page   long=60m short=5m burn=14.4 threshold=0.0144 budget=2.0% exhaust=50h
page   long=360m short=30m burn=6 threshold=0.0060 budget=5.0% exhaust=120h
ticket long=4320m short=360m burn=1 threshold=0.0010 budget=10.0% exhaust=720h
threshold at 99% SLO, burn 14.4: 0.144
burning now, both windows high: True
errors stopped, short window clean: False
both windows below the limit: False
a single 1h window alone would still say: True
```

**Why:** the threshold is `burn rate * (1 - SLO)`, so a looser SLO (99%) gives a ten times higher threshold. The three budget figures (2%, 5%, 10%) match the page's table, which cross-checks the 30-day window that the page states. The last two lines are the reason for the short window: the 1-hour ratio stays high for a long time after the errors stop, but the 5-minute ratio drops first, so ANDing them lets the alert stop soon after the incident. ([sre-workbook](https://sre.google/workbook/alerting-on-slos/))

### 9.2 Quantiles across instances (offline)

28. Save as `quantile.py` and run it. It follows the documented behaviour of `histogram_quantile`: it interpolates inside the bucket, a quantile in the `+Inf` bucket returns the upper bound of the second highest bucket, and a histogram whose highest bucket is not `+Inf` gives `NaN`.

```python
import math

INF = float("inf")

def histogram_quantile(q, buckets):
    """buckets: list of (upper_bound, cumulative_count), ascending, last bound INF."""
    if len(buckets) < 2 or buckets[-1][0] != INF:
        return math.nan
    total = buckets[-1][1]
    if total == 0:
        return math.nan
    rank = q * total
    prev_le, prev_cnt = 0.0, 0
    for le, cnt in buckets:
        if cnt >= rank:
            if le == INF:
                return prev_le            # pinned to the second highest bound
            if cnt == prev_cnt:
                return prev_le
            return prev_le + (le - prev_le) * (rank - prev_cnt) / (cnt - prev_cnt)
        prev_le, prev_cnt = le, cnt

def merge(*hists):
    """Add the bucket counters first (what sum by (le) does)."""
    bounds = [le for le, _ in hists[0]]
    for h in hists[1:]:
        if [le for le, _ in h] != bounds:
            raise ValueError("bucket bounds differ")   # our toy's rule
    return [(le, sum(h[i][1] for h in hists)) for i, le in enumerate(bounds)]

A = [(1, 990), (5, 1000), (10, 1000), (60, 1000), (INF, 1000)]   # busy, fast instance
B = [(1, 0), (5, 0), (10, 0), (60, 10), (INF, 10)]               # quiet, slow instance
pa, pb = histogram_quantile(0.95, A), histogram_quantile(0.95, B)
print(f"p95 A = {pa:.2f}   p95 B = {pb:.2f}")
print(f"average of the two p95s = {(pa + pb) / 2:.2f}   (wrong)")
print(f"p95 of merged buckets   = {histogram_quantile(0.95, merge(A, B)):.2f}   (right)")

default_like = [(0.5, 0), (1, 0), (5, 0), (10, 0), (INF, 100)]   # every run slower than 10 s
print(f"all runs above the top finite bucket: p95 = {histogram_quantile(0.95, default_like):.2f}")
print("no +Inf bucket:", histogram_quantile(0.95, [(1, 5), (5, 10)]))
```

**You should see:**

```text
p95 A = 0.96   p95 B = 57.50
average of the two p95s = 29.23   (wrong)
p95 of merged buckets   = 0.97   (right)
all runs above the top finite bucket: p95 = 10.00
no +Inf bucket: nan
```

**Why:** instance B served only 10 requests out of 1010, so about 99% of users saw under a second. The average of the two quantiles says 29 seconds, which is wrong, because it weights a 10-request instance the same as a 1000-request one. Merging the buckets first weights by traffic, and gives 0.97. That is `histogram_quantile(0.95, sum by (le) (rate(..._bucket[5m])))`. The `le` must stay in the `by` clause, because it is the bucket bound the function needs. The fourth line is common mistake 3 again: with every run above the top finite bucket, the answer is pinned to 10 whatever the real time is. ([prom-histograms](https://prometheus.io/docs/practices/histograms/), [promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/))

### 9.3 Agent-specific signals (offline)

29. Save as `signals_demo.py` and run it. It uses a private `CollectorRegistry`, so nothing is served on a port, and it reads values back with `get_sample_value`. The functions are the ones from lesson Part 7. The usage dicts have the JSON shape of the prompt-caching page. The numbers are synthetic.

```python
from prometheus_client import CollectorRegistry, Counter, Gauge, Histogram

reg = CollectorRegistry()
TOKENS = Counter('input_tokens_total', 'Input tokens by kind', ['kind'], namespace='agent', registry=reg)
OUT = Counter('output_tokens_total', 'Output tokens', namespace='agent', registry=reg)
STOP = Counter('stop_reason_total', 'Responses by stop_reason', ['stop_reason'], namespace='agent', registry=reg)
RESULT = Counter('run_result_total', 'Agent SDK runs by subtype', ['subtype'], namespace='agent', registry=reg)
TURNS = Histogram('turns_per_run', 'Turns per run', namespace='agent',
                  buckets=[1, 2, 4, 8, 16, 32, 64], registry=reg)
INFLIGHT = Gauge('inflight_runs', 'Runs in progress', namespace='agent', registry=reg)

def record_response(usage, stop_reason):
    TOKENS.labels(kind='input').inc(usage.get('input_tokens', 0))
    TOKENS.labels(kind='cache_read').inc(usage.get('cache_read_input_tokens', 0))
    TOKENS.labels(kind='cache_creation').inc(usage.get('cache_creation_input_tokens', 0))
    OUT.inc(usage.get('output_tokens', 0))
    STOP.labels(stop_reason=stop_reason).inc()

def record_result(subtype, num_turns):
    RESULT.labels(subtype=subtype).inc()
    TURNS.observe(num_turns)

RESPONSES = [
    ({'input_tokens': 50, 'cache_creation_input_tokens': 2000, 'cache_read_input_tokens': 0, 'output_tokens': 100}, 'end_turn'),
    ({'input_tokens': 60, 'cache_creation_input_tokens': 0, 'cache_read_input_tokens': 2000, 'output_tokens': 150}, 'tool_use'),
    ({'input_tokens': 70, 'cache_creation_input_tokens': 0, 'cache_read_input_tokens': 2000, 'output_tokens': 4096}, 'max_tokens'),
    ({'input_tokens': 40, 'output_tokens': 80}, 'end_turn'),   # a response with no cache fields
]
for usage, stop in RESPONSES:
    record_response(usage, stop)
for subtype, turns in [('success', 3), ('success', 5), ('error_max_turns', 16)]:
    record_result(subtype, turns)

def val(name, labels=None):
    return reg.get_sample_value(name, labels or {})

inp = val('agent_input_tokens_total', {'kind': 'input'})
read = val('agent_input_tokens_total', {'kind': 'cache_read'})
created = val('agent_input_tokens_total', {'kind': 'cache_creation'})
print(f"input={inp} cache_read={read} cache_creation={created} output={val('agent_output_tokens_total')}")
print("total input tokens =", inp + read + created)
print(f"cache hit rate = {read / (inp + read + created):.3f}")
stops = {s: val('agent_stop_reason_total', {'stop_reason': s}) for s in ('end_turn', 'tool_use', 'max_tokens')}
print(f"max_tokens share = {stops['max_tokens'] / sum(stops.values()):.3f}")
ok = val('agent_run_result_total', {'subtype': 'success'})
bad = val('agent_run_result_total', {'subtype': 'error_max_turns'})
print(f"non-success runs = {bad} of {ok + bad}")
print("turns le=8:", val('agent_turns_per_run_bucket', {'le': '8.0'}),
      "count:", val('agent_turns_per_run_count'), "sum:", val('agent_turns_per_run_sum'))
with INFLIGHT.track_inprogress():
    inside = val('agent_inflight_runs')
print("in flight inside:", inside, "after:", val('agent_inflight_runs'))

# --- added 2026-12 (fix round): tool-call error rate and cost per request ---
TOOLS = Counter('tool_calls_total', 'Tool calls by outcome', ['tool', 'outcome'], namespace='agent', registry=reg)
REQS = Counter('requests_total', 'Requests handled', namespace='agent', registry=reg)
COST = Counter('cost_usd_total', 'Cost in USD', namespace='agent', registry=reg)

def record_tool(tool, is_error):
    # Call this where YOUR loop runs a tool, with the same flag you put in the tool_result's is_error.
    TOOLS.labels(tool=tool, outcome='error' if is_error else 'ok').inc()

for tool, is_error in [('search', False), ('search', False), ('search', False), ('search', True),
                       ('calc', False), ('calc', False)]:
    record_tool(tool, is_error)

def tool_error_ratio(tool):
    bad = val('agent_tool_calls_total', {'tool': tool, 'outcome': 'error'}) or 0
    good = val('agent_tool_calls_total', {'tool': tool, 'outcome': 'ok'}) or 0
    return bad / (bad + good)

print(f"tool error ratio: search={tool_error_ratio('search'):.3f} calc={tool_error_ratio('calc'):.3f}")

prev_req = prev_cost = 0.0
per_request = []
for n_requests, usd in [(100, 0.50), (200, 1.00), (200, 2.00)]:   # three synthetic hours
    REQS.inc(n_requests)
    COST.inc(usd)
    req, cost = val('agent_requests_total'), val('agent_cost_usd_total')
    per_request.append((cost - prev_cost) / (req - prev_req))
    prev_req, prev_cost = req, cost
print("cost per request, hours 1-3:", " ".join(f"{x:.4f}" for x in per_request))
```

**You should see:**

```text
input=220.0 cache_read=4000.0 cache_creation=2000.0 output=4426.0
total input tokens = 6220.0
cache hit rate = 0.643
max_tokens share = 0.250
non-success runs = 1.0 of 3.0
turns le=8: 2.0 count: 3.0 sum: 24.0
in flight inside: 1.0 after: 0.0
tool error ratio: search=0.250 calc=0.000
cost per request, hours 1-3: 0.0050 0.0050 0.0100
```

**Why:** the plain `input_tokens` field is only 220 of 6,220 total input tokens, because `input_tokens` counts only tokens after the last cache breakpoint. A cost or hit rate built from it alone would be badly wrong (common mistake 18). The fourth response has no cache fields, which is why `.get(..., 0)` is used. One response in four ended on `max_tokens`, which is a truncation signal. One run in three ended on `error_max_turns`, which a success counter would hide (common mistake 21). The 16-turn run falls outside the `le="8.0"` bucket.

**Tool-call error rate (added 2026-12, fix round).** A failed client tool does not raise out of your loop. Your app sends a `tool_result` with `is_error: true`, and Claude "can then call the tool again or tell the user what happened" (`resources.md` facts 80 and 81), so nothing crashes and a plain error counter stays at zero. You must count outcomes yourself, where your loop runs each tool. `search` failed 1 call in 4 (0.250) and `calc` 0 in 2. The counter `agent_tool_calls_total{tool, outcome}` and the production query `sum by (tool) (rate(agent_tool_calls_total{outcome="error"}[5m])) / sum by (tool) (rate(agent_tool_calls_total[5m]))` are content-team construction on documented PromQL, not something the tool-use page defines (fact 82). The docs say server tools differ: you do not send `is_error` for them, and the API returns the error inside the tool's result block, so this counter covers only tools your own code runs. Because the model may retry a failed tool, the docs advise limiting your loop's retries.

**Cost per request (added 2026-12, fix round).** Hour 2 has twice the traffic and twice the cost of hour 1, yet cost per request stays at 0.0050. That is "more traffic". Hour 3 has the same traffic as hour 2 but twice the cost, so cost per request doubles to 0.0100. That is "dearer requests". Total cost per hour cannot tell these apart. The matching production queries are `sum(rate(agent_cost_usd_total[1h])) / sum(rate(agent_requests_total[1h]))` (USD per request) and the same shape with `agent_input_tokens_total` (input tokens per request). Both are content-team construction on documented syntax (fact 82). The toy uses counter deltas where Prometheus uses `rate()`. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)) ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [stop-reasons](https://platform.claude.com/docs/en/api/handling-stop-reasons), [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop), [client-gauge](https://prometheus.github.io/client_python/instrumenting/gauge/))

Now work out, on paper, the cost of these four responses on Haiku 5.5 at "from" $0.10 input and $0.50 output per million tokens, ignoring cache pricing, then say in one line why the real bill would differ. (Answer: plain-input arithmetic on all 6,220 input tokens gives 6,220 x $0.0000001 = $0.000622, plus 4,426 x $0.0000005 = $0.002213, so about $0.00284. Cache reads cost 10% of the base input price, and the lesson does not give the cache-write multiplier, so the true figure differs.)

### 9.4 Dead-man alerts, two forms (offline)

30. Save as `deadman_toy.py` and run it. It models `up == 0` and `absent(up{job="agent"})` over a list of series.

```python
def up_eq_0(series):
    return [s for s in series if s['job'] == 'agent' and s['value'] == 0]

def absent_up(series):
    return [] if any(s['job'] == 'agent' for s in series) else [{'job': 'agent'}]

CASES = {
    'healthy': [{'job': 'agent', 'value': 1}],
    'scrape failing': [{'job': 'agent', 'value': 0}],
    'target removed': [],
}
for name, series in CASES.items():
    print(name, '| up==0:', 'FIRES' if up_eq_0(series) else 'no',
          '| absent:', 'FIRES' if absent_up(series) else 'no')
```

**You should see:**

```text
healthy | up==0: no | absent: no
scrape failing | up==0: FIRES | absent: no
target removed | up==0: no | absent: FIRES
```

**Why:** each form catches a case the other cannot. If the target vanishes from `scrape_configs`, there is no `up` series, so `up == 0` returns nothing, and `absent()` returns a one-element vector. This is common mistake 16. A third check is still needed for a service that is up but idle (`AgentNoTraffic`). ([jobs-instances](https://prometheus.io/docs/concepts/jobs_instances/), [promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/))

### 9.5 Routing and inhibition (offline)

31. Save as `route_toy.py` and run it. It models a two-level route tree and one inhibit rule from lesson Part 6. It treats each matcher as a fully anchored regular expression, which equals `=` for plain words. It also models the documented special case for an alert that matches both sides of a rule (see the Why paragraph). It is a toy of the documented rules, not Alertmanager.

```python
import re

ROUTES = [{'matchers': {'severity': 'page|critical'}, 'receiver': 'pager'}]
ROOT_RECEIVER = 'default'
INHIBIT = {'source': {'alertname': 'AgentTargetDown'},
           'target': {'severity': 'page'},
           'equal': ['job']}

def matches(labels, matchers):
    return all(re.fullmatch(pat, labels.get(k, '')) for k, pat in matchers.items())

def both_sides(alert):
    return matches(alert, INHIBIT['target']) and matches(alert, INHIBIT['source'])

def inhibited(alert, firing):
    if not matches(alert, INHIBIT['target']):
        return False
    return any(matches(src, INHIBIT['source'])
               and all(src.get(k, '') == alert.get(k, '') for k in INHIBIT['equal'])
               # documented special case: an alert matching both sides cannot be
               # inhibited by another alert that also matches both sides
               and not (both_sides(alert) and both_sides(src))
               for src in firing)

def receiver(alert):
    for route in ROUTES:
        if matches(alert, route['matchers']):
            return route['receiver']
    return ROOT_RECEIVER

FIRING = [
    {'alertname': 'AgentTargetDown', 'severity': 'critical', 'job': 'agent'},
    {'alertname': 'AgentHighErrorRatio', 'severity': 'page', 'job': 'agent'},
    {'alertname': 'AgentSlowP95', 'severity': 'page', 'job': 'agent'},
    {'alertname': 'AgentCostOverBudget', 'severity': 'ticket', 'job': 'agent'},
    {'alertname': 'AgentHighErrorRatio', 'severity': 'page', 'job': 'other'},
]
for a in FIRING:
    print(f"{a['alertname']:<20} job={a['job']:<6} ->",
          'INHIBITED' if inhibited(a, FIRING) else receiver(a))
```

**You should see:**

```text
AgentTargetDown      job=agent  -> pager
AgentHighErrorRatio  job=agent  -> INHIBITED
AgentSlowP95         job=agent  -> INHIBITED
AgentCostOverBudget  job=agent  -> default
AgentHighErrorRatio  job=other  -> pager
```

**Why:** the dead-service alert pages, and it mutes the two `page` alerts for the same `job`, so the person is not paged three times for one outage. The last row has a different `job`, so the `equal` condition fails and it is not muted. The ticket alert does not match the target matcher, so it goes to the default receiver. Now change `AgentTargetDown` to `'severity': 'page'` and run it again. The alert now matches both sides. The toy models the page's special case: an alert that matches both sides cannot be inhibited by another alert that also matches both sides, itself included. So `AgentTargetDown` is not muted by itself and still goes to the pager, but it still mutes the other `page` alerts for the same `job`. The page says: "To prevent an alert from inhibiting itself, an alert that matches both the target and the source side of a rule cannot be inhibited by alerts for which the same is true (including itself). However, we recommend to choose target and source matchers in a way that alerts never match both sides." So the real Alertmanager would not mute the alert by itself. The page recommends avoiding the case because it is harder to reason about. This is why the lab's dead-man rule below uses `severity: critical`, the cleaner design. (The toy is our model of the quoted sentences, not Alertmanager's code.) Steps 40 to 44 run the real Alertmanager. ([am-config](https://prometheus.io/docs/alerting/latest/configuration/))

### 9.6 Recording rules and a burn-rate alert on the stand-in (Prometheus)

32. Make sure `agent_service.py` is running in T1 (Section 1) and no `FAULT_*` file exists. In `~/lab-13-8/work` save lesson Part 4 as `agent_slo.yml`:

```yaml
groups:
- name: agent_slo_recording
  rules:
  - record: job:agent_errors_per_request:ratio_rate5m
    expr: sum by (job) (rate(agent_errors_total[5m])) / sum by (job) (rate(agent_requests_total[5m]))
  - record: job:agent_errors_per_request:ratio_rate1h
    expr: sum by (job) (rate(agent_errors_total[1h])) / sum by (job) (rate(agent_requests_total[1h]))
- name: agent_slo_alerts
  rules:
  - alert: AgentErrorBudgetFastBurn
    expr: |
      job:agent_errors_per_request:ratio_rate1h > (14.4*0.001)
      and job:agent_errors_per_request:ratio_rate5m > (14.4*0.001)
      and sum by (job) (rate(agent_requests_total[1h])) > 0.05
    labels:
      severity: page
    annotations:
      summary: "Burning the 99.9% error budget 14.4x too fast (1h ratio {{ $value }})"
      first_check: "Was there a release? Compare with the AgentHighErrorRatio alert."
```

Add the file under `rule_files` in `prometheus.yml`:

```yaml
rule_files:
  - agent_alerts.yml
  - agent_slo.yml
```

If `promtool` is in your unpacked Prometheus folder (it was not confirmed where it comes from, so check the download page if it is missing), validate the file first. Exit code 0 means valid, 1 means an error:

```bash
promtool check rules agent_slo.yml
```

Then stop Prometheus in T2 and start it again with the step 8 command. A new entry under `rule_files` in `prometheus.yml` needs a restart. ([recording-rules](https://prometheus.io/docs/prometheus/latest/configuration/recording_rules/))

**You should see:** after about a minute, these queries return one row each:

```text
job:agent_errors_per_request:ratio_rate5m      -> {job="agent"} 0
job:agent_errors_per_request:ratio_rate1h      -> {job="agent"} 0
sum by (job) (rate(agent_requests_total[1h]))  -> {job="agent"} about 0.6 to 0.7
```

The Alerts view lists `AgentErrorBudgetFastBurn` as inactive.

**Why:** `agent_errors_total` has no labels, so it is published at 0 from the first scrape and the ratio is 0, not empty. (With the labelled counter of the exercise, the error series does not exist until the first error, and the ratio would be empty. An empty result is never true, so no alert, which is safe, but a recorded series would be missing.) The `sum by (job)` drops `instance`, so both sides of the division and the `and` match on `job` only. The alert has no `for`: the two windows do the smoothing.

33. Plant fault 1 for about 60 seconds, then remove it. Note clock times for the start, the first firing, the removal, and the clear.

```bash
touch FAULT_ERROR
# wait about 60 seconds, then
rm FAULT_ERROR
```

**You should see (approximate, predicted by the content team's arithmetic):**

1. `AgentErrorBudgetFastBurn` goes to **firing** with no pending state (it has no `for`), probably within the first one or two minutes. Both ratios jump almost at once. `rate(...[1h])` can only use the data that exists, and your Prometheus has been running for minutes, not an hour. With a full hour of history the 1-hour ratio would take longer (lesson Part 4 estimates about 52 seconds of failures).
2. `ALERTS` shows `alertname="AgentErrorBudgetFastBurn"`, `alertstate="firing"`, `severity="page"` with the value `1`.
3. After you remove the fault, the alert clears roughly 4 to 5 minutes later, when the 5-minute ratio falls below 0.0144. It does not wait for the 1-hour ratio to fall. The older `AgentHighErrorRatio` clears sooner because its window is 2 minutes, so the two alerts clear at different times. Write down both.
4. Compare the number in the alert's summary with the two recorded series in the query box. Which one does it equal? The operators page says that for `and`, "The metric name and values are carried over from the left-hand side vector" (`resources.md` fact 74). The left-hand side here is the 1-hour ratio, so `{{ $value }}` should equal `job:agent_errors_per_request:ratio_rate1h`, not the 5-minute one. Check it in your query box and note the result in your lab notes.

**Why:** this is the page's idea of a short window: the long window shows the burn is large, the short window shows it is still going on, and the alert stops when the short window clears. ([sre-workbook](https://sre.google/workbook/alerting-on-slos/))

34. Work out what the guard in the third `and` line is for, without running anything. In the query box run `sum by (job) (rate(agent_requests_total[1h]))` and compare it with `0.05`. Then answer in `lab-notes.md`: (a) how many seconds apart would requests have to be for the rate to fall below 0.05? (b) At that traffic, what does one failed request do to the 5-minute ratio, and would the alert fire without the guard?

**You should see (check yourself):** (a) 1 / 0.05 = 20 seconds, so one request every 20 seconds or slower. (b) In a 5-minute window there would be about 15 requests, so one failure is 1 in 15, a ratio of about 0.067, well above 0.0144. The 1-hour ratio would be above it too if the failure were recent enough in a thin window. Without the guard, one failed request could page someone. With it, the third line is false and nothing fires.

**Why:** at low volume a single failure can exceed the threshold, so a burn-rate alert needs a minimum-traffic condition. `0.05` is a placeholder. For a real service, choose a value from your own traffic, below your normal rate. (Content team's advice.)

### 9.7 Dead-man rules on the stand-in (Prometheus)

35. Add the three rules from lesson Part 4b to the `agent` group in `agent_alerts.yml` (note that `AgentTargetDown` is `severity: critical`, so that it does not match both sides of the inhibit rule from Step 31).

```yaml
  - alert: AgentTargetDown
    expr: up{job="agent"} == 0
    for: 1m
    labels: {severity: critical}
    annotations: {first_check: "Is the service running? Open its /metrics page."}
  - alert: AgentTargetMissing
    expr: absent(up{job="agent"})
    for: 2m
    labels: {severity: page}
    annotations: {first_check: "Is the target still listed under scrape_configs?"}
  - alert: AgentNoTraffic
    expr: sum(rate(agent_requests_total[5m])) == 0
    for: 5m
    labels: {severity: ticket}
    annotations: {first_check: "The service is up but idle. Is traffic routed to it?"}
```

Run `promtool check rules agent_alerts.yml` if you have it, then restart Prometheus. Then:

a. In the query box run `up`. **You should see:** a row with `job="agent"` and value `1`.
b. Run `absent(up{job="agent"})`. **You should see:** an empty result, because the series exists.
c. Run `absent(up{job="nonexistent"})`. **You should see:** one row, `{job="nonexistent"}` with value `1`. This is the documented pattern, and it is the shape the second alert relies on.
d. Stop the service in T1 (Ctrl+C). Within about 15 seconds `up` becomes `0`. **You should see:** `AgentTargetDown` pending, then firing after the 1-minute `for`. `AgentTargetMissing` stays inactive, because the `up` series still exists. Run `ALERTS` and copy the rows.
e. Watch `AgentNoTraffic` for 6 minutes and write down what it did. The content team did not predict it. A stopped target's series may or may not leave `rate()`'s window in the way you expect, so your observation is the evidence.
f. Start the service again. **You should see:** `AgentTargetDown` clears at the next evaluation.

**Why:** this proves the first dead-man form on a real stopped target, and the query in (c) shows why the second form catches a target that is not listed at all. To test the second alert itself, rename `job_name: agent` to `agent_renamed` in `prometheus.yml`, restart Prometheus, and wait 2 to 3 minutes. **You should see:** `AgentTargetMissing` pending, then firing. Rename it back and restart.

### 9.8 Test rules without waiting (promtool)

36. Save the lesson's Part 5 file as `test.yml` in `~/lab-13-8/work`, with one more test case added that asserts the quiet case:

```yaml
rule_files:
  - agent_alerts.yml
evaluation_interval: 15s
tests:
  - interval: 15s
    input_series:
      - series: 'agent_requests_total'
        values: '0+10x40'
      - series: 'agent_errors_total'
        values: '0+5x40'
    alert_rule_test:
      - eval_time: 5m
        alertname: AgentHighErrorRatio
        exp_alerts:
          - exp_labels:
              severity: page
            exp_annotations:
              summary: "Agent error ratio is 0.5 (limit 0.1)"
              first_check: "Was there a release? Then read failed traces (topic 13.9)."
      - eval_time: 10s
        alertname: AgentHighErrorRatio
        exp_alerts: []
  - interval: 15s
    input_series:
      - series: 'agent_requests_total'
        values: '0+10x40'
      - series: 'agent_errors_total'
        values: '0x40'
    alert_rule_test:
      - eval_time: 5m
        alertname: AgentHighErrorRatio
        exp_alerts: []
```

Run:

```bash
promtool test rules test.yml
```

**You should see:** a pass, with no mismatch listed. The exact wording of the success line was not verified. Two points about the expected alert, from the unit-testing page (`resources.md` fact 79). First, `exp_labels` and `exp_annotations` are the expanded labels and annotations of the alert, and the labels include the labels of the sample "without series `__name__` and `alertname`", so you do not write `alertname` in `exp_labels`. Second, the page's example lists every annotation with its expanded template text, and it gives no rule on whether leaving annotations out passes, so this test lists both of the rule's annotations. The `{{ $value }}` in the summary is expanded to the number the rule produced. We expect `0.5`, because requests and errors rise in a fixed ratio, but we did not run it. If `promtool` reports a mismatch on the summary, read its diff and copy the exact expanded text it shows. In the second test, errors stay at 0 (`0x40` means `0` repeated 41 times), the ratio is 0, and nothing may fire.

**Why:** the `values` notation `a+bxn` gives `a, a+b, ... a+n*b`, so requests rise by 10 and errors by 5 every 15 seconds, a ratio of 0.5. You can now test an alert in seconds, instead of waiting minutes as in Section 3. Try breaking it: change the rule's threshold to `> 0.9` in a copy of the rule file, point the test at the copy, and confirm that the first test now fails. A test that cannot fail is not a test. ([unit-testing](https://prometheus.io/docs/prometheus/latest/configuration/unit_testing_rules/))

### 9.9 Read and write: Cloud Run, push versus scrape, exemplars, Grafana, online quality

37. Read lesson section 6 ("Hosted monitoring on Cloud Run"), section 3.18 and the "Online quality monitoring" paragraph. Do not deploy anything: a Cloud Run deployment needs a Google Cloud account with billing and could cost money. In `lab-notes.md` answer in a line or two each:

a. Which Cloud Run platform metrics would you use for the outer error rate and latency, and what unit is `request_latencies` in? What must you convert before comparing with a Prometheus seconds histogram? (The metric type names are in the lesson table.)
b. Why can the platform metrics not show your cost counter or turns per run? What does the page say to use instead?
c. The managed Prometheus sidecar scrapes port `8080`, path `/metrics`, every `30s` by default. What risk does low request volume add, and what does the page recommend?
d. Write the six environment variables you would set on an app to push metrics to a local Prometheus over OTLP, and the one flag Prometheus needs. (Check against lesson 3.18.) Which attribute must be unique per instance, and why?
e. Under the default `otlp.translation_strategy`, what happens to the dots in `gen_ai.invoke_agent.duration`? (Do not guess suffixes. The lesson says type and unit suffixes are added, but the exact final name was not verified.)
f. Which two parts of the exemplar story were not verified?
g. Online quality: why would you alert on a judge score at `severity: ticket`, and what two things does Langfuse say to review before activating an LLM-judge rule?

**You should see (check yourself):** (a) `request_count` by `response_code_class` and `request_latencies`, which is in milliseconds, so divide by 1000 before comparing. (b) They are platform metrics, with no knowledge of tokens, cost or turns. Use a sidecar (OpenTelemetry or Prometheus) or log-based metrics. (c) Scrapes can fail when CPU is throttled at low request volume. The page recommends instance-based billing (always-allocated CPU). (d) `OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf`, `OTEL_EXPORTER_OTLP_METRICS_ENDPOINT=http://localhost:9090/api/v1/otlp`, `OTEL_TRACES_EXPORTER=none`, `OTEL_LOGS_EXPORTER=none`, `OTEL_SERVICE_NAME`, and `OTEL_RESOURCE_ATTRIBUTES=service.instance.id=...`. (`OTEL_METRIC_EXPORT_INTERVAL` is optional, default 60 s.) Prometheus needs `--web.enable-otlp-receiver`. `service.instance.id` must be unique per instance, because it becomes the `instance` label. (e) The dots become underscores. (f) A working exemplar example, and the Grafana steps to link an exemplar to a trace. (g) Judge-score alerts are noisy and each sampled run costs money. Review the last seven days of matching volume, and the estimated cost, lowering the sampling rate if needed.

38. Optional, needs Docker: start Grafana and add Prometheus as a data source as in lesson section 6 ("Grafana"). Check readiness first:

```bash
curl -s http://localhost:9090/-/ready
```

**You should see:** a short text reply saying Prometheus is ready (the exact wording was not verified). If Grafana runs in a container, use `http://host.docker.internal:9090` as the server URL, not `localhost`, because `localhost` is the Grafana container. Building panels from PromQL, provisioning and Grafana-managed alerts were not verified, so this lab stops at a working data source. The Prometheus web page is enough for the lab's outcome.

### 9.10 Notes for Section 9

39. Add to `lab-notes.md`: (1) the budget percentages from Step 27 and which one surprised you; (2) the merged p95 versus the averaged p95 from Step 28 and the one-line reason; (3) your answer to the cost question in 9.3; (4) the time the fast-burn alert took to fire and to clear in Step 33, and the answer to item 4 there; (5) the `ALERTS` rows from Step 35d; (6) the result of the `promtool` test, and how you broke it on purpose. Then do 9.11 below and add its notes (Step 44).

### 9.11 Alertmanager end to end: notification, resolved message, silence (added 2026-11, deepening)

Until now routing was an offline toy (Step 31). Here you run the real Alertmanager, tell Prometheus where it is, and watch a POST arrive. Do Steps 32 to 36 first, so that `agent_alerts.yml` holds the Step 35 rules and the cost threshold is back at `2`. **Cost:** none. You need five terminals; call them T1 (service), T2 (Prometheus), T3 and T4 (two listeners), T5 (Alertmanager). The lab timings below are lesson values, short on purpose.

40. Get Alertmanager and write its config.

Download Alertmanager from https://prometheus.io/download/ (version 0.35.1 was listed as latest on 2026-11-24) and unpack it next to the Prometheus folder, as in Step 2. The README starts it with `./alertmanager --config.file=<your_file>` (`resources.md` fact 76). The name of the binary inside the release archive was not confirmed, so look in the unpacked folder and write down its full path:

```bash
export AM=~/lab-13-8/alertmanager-<your-version-and-platform>/alertmanager
```

Save this as `~/lab-13-8/work/alertmanager.yml`. It is lesson Part 6 with three changes: shorter timers so you can watch, `AgentTargetDown` is `critical` (as in Step 35) so the route must take both values, and two child routes with `=` instead of a regex.

```yaml
route:
  receiver: default
  group_by: [alertname]
  group_wait: 10s        # lesson value (default 30s)
  group_interval: 30s    # lesson value (default 5m)
  repeat_interval: 1h    # lesson value (default 4h)
  routes:
    - matchers: ['severity="page"']
      receiver: pager
    - matchers: ['severity="critical"']
      receiver: pager
receivers:
  - name: default
    webhook_configs:
      - url: http://localhost:5001/
  - name: pager
    webhook_configs:
      - url: http://localhost:5002/
inhibit_rules:
  - source_matchers: ['alertname="AgentTargetDown"']
    target_matchers: ['severity="page"']
    equal: ['job']
```

**Why:** the child routes send `page` and `critical` alerts to `pager`. Without the second route, the dead-service alert (`critical`) would fall through to `default`, and the person on call would never be paged for it. All keys are documented on the Alertmanager configuration page (facts 65, 66, 68). `send_resolved` is not written because it defaults to true for webhooks (fact 68).

41. Write a listener, then connect Prometheus to Alertmanager.

Save as `~/lab-13-8/work/hook.py`. It is the lesson Part 6 listener, with the port as an argument and a shorter printout. Standard library only, no authentication, a learning prototype.

```python
import json, sys
from http.server import BaseHTTPRequestHandler, HTTPServer

class Hook(BaseHTTPRequestHandler):
    def do_POST(self):
        raw = self.rfile.read(int(self.headers.get("Content-Length", 0))).decode()
        data = json.loads(raw)
        print(f"POST on port {PORT}: receiver={data.get('receiver')} status={data.get('status')}", flush=True)
        for a in data.get("alerts", []):
            print(f"  {a['status']:<8} {a['labels'].get('alertname')} severity={a['labels'].get('severity')} "
                  f"startsAt={a.get('startsAt')} endsAt={a.get('endsAt')}", flush=True)
        self.send_response(200)
        self.end_headers()

PORT = int(sys.argv[1])
HTTPServer(("localhost", PORT), Hook).serve_forever()
```

Then add this block at the top level of `prometheus.yml` (beside `global`, `rule_files` and `scrape_configs`). It is the example from the Alertmanager README (`resources.md` fact 75). The Prometheus configuration page shows only the skeleton `alerting: alertmanagers: [ - <alertmanager_config> ... ]`, so the `static_configs` form comes from the README.

```yaml
alerting:
  alertmanagers:
    - static_configs:
        - targets: ['localhost:9093']
```

**Why:** the rules only evaluate. This block is the only thing that tells Prometheus where to send a firing alert. Port 9093 is Alertmanager's default web and API port (fact 76). Without the block the alert still fires in Prometheus and shows in `ALERTS`, but no notification can ever leave it, which is exactly where Sections 3 to 8 stopped.

Start everything, each in its own terminal. Run `export AM=...` and `export PROM=...` in the terminals that need them.

```bash
# T3
cd ~/lab-13-8/work && source .venv/bin/activate && python hook.py 5001
# T4
cd ~/lab-13-8/work && source .venv/bin/activate && python hook.py 5002
# T5
cd ~/lab-13-8/work && $AM --config.file=alertmanager.yml
# T1: start agent_service.py again if it is stopped (no FAULT_* file present)
# T2: stop Prometheus with Ctrl+C, then start it again with the step 8 command
```

A change to `prometheus.yml` needs a Prometheus restart (the brief does not cover reloading that file).

**You should see:** T3 and T4 print nothing yet. T5 prints log lines and keeps running. If it exits at once, read the message: it should name the config file and the problem. Open `http://localhost:9093/`: the Alertmanager page loads (fact 76) and lists no alerts. Alertmanager also opens a cluster listener on port 9094 by default (fact 76), so if T5 reports a port clash, look for another program using 9093 or 9094.

42. Make one alert fire, and read the POST.

```bash
cd ~/lab-13-8/work
touch FAULT_ERROR
```

Wait for `AgentHighErrorRatio` to go pending, then firing in Prometheus (roughly 1.5 to 3 minutes, as in Step 12). Refresh `http://localhost:9093/`.

**You should see, in order:**

1. In Prometheus, `ALERTS` shows `AgentHighErrorRatio` with `alertstate="firing"`, as in Step 13.
2. On the Alertmanager page, the alert appears (the exact page layout was not verified).
3. About `group_wait` (10 seconds) after it arrives at Alertmanager, **T4 prints one POST** (the `pager` receiver, because the label is `severity="page"`):

```text
POST on port 5002: receiver=pager status=firing
  firing   AgentHighErrorRatio severity=page startsAt=<a timestamp> endsAt=<a timestamp>
```

T3 (the `default` receiver) stays silent. The exact `endsAt` value while firing was not verified, so just copy what you see.

Now repair the service and wait for the alert to clear in Prometheus (about 2 minutes, as in Step 14):

```bash
rm FAULT_ERROR
```

4. **You should see** a second POST in T4 with `status=resolved` and the alert's `status` also `resolved`, and an `endsAt` time near when it cleared. It arrives because `send_resolved` defaults to true for webhooks (fact 68). How long after the clear it arrives depends on Alertmanager's grouping timers. We expect within roughly `group_interval` (30 seconds) plus a scrape and an evaluation, but we did not verify the exact timing, so write down what you saw.

**Why:** this is the last link in the chain from lesson section 4: rule fires, Prometheus sends to Alertmanager, Alertmanager routes by `severity`, groups, waits `group_wait`, and POSTs JSON to the receiver. The resolved message is the other half of a notification: a person who was paged must be told that it ended. Paste both printouts into `lab-notes.md`.

43. Create a silence and watch what it does. The only documented facts about silences are that they "mute alerts for a given time" and that they are configured in the Alertmanager web interface (fact 67), plus the single README line `amtool silence add alertname=Test_Alert` (fact 77). The silence form's field names, the layout of the page and the `amtool` options were not read on any page. So in this step you read the form yourself and record what it asks. Do not rely on the field names below as fact. They are what we expect to see.

a. Make sure no `FAULT_ERROR` file exists and the previous alert has resolved. Open `http://localhost:9093/` and find the way to create a new silence (a "New Silence" or "Silence" button is what we expect). **Write down every field the form shows.** We expect: one or more **matchers** (a label name and a value, with an operator like those in fact 65), a **start** and an **end** or a duration, a **creator** and a **comment**.

b. Create this silence: matcher `alertname` equal to `AgentHighErrorRatio`; duration about 15 minutes; creator set to your initials; comment `lab step 43: testing silences`. Do not put anything secret in the comment.

c. Plant the fault again: `touch FAULT_ERROR`. Wait about 4 minutes.

**You should see (expected, not verified):** in Prometheus the alert goes pending, then firing, and `ALERTS` lists it exactly as before, because the silence lives in Alertmanager and Prometheus knows nothing about it (our reasoning from the roles in fact 17). In Alertmanager the alert is shown as silenced or hidden (the wording was not verified), and **no POST arrives in T4** for `AgentHighErrorRatio`, although more than `group_wait` has passed.

d. While the fault is still on, find the silence in the web interface and expire it (an "Expire" button is what we expect). Wait about 2 minutes.

**You should see (expected, not verified):** the silence is shown as expired, and a POST with `status=firing` now arrives in T4, because the alert has been firing the whole time and is no longer muted. If nothing arrives after 2 minutes, record what you saw and how long you waited. That is data, not a failure of the lab.

e. Remove the fault (`rm FAULT_ERROR`) and wait for the resolved POST.

f. Answer in `lab-notes.md`, one or two lines each:
- A silence and an inhibit rule both mute alerts. Which one is written in the config file and keyed on another firing alert's labels (fact 66)? Which one is created by a person in the web interface for a given time (fact 67)?
- `mute_time_intervals` is also a route setting (fact 65). It is set in the config file, like inhibition, and is not inherited by child routes. How time intervals are defined was not read, so say only what you can: is it something a person creates in the middle of an incident?
- Why does the lesson's advice say to time-box silences and record who set them (resources section 7, team advice)? What would go wrong with a 30-day silence on `AgentHighErrorRatio` and no comment?
- The silence matched on `alertname` only. What would it also have muted, if another service shared that alert name? How would you narrow it with a second matcher?

**Why:** a silence is the right tool when you know about a problem and do not want repeated notifications while you fix it, or during planned work. It is time-limited by design, and it hides notifications, not the problem: `ALERTS` still shows the alert firing. The risk is a forgotten silence that hides a real incident, which is why a comment and a creator matter.

44. Add to `lab-notes.md`: (1) the two POST printouts from Step 42; (2) the list of fields the silence form showed, marking which matched our expectation; (3) what happened when the silence was expired, and how long it took; (4) one sentence on what the `alerting` block does and what happens without it.

Stop T1 to T5 with Ctrl+C when done.

Clean up as in Step 21. Keep `agent_slo.yml`, the updated `agent_alerts.yml`, `alertmanager.yml`, `hook.py` and `test.yml`: topic 13.9 and the module lab can reuse them.
