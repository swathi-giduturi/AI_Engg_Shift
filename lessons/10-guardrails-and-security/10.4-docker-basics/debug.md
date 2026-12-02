# 10.4 Debug task — the word tally that looks fine

**Time:** 30 to 45 minutes. **Cost:** nothing.

The files below look correct, and the image builds. But the owner wants these rules: the container reads one data folder and changes nothing on the host, it needs a scratch area, and no secret may be inside the image. It does not meet them. There are **4 faults**, each from the lesson's common mistakes (the fourth was added 2026-11, deepening). Find and fix each. Do not open `solution.md` until you have tried.

---

## Setup

Make a folder `tally/` with these files. All data is synthetic.

`data/notes.txt`:

```text
the quick brown fox jumps over the lazy dog
```

`.env` (fake):

```text
FAKE_KEY=not-a-real-secret
```

`requirements.txt`:

```text
# tally.py needs no extra package
```

`tally.py`:

```python
import json


def attempt(label, action):
    try:
        return True, action()
    except Exception as exc:
        print(f"{label}: FAILED ({type(exc).__name__})")
        return False, None


def read_notes():
    with open("/data/notes.txt") as f:
        return f.read()


def save_cache():
    with open("/data/last_count.txt", "w") as f:
        f.write("cache")


def write_scratch(count):
    with open("/tmp/tally.json", "w") as f:
        json.dump({"words": count}, f)
    return count


ok, text = attempt("read notes", read_notes)
if ok:
    count = len(text.split())
    ok_cache, _ = attempt("write cache to /data", save_cache)
    if ok_cache:
        print("cache written to /data")
    ok_scratch, _ = attempt("write scratch", lambda: write_scratch(count))
    if ok_scratch:
        print(f"words: {count}")
```

`Dockerfile`:

```dockerfile
FROM python:3.13-slim

WORKDIR /usr/src/app

COPY . .
RUN pip install --no-cache-dir -r requirements.txt

RUN groupadd -r app && useradd --no-log-init -r -g app app
USER app

CMD [ "python", "./tally.py" ]
```

`.dockerignore`:

```text
# keep local clutter out of the image
.venv
data
```

`run.sh`:

```bash
docker build -t tally .

docker run --rm --network none --read-only \
  --mount type=bind,source="$(pwd)"/data,target=/data \
  tally
```

Run it with `sh run.sh`. Run it through Docker, not with `python tally.py` on your own machine: the paths `/data` and `/tmp/tally.json` are meant for the container, and on the host the first read fails with `FileNotFoundError` before any symptom below appears. The intended result is: the notes are read, the write to `/data` is blocked, the scratch write works, and `words: 9` is printed.

---

## Symptoms

Report each symptom, find its cause, fix it, and show the check that proves your fix.

1. **A secrets file is inside the image.** After building, run `docker run --rm tally ls -a`. The listing includes `.env`. Anyone who gets the image gets the file.

2. **The host folder changes.** After `sh run.sh`, run `ls data`. A file named `last_count.txt` now sits in your real `data` folder, and the output includes the line `cache written to /data`. Check the mount with `docker inspect` on a long-running copy (lab step 11 shows how), look at `"RW"`, and say what you would change. (If your machine happens to block the write anyway, the `docker inspect` value is still the symptom: the limit is not set by your flags.)

3. **The program cannot finish its job.** Even in the original run, the output includes `write scratch: FAILED` and never prints `words: 9`.
4. **Every small edit makes the build slow (added 2026-11, deepening).** Run `docker build -t tally .` twice with no change: the second build reuses everything. Now add one comment line to the end of `tally.py` and build again. The `RUN pip install` step runs again instead of being reused. In a real project with large dependencies, each edit would cost minutes. Prove it with the build output, and look at `docker image history tally`. (Run your Part B checker if you wrote it, and explain its output.)

---

## Rules for the fix

- Change as little as possible. Do not rewrite `tally.py`.
- Each fix must be small: one line, one added flag, or (for symptom 4) moving lines.
- After each fix, re-run the check that showed the symptom, and show the new result.
- Do not weaken any limit to make a symptom go away. The notes folder must stay read-only and the network must stay off.

Then answer in one sentence each: which lesson mistake does each symptom match, and how would you have caught it before running anything?
