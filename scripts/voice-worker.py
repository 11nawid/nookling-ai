"""Clear, local Kokoro TTS with model-predicted phoneme timing.

The old experimental voice clones are preserved in clone-voice-worker.py and
references/; they are not loaded or reused by this intelligibility-first engine.
"""
from __future__ import annotations
import base64
import hashlib
import json
import os
from pathlib import Path
import queue
import sys
import threading
import time
import numpy as np
import onnxruntime as ort
from kokoro_onnx import Kokoro

ROOT = Path(sys.argv[1]).resolve()
RATE = 24000
# Distinct, naturally voiced English presets; avoid exaggerated pitch shifting.
PROFILES = {
    "cobalt": ("af_heart", 1.04, "en-us"),
    "sunflower": ("af_bella", 1.06, "en-us"),
    "ginger": ("af_sky", 1.05, "en-us"),
    "blonde": ("af_nova", 1.04, "en-us"),
}
# Support the older executable's voice IDs during an upgrade.
ALIASES = {"english-1":"cobalt","cartoon":"sunflower","cartoon-2":"ginger"}


def send(**event):
    print(json.dumps(event, ensure_ascii=True, separators=(",", ":")), flush=True)


class ClearVoice:
    def __init__(self):
        folder = ROOT / "kokoro"
        model = folder / os.environ.get("AVATAR_VOICE_MODEL", "kokoro-v1.0.onnx")
        voices = folder / "voices-avatar.bin"
        if not voices.is_file(): voices = folder / "voices-v1.0.bin"
        if not model.is_file() or not voices.is_file():
            raise RuntimeError("Clear voices are not installed. Run scripts/setup-voices.ps1.")
        opts = ort.SessionOptions()
        opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        opts.intra_op_num_threads = max(1,min(int(os.environ.get("AVATAR_VOICE_THREADS", "8")), os.cpu_count() or 1))
        opts.inter_op_num_threads = 1
        opts.add_session_config_entry("session.intra_op.allow_spinning", "0")
        self.model = Kokoro.from_session(ort.InferenceSession(str(model), sess_options=opts, providers=["CPUExecutionProvider"]), str(voices))
        if not self.model.has_timings:
            raise RuntimeError("The voice model must expose phoneme durations.")
        self.version = "kokoro-clear-timed-v2:" + model.name
        self.cache = Path(os.environ.get("NOOKLING_VOICE_CACHE", str(ROOT / "clear-cache")))
        self.cache.mkdir(parents=True, exist_ok=True)

    def make(self, text, character):
        character=ALIASES.get(character,character)
        if character not in PROFILES or not text.strip() or len(text)>500:
            raise ValueError("Invalid avatar speech request")
        voice,speed,lang=PROFILES[character]
        key=hashlib.sha256(f"{self.version}:{voice}:{speed}:{lang}:{text}".encode()).hexdigest()
        path=self.cache / (key+".npz")
        if path.is_file():
            try:
                with np.load(path, allow_pickle=False) as saved:
                    pcm=saved["pcm"].copy(); timings=json.loads(str(saved["timings"].item()))
                if len(pcm)>0 and timings:
                    path.touch();return pcm,timings,True
            except (ValueError,KeyError,OSError):
                pass
        audio,rate,marks=self.model.create_timed(text,voice=voice,speed=speed,lang=lang,trim=True,sentence_pause=.16,clause_pause=.08)
        if rate!=RATE or not len(audio) or not marks:
            raise RuntimeError("The voice engine produced no timed speech")
        audio=np.asarray(audio,dtype=np.float32).reshape(-1)
        peak=float(np.max(np.abs(audio)))
        if not np.isfinite(peak) or peak<.001:
            raise RuntimeError("The voice engine returned silent speech")
        # Only normalize peak gain; do not distort or cut consonants or pauses.
        audio=audio*min(1.7,.94/peak)
        pcm=np.clip(audio*32767,-32760,32760).astype('<i2')
        timings=[[m.phoneme,round(float(m.start),4),round(float(m.end),4)] for m in marks if m.end>m.start]
        np.savez(path,pcm=pcm,timings=json.dumps(timings,ensure_ascii=True))
        for old in sorted(self.cache.glob('*.npz'),key=lambda x:x.stat().st_mtime,reverse=True)[100:]:
            old.unlink(missing_ok=True)
        return pcm,timings,False


def main():
    start=time.perf_counter();runtime=ClearVoice();send(kind="ready",seconds=round(time.perf_counter()-start,3),engine="kokoro")
    requests=queue.Queue();cancelled=set()
    def reader():
        for line in sys.stdin:
            try:
                job=json.loads(line)
                if "cancel" in job: cancelled.add(job["cancel"])
                else: requests.put(job)
            except ValueError: pass
        requests.put(None)
    threading.Thread(target=reader,daemon=True).start()
    while True:
        try: job=requests.get(timeout=75)
        except queue.Empty: break  # Release the entire model/runtime when the avatar is idle.
        if job is None: break
        ident=job.get("id");start=time.perf_counter(); heartbeat_stop=threading.Event()
        # Keep the Rust bridge responsive to cancellation while ONNX is computing.
        def heartbeat():
            while not heartbeat_stop.wait(.20):
                send(kind="audio",pcm="",cached=False)
        heart=threading.Thread(target=heartbeat,daemon=True);heart.start()
        try:
            pcm,timings,cached=runtime.make(str(job["text"]),str(job["voice"]))
            heartbeat_stop.set();heart.join()
            if ident in cancelled:
                send(kind="cancelled");continue
            first=time.perf_counter()-start
            for i in range(0,len(pcm),24000):
                if ident in cancelled: break
                send(kind="audio",pcm=base64.b64encode(pcm[i:i+24000].tobytes()).decode("ascii"),cached=cached)
            if ident in cancelled:send(kind="cancelled")
            else:send(kind="done",seconds=round(time.perf_counter()-start,3),first=round(first,3),duration=round(len(pcm)/RATE,4),timings=timings,engine="kokoro")
        except Exception as error:
            heartbeat_stop.set();heart.join();send(kind="error",message=str(error))
        finally:
            heartbeat_stop.set();cancelled.discard(ident)

if __name__=="__main__":
    try:main()
    except Exception as error:send(kind="error",message=str(error));raise
