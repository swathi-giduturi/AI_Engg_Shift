Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_service.py`, `buggy_alerts.yml`, `prometheus.yml` and the results stated for them.

# 13.8 Debug task — the alerts that do not work

A colleague set up monitoring for a service and says it is finished. It runs and the metrics look fine. It has **4 planted faults** (the fourth was added 2026-11, deepening). Each one matches a common mistake from `lesson.md` section 8.

Your job: find the four faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all four, or have spent 30 minutes on one.

**Time:** about 45 minutes. Most of it is waiting for Prometheus.

**Cost:** none. The service simulates its runs and calls no model. No API key is needed.

All data is synthetic. Use the same virtual environment and Prometheus download as the lab. Work in a new folder, for example `~/lab-13-8/debug`.

---

## The code

Save this as `buggy_service.py`.

```python
"""Simulated agent service with metrics. Learning prototype."""
import random
import time
from pathlib import Path

from prometheus_client import Counter, Histogram, start_http_server

REQUESTS = Counter('requests_total', 'Requests handled', namespace='bugsvc')
ERRORS = Counter('errors_total', 'Requests that failed', namespace='bugsvc')
COST = Counter('cost_usd_total', 'Estimated spend in USD', namespace='bugsvc')
LATENCY = Histogram('request_duration_seconds', 'Request latency', namespace='bugsvc')


def read_number(filename, default):
    """Controls for the test: a number in a small text file, or a default."""
    try:
        return float(Path(filename).read_text().strip())
    except (OSError, ValueError):
        return default


def one_request():
    REQUESTS.inc()
    LATENCY.observe(random.uniform(15, 45))   # simulated run time in seconds, no sleep
    if random.random() * 100 < read_number('error_pct.txt', 2):
        ERRORS.inc()
        return
    COST.inc(0.0002 * read_number('cost_x.txt', 1))


if __name__ == '__main__':
    start_http_server(8002)   # metrics at http://localhost:8002/metrics
    while True:
        for _ in range(int(read_number('traffic.txt', 1))):
            one_request()
        time.sleep(1)
```

Save this as `prometheus.yml`.

```yaml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

rule_files:
  - buggy_alerts.yml

scrape_configs:
  - job_name: bugsvc
    static_configs:
      - targets: ['localhost:8002']
```

Save this as `buggy_alerts.yml`.

```yaml
groups:
- name: bugsvc
  rules:
  - alert: BugsvcErrors
    expr: increase(bugsvc_errors_total[2m]) > 10
    for: 1m
    labels:
      severity: page
    annotations:
      summary: "Errors in the last 2 minutes: {{ $value }}"
      first_check: "Was there a release? Then read failed traces."
  - alert: BugsvcSlowP95
    expr: histogram_quantile(0.95, rate(bugsvc_request_duration_seconds_bucket[2m])) > 30
    for: 1m
    labels:
      severity: page
    annotations:
      summary: "p95 latency is {{ $value }} seconds (limit 30)"
      first_check: "Compare span durations in a slow trace."
  - alert: BugsvcCostOverBudget
    expr: increase(bugsvc_cost_usd[10m]) > 5
    labels:
      severity: ticket
    annotations:
      summary: "Spent {{ $value }} USD in 10 minutes (budget 5)"
      first_check: "Has traffic risen, or has cost per request risen?"
  - alert: BugsvcTargetDown
    expr: up{job="bugsvc"} == 0
    for: 1m
    labels:
      severity: page
    annotations:
      summary: "bugsvc cannot be scraped"
      first_check: "Is the service running? Open its /metrics page."
```

---

## How to run and test

Terminal 1, from the debug folder: `python buggy_service.py`.
Terminal 2, from the same folder: start Prometheus with `--config.file=prometheus.yml` as in the lab. After you edit a rule file or `prometheus.yml`, stop Prometheus (Ctrl+C) and start it again. After you edit the Python file, restart the service.

You control the simulated service with small text files in the same folder. Each holds one number. Delete a file to return to its default.

| File | Meaning | Default |
|---|---|---|
| `traffic.txt` | requests per second | 1 |
| `error_pct.txt` | percent of requests that fail | 2 |
| `cost_x.txt` | multiplier on cost per request | 1 |

Example: `echo 20 > traffic.txt`.

Normal running (traffic 1, 2% errors, cost x1) has healthy errors and cost. Run times are simulated at 15 to 45 seconds, so latency is always slow in this task, on purpose: the slow alert is the one that should fire in normal running once it is fixed.

---

## The symptoms

These are written as bug reports from the person on call. They describe what was seen, not the cause.

**Symptom 1.** "The page `BugsvcErrors` fires every time the service gets busy. We set `traffic.txt` to 20 with `error_pct.txt` at 2, so 98 of every 100 requests work, and it still paged after a few minutes. Yet nothing is wrong with the service. People have started to ignore this page."

**Symptom 2.** "Our users say answers take 15 to 45 seconds. We set the slow alert to fire above 30 seconds. It never fires. When I run the p95 expression from the rule in the Prometheus query box, it always gives exactly `10`, however slow the runs are."

**Symptom 3.** "I set `cost_x.txt` to 200 to simulate a runaway loop. Graphing `bugsvc_cost_usd_total` shows spend climbing fast. But `BugsvcCostOverBudget` stays inactive for ever. When I paste its expression into the query box I get 'Empty query result'."

**Symptom 4 (added 2026-11, deepening).** "We tested `BugsvcTargetDown` last month by stopping the service, and it paged, so we thought we were covered. Then during a clean-up someone renamed the job in `prometheus.yml` (to `bugsvc_v2`) and restarted Prometheus. The graphs of `bugsvc_requests_total` looked fine. Later the service crashed and nobody was paged. To reproduce: change `job_name` to `bugsvc_v2`, restart Prometheus, then stop the service. The Alerts view shows every rule inactive, for as long as you wait."

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible (for symptom 4, the rule or rules that are missing). Do this before you change any code.
2. Fix the four faults. Change as little as you can. Do not rewrite the service.
3. Prove each fix.

**When all four are fixed, you should see:**

| Test | Result |
|---|---|
| Normal running (no files) for 15 minutes | `BugsvcErrors` and `BugsvcCostOverBudget` stay inactive. (`BugsvcSlowP95` is meant to fire, see below.) |
| `traffic.txt` = 20, `error_pct.txt` = 2 | `BugsvcErrors` does not fire. |
| `traffic.txt` = 1, `error_pct.txt` = 50 | `BugsvcErrors` goes pending, then firing, within about 3 minutes. |
| Normal running, p95 expression in the query box | A number above 30, and not exactly 10. `BugsvcSlowP95` fires within about 4 minutes. |
| `cost_x.txt` = 200 | `BugsvcCostOverBudget` fires within about 5 minutes. |
| `job_name` renamed to `bugsvc_v2` in `prometheus.yml`, Prometheus restarted, service then stopped (symptom 4) | An alert goes pending, then firing, within about 3 to 4 minutes, and its name tells the person that the scrape target is missing from the configuration, not merely failing. Rename the job back afterwards. |

The cost alert may also fire when traffic is high and cost is normal. Test it at traffic 1.

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.

Then compare your work with `solution.md`.
