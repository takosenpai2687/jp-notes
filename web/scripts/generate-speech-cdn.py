#!/usr/bin/env python3
"""
Batch-generate 48kbps 24kHz mono MP3 Japanese speech for all N5-N1 vocabulary words and examples
using Microsoft edge-tts (ja-JP-NanamiNeural).

Output structure (ready to upload to Aliyun OSS at jp-notes/speech/):
  web/cdn-bundle/speech/word/<utf8_hex(reading)>.mp3
  web/cdn-bundle/speech/ex/<tatoeba_id>.mp3

Features:
  - Deduplicates readings across N5-N1 and examples by tatoeba_id
  - Full resume support (skips any existing file > 256 bytes)
  - Atomic write (.tmp -> rename) so interrupted runs never leave corrupt MP3s
  - Safe concurrency (default 6 workers) + exponential backoff retry on throttle/errors
"""

import argparse
import asyncio
import json
import os
import random
import sys
import time
from pathlib import Path
import edge_tts

VOICE = "ja-JP-NanamiNeural"
WEB_ROOT = Path(__file__).resolve().parent.parent
VOCAB_DIR = WEB_ROOT / "data" / "vocabulary"
OUT_ROOT = WEB_ROOT / "cdn-bundle" / "speech"
WORD_DIR = OUT_ROOT / "word"
EX_DIR = OUT_ROOT / "ex"


def utf8_hex(text: str) -> str:
    return text.encode("utf-8").hex()


def collect_tasks() -> list[tuple[str, Path, str]]:
    """Returns list of (text, dest_path, kind)."""
    seen_readings: dict[str, Path] = {}
    seen_examples: dict[int, tuple[str, Path]] = {}

    for lvl in ("n5", "n4", "n3", "n2", "n1"):
        data = json.loads((VOCAB_DIR / f"{lvl}.json").read_text(encoding="utf-8"))
        for w in data:
            reading = (w.get("reading") or "").strip()
            if reading and reading not in seen_readings:
                seen_readings[reading] = WORD_DIR / f"{utf8_hex(reading)}.mp3"
            for ex in w.get("examples") or []:
                tid = ex.get("tatoeba_id")
                ja = (ex.get("ja") or "").strip()
                if tid is not None and ja and tid not in seen_examples:
                    seen_examples[tid] = (ja, EX_DIR / f"{tid}.mp3")

    tasks: list[tuple[str, Path, str]] = []
    for reading, dst in seen_readings.items():
        tasks.append((reading, dst, "word"))
    for tid, (ja, dst) in seen_examples.items():
        tasks.append((ja, dst, "ex"))
    return tasks


async def synthesize_one(
    sem: asyncio.Semaphore,
    text: str,
    dst: Path,
    max_retries: int = 5,
    delay_ms: int = 80,
) -> tuple[bool, str]:
    tmp = dst.with_suffix(".mp3.tmp")
    async with sem:
        for attempt in range(1, max_retries + 1):
            try:
                comm = edge_tts.Communicate(text, VOICE)
                await comm.save(str(tmp))
                if tmp.exists() and tmp.stat().st_size > 256:
                    os.replace(tmp, dst)
                    if delay_ms > 0:
                        await asyncio.sleep((delay_ms + random.randint(0, 60)) / 1000.0)
                    return True, ""
                raise RuntimeError("Empty audio output")
            except Exception as err:
                if tmp.exists():
                    try:
                        tmp.unlink()
                    except OSError:
                        pass
                if attempt == max_retries:
                    return False, f"{dst.name}: {err}"
                backoff = min(20.0, (1.5 ** attempt) + random.uniform(0.2, 1.0))
                await asyncio.sleep(backoff)
    return False, f"{dst.name}: exhausted retries"


async def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--concurrency", type=int, default=6)
    parser.add_argument("--delay-ms", type=int, default=80)
    parser.add_argument("--kind", choices=["all", "word", "ex"], default="all")
    args = parser.parse_args()

    WORD_DIR.mkdir(parents=True, exist_ok=True)
    EX_DIR.mkdir(parents=True, exist_ok=True)

    all_tasks = collect_tasks()
    if args.kind != "all":
        all_tasks = [t for t in all_tasks if t[2] == args.kind]

    pending = [(text, dst, k) for (text, dst, k) in all_tasks if not (dst.exists() and dst.stat().st_size > 256)]
    skipped = len(all_tasks) - len(pending)
    total = len(all_tasks)
    words_total = sum(1 for t in all_tasks if t[2] == "word")
    ex_total = sum(1 for t in all_tasks if t[2] == "ex")

    print(
        f"[speech-gen] Total unique clips: {total} (words={words_total}, examples={ex_total}) | "
        f"Already done: {skipped} | Pending: {len(pending)} | Concurrency: {args.concurrency}",
        flush=True,
    )
    if not pending:
        print("[speech-gen] All clips already exist!", flush=True)
        return 0

    sem = asyncio.Semaphore(args.concurrency)
    started = time.time()
    done = 0
    failed_items: list[str] = []

    async def worker(item: tuple[str, Path, str]):
        nonlocal done
        text, dst, _ = item
        ok, err = await synthesize_one(sem, text, dst, delay_ms=args.delay_ms)
        done += 1
        if not ok:
            failed_items.append(err)
        if done % 250 == 0 or done == len(pending):
            elapsed = max(0.1, time.time() - started)
            rate = done / elapsed
            eta_min = (len(pending) - done) / max(0.1, rate) / 60.0
            print(
                f"[speech-gen] Progress: {skipped + done}/{total} (+{done}/{len(pending)}) | "
                f"{rate:.1f} clips/s | ETA: {eta_min:.1f} min | Failed: {len(failed_items)}",
                flush=True,
            )

    # Process in waves of 500 tasks to keep memory flat
    wave_size = 500
    for i in range(0, len(pending), wave_size):
        wave = pending[i : i + wave_size]
        await asyncio.gather(*(worker(item) for item in wave))

    total_bytes = sum(f.stat().st_size for f in OUT_ROOT.rglob("*.mp3") if f.is_file())
    print(
        f"[speech-gen] FINISHED! Generated={done - len(failed_items)} | Failed={len(failed_items)} | "
        f"Total size={total_bytes / (1024 * 1024):.1f} MB",
        flush=True,
    )
    if failed_items:
        for e in failed_items[:20]:
            print(f"  [ERR] {e}", flush=True)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
