"""Generate the six-part CEFR listening paper from src/data/listeningScript.json.

Requirements (already installed for this project):
  python -m pip install --user edge-tts imageio-ffmpeg

Run from the project root:
  python tools/generate_listening_audio.py
"""

from __future__ import annotations

import asyncio
import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

import edge_tts
import imageio_ffmpeg

ROOT = Path(__file__).resolve().parents[1]
SCRIPT_PATH = ROOT / "src" / "data" / "listeningScript.json"
OUTPUT_PATH = ROOT / "public" / "audio" / "cefr-listening-paper.mp3"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def run(cmd: list[str]) -> None:
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        raise RuntimeError(result.stderr[-4000:] or result.stdout[-4000:])


def make_silence(path: Path, seconds: float) -> None:
    run(
        [
            FFMPEG,
            "-y",
            "-f",
            "lavfi",
            "-i",
            "anullsrc=r=24000:cl=mono",
            "-t",
            f"{seconds:.3f}",
            "-c:a",
            "libmp3lame",
            "-b:a",
            "48k",
            str(path),
        ]
    )


async def render_cue(cue: dict, target: Path) -> None:
    voice = cue.get("voice", "en-GB-SoniaNeural")
    text = cue["text"]
    last_error: Exception | None = None
    for attempt in range(3):
        try:
            communicate = edge_tts.Communicate(text, voice)
            await communicate.save(str(target))
            if target.exists() and target.stat().st_size > 1000:
                return
            raise RuntimeError("edge-tts produced an empty or tiny file")
        except Exception as exc:  # noqa: BLE001 - retry transient service failures
            last_error = exc
            await asyncio.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"Could not render cue: {text[:80]!r}") from last_error


async def main() -> None:
    cues = json.loads(SCRIPT_PATH.read_text(encoding="utf-8"))
    if not OUTPUT_PATH.parent.exists():
        OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)

    temp_dir = Path(tempfile.mkdtemp(prefix="cefr-listening-"))
    concat_entries: list[Path] = []
    silence_cache: dict[int, Path] = {}
    try:
        lead = temp_dir / "lead.mp3"
        make_silence(lead, 0.9)
        concat_entries.append(lead)

        for index, cue in enumerate(cues, start=1):
            print(f"[{index:02d}/{len(cues)}] {cue['speaker']}: {cue['text'][:70]}...")
            cue_path = temp_dir / f"cue-{index:03d}.mp3"
            await render_cue(cue, cue_path)
            concat_entries.append(cue_path)

            pause_ms = int(cue.get("pauseAfterMs", 350))
            if pause_ms > 0:
                if pause_ms not in silence_cache:
                    silence_path = temp_dir / f"silence-{pause_ms}.mp3"
                    make_silence(silence_path, pause_ms / 1000)
                    silence_cache[pause_ms] = silence_path
                concat_entries.append(silence_cache[pause_ms])

        tail = temp_dir / "tail.mp3"
        make_silence(tail, 1.0)
        concat_entries.append(tail)

        concat_file = temp_dir / "concat.txt"
        concat_file.write_text(
            "\n".join(f"file '{path.as_posix()}'" for path in concat_entries),
            encoding="utf-8",
        )

        print("Concatenating and encoding final MP3...")
        run(
            [
                FFMPEG,
                "-y",
                "-f",
                "concat",
                "-safe",
                "0",
                "-i",
                str(concat_file),
                "-ar",
                "24000",
                "-ac",
                "1",
                "-b:a",
                "48k",
                str(OUTPUT_PATH),
            ]
        )

        probe = subprocess.run(
            [FFMPEG, "-i", str(OUTPUT_PATH)],
            capture_output=True,
            text=True,
        )
        match = re.search(r"Duration: (\d+):(\d+):(\d+\.\d+)", probe.stderr)
        if match:
            hours, minutes, seconds = match.groups()
            total = int(hours) * 3600 + int(minutes) * 60 + float(seconds)
            print(
                f"Wrote {OUTPUT_PATH} ({OUTPUT_PATH.stat().st_size / 1_000_000:.2f} MB, "
                f"{int(total // 60):02d}:{total % 60:04.1f})"
            )
        else:
            print(f"Wrote {OUTPUT_PATH} ({OUTPUT_PATH.stat().st_size} bytes)")
    finally:
        shutil.rmtree(temp_dir, ignore_errors=True)


if __name__ == "__main__":
    asyncio.run(main())
