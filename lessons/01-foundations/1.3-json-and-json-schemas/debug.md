Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_booking.py`, `repro.py` and the outputs stated for them.

# 1.3 Debug task — the meeting-room booking handler

A colleague wrote this request handler and says it is finished. A normal booking request works. It has **4 planted faults** (the fourth was added 2026-11, deepening). Each fault is a mistake covered in `lesson.md`.

Your job: find the four faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all four, or have spent 30 minutes on one.

**Time:** about 30 to 45 minutes.

**Cost:** none. No API, no key, no account.

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). It already has `jsonschema`.

All data is synthetic and lives in memory.

---

## The code

Save this as `buggy_booking.py`.

```python
"""Meeting-room booking handler. Learning prototype."""
import json

from jsonschema import Draft202012Validator

BOOKINGS = []  # synthetic, in memory

SCHEMA = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "type": "object",
    "properties": {
        "room": {"enum": ["birch", "cedar", "maple"]},
        "date": {"type": "string", "pattern": "[0-9]{4}-[0-9]{2}-[0-9]{2}"},
        "attendees": {"type": "integer", "minimum": 1, "maximum": 12},
        "equipment": {
            "type": "array",
            "items": {"enum": ["projector", "whiteboard", "camera"]},
            "uniqueItems": True,
        },
        "duration_minutes": {
            "description": "Length of the booking in minutes, in steps of 15.",
            "type": "integer",
            "minimum": 15,
            "maximum": 240,
            "multipleOf": 15,
            "default": 60,
        },
    },
    "required": ["room", "date"],
}
Draft202012Validator.check_schema(SCHEMA)
VALIDATOR = Draft202012Validator(SCHEMA)


def book_room(room, date, attendees, equipment, duration_minutes):
    """Stand-in for the real booking system."""
    booking = {
        "room": room,
        "date": date,
        "attendees": attendees,
        "equipment": equipment,
        "duration_minutes": duration_minutes,
    }
    BOOKINGS.append(booking)
    return booking


def handle_request(text):
    """Check one booking request (JSON text) and book the room if it is valid."""
    data = json.loads(text)
    errors = sorted(VALIDATOR.iter_errors(data), key=str)
    if errors:
        return "REJECTED: " + "; ".join(
            f"{e.json_path} [{e.validator}] {e.message}" for e in errors
        )
    booking = book_room(
        data["room"],
        data["date"],
        data.get("attendees", 2),   # by design: a booking is for 2 people unless stated
        data.get("equipment", []),
        data.get("duration_minutes"),   # the schema's default fills this in when it is left out
    )
    return "BOOKED: " + json.dumps(booking)
```

The intended rules, as the colleague wrote them down:

- `room` is one of three rooms, and must be given.
- `date` is a date written as four digits, a hyphen, two digits, a hyphen, two digits, such as `2026-12-01`, **and nothing else**. It must be given.
- `attendees` is a whole number from 1 to 12. If it is left out, the booking is for 2 people.
- `equipment` is a list of known items with no repeats. It may be left out.
- `duration_minutes` is a whole number of minutes from 15 to 240, in steps of 15. If it is left out, the booking is for 60 minutes.
- Nothing else may be sent.

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** A client program lost its connection half-way through sending a request. The handler did not answer with a rejection. It died with a Python traceback, and the service was down until someone restarted it.

**Symptom 2.** A user asked for the cedar room for 8 people. The reply was `BOOKED`, with no warning. On the day, the room was set up for 2. The user's request, copied from the log, was:

```json
{"room": "cedar", "date": "2026-12-01", "attendes": 8}
```

**Symptom 3.** The nightly calendar export failed. One stored booking had this as its date: `2026-12-01 or the day after, whichever is free`. The handler had replied `BOOKED` to that request.

**Symptom 4** (added 2026-11, deepening). A user booked the birch room for 2026-12-02 and did not say how long. The reply was `BOOKED`. The colleague says the schema already says a missing duration means 60 minutes. The calendar showed the booking with no end time, and the stored record had no usable duration. The user's request was:

```json
{"room": "birch", "date": "2026-12-02"}
```

---

## Reproduce the symptoms

Save this as `repro.py` in the same folder.

```python
"""Reproduces the four symptoms. No network, no cost."""
import sys

from buggy_booking import BOOKINGS, handle_request

REQUESTS = {
    "0": '{"room": "birch", "date": "2026-12-01", "attendees": 4, "equipment": ["projector"], "duration_minutes": 45}',
    "1": '{"room": "cedar", "date": "2026-12-',
    "2": '{"room": "cedar", "date": "2026-12-01", "attendes": 8}',
    "3": '{"room": "maple", "date": "2026-12-01 or the day after, whichever is free"}',
    "4": '{"room": "birch", "date": "2026-12-02"}',
}

scenario = sys.argv[1] if len(sys.argv) > 1 else ""
if scenario not in REQUESTS:
    raise SystemExit("Usage: python repro.py 0|1|2|3|4")

print(handle_request(REQUESTS[scenario]))
print("bookings stored:", len(BOOKINGS))
```

Run each scenario:

```bash
python repro.py 0
python repro.py 1
python repro.py 2
python repro.py 3
python repro.py 4
```

**With the code as given:**

| Scenario | What you see |
|---|---|
| 0 (a normal request) | A line starting `BOOKED:` for the birch room with 4 attendees and `"duration_minutes": 45`, then `bookings stored: 1` |
| 1 | A traceback. Its last line names `JSONDecodeError` |
| 2 | A line starting `BOOKED:` that shows `"attendees": 2` (and `"duration_minutes": null`), then `bookings stored: 1` |
| 3 | A line starting `BOOKED:` that shows the long text as the date (and `"duration_minutes": null`), then `bookings stored: 1` |
| 4 | A line starting `BOOKED:` for the birch room that shows `"duration_minutes": null`, then `bookings stored: 1` |

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the four faults in `buggy_booking.py`. Change as little as you can. Do not rewrite the handler, and do not change the intended rules.
3. Prove each fix by running the five scenarios again.

**When all four are fixed, you should see:**

| Scenario | Output |
|---|---|
| 0 | Unchanged: `BOOKED:` for the birch room with 4 attendees and 45 minutes, and `bookings stored: 1` |
| 1 | One line starting `REJECTED:` that says the text is not JSON. No traceback. `bookings stored: 0` |
| 2 | One line starting `REJECTED:` that names the keyword responsible in square brackets. `bookings stored: 0` |
| 3 | One line starting `REJECTED:` that names the keyword responsible in square brackets. `bookings stored: 0` |
| 4 | `BOOKED:` for the birch room with a duration of 60 minutes, and `bookings stored: 1` |

4. Find the common mistakes list in `lesson.md` and write down which numbered mistake each fault matches.
5. One more question to answer in writing: after your fixes, would a request with the date `2026-99-99` be booked? Is that a fifth fault? Give your reasoning in one or two sentences.

Then compare your work with `solution.md`.
