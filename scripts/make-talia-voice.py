"""Generate Talia's six broadcast lines with Kokoro (open-source TTS, Apache-2.0).

Usage: <python with kokoro-onnx + soundfile> scripts/make-talia-voice.py <model-dir> [voice]
Writes public/voice/talia-1.m4a … talia-6.m4a (AAC via macOS afconvert).
"""

import pathlib
import subprocess
import sys
import tempfile

import soundfile as sf
from kokoro_onnx import Kokoro

LINES = [
    "Good evening, swipers! Fresh pools just dropped. Let's see what's hot.",
    "Our safety desk checks six things before you can even blink. I blinked. They were done.",
    "Honeypot? Freeze authority? Red card. Hidden. You'll never even see it.",
    "Too busy for charts? I'll give you fifteen seconds. Tops. Starting... now.",
    "Like what you see? Swipe right. One dollar. Your wallet, your call.",
    "And that's the news! Swipe up, tap Share, and your friends get a Blink link "
    "to buy with their own wallet. Good night!",
]

model_dir = pathlib.Path(sys.argv[1])
voice = sys.argv[2] if len(sys.argv) > 2 else "af_heart"
out_dir = pathlib.Path(__file__).resolve().parent.parent / "public" / "voice"
out_dir.mkdir(parents=True, exist_ok=True)

kokoro = Kokoro(str(model_dir / "kokoro-v1.0.onnx"), str(model_dir / "voices-v1.0.bin"))
with tempfile.TemporaryDirectory() as tmp:
    for i, line in enumerate(LINES, 1):
        samples, rate = kokoro.create(line, voice=voice, speed=0.96, lang="en-us")
        wav = pathlib.Path(tmp) / f"talia-{i}.wav"
        sf.write(wav, samples, rate, subtype="PCM_16")
        out = out_dir / f"talia-{i}.m4a"
        subprocess.run(
            ["afconvert", "-f", "m4af", "-d", "aac", "-b", "64000", str(wav), str(out)],
            check=True,
        )
        print(f"{out.name}: {len(samples) / rate:.1f}s")
