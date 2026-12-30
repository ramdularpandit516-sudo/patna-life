"""Generate Hinglish narration WAVs for the Patna Life promo using Gemini TTS.

Usage: python tools/tts_gemini.py <out_dir>
Reads GEMINI_API_KEY from the environment (never printed or written to disk).
Model: gemini-2.5-flash-preview-tts, voice: Kore. Response is PCM 24 kHz mono 16-bit -> wrapped as WAV.
"""
import os, sys, json, base64, wave, urllib.request, urllib.error

MODEL = "gemini-2.5-flash-preview-tts"
VOICE = "Kore"
URL = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent"

# Scene id -> (Hinglish narration, style hint)
SCENES = [
    ("s1_ganga", "Patna Life — The Real Bihar. Ganga ke kinare se shuru hoti hai ek nayi zindagi.", "Warm, cinematic Hinglish male-or-female narrator, slow and inviting."),
    ("s2_maidan", "Gandhi Maidan ki subah — chai, adda, aur naye sapne.", "Upbeat morning energy, friendly Hinglish."),
    ("s3_chai", "Ramu bhaiya ki cutting chai, Litti Chokha ki khushboo — yahi hai asli Patna.", "Warm, homely, slightly smiling."),
    ("s4_junction", "Patna Junction se auto uthao. Asli sadkon se apne destination tak, kiraaya meter se — paise do, ya mana karo.", "Confident, conversational."),
    ("s5_college", "Patna College mein communication seekho, Patna Techworks ke HR interview mein pass ho jao, aur apni office chair pao.", "Motivational, clear."),
    ("s6_crime", "Galat kaam kiya? Police, FIR, court, zamaanat ya jail — har faisla record mein.", "Slightly dramatic, serious."),
    ("s7_city", "Golghar, Patna Sahib, Marine Drive — poora shehar tumhara.", "Awe and pride."),
    ("s8_ending", "Ghar, gaadi, izzat — bano Patna Ka Nawab. Patna Life khelo, aur aaj hi apni kahani shuru karo.", "Epic, triumphant finish."),
]


def synth(api_key, text, style):
    prompt = f"{style}\n\nSay exactly the following narration in natural Hinglish (do not add extra words):\n{text}"
    body = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": VOICE}}},
        },
    }
    req = urllib.request.Request(
        URL + "?key=" + api_key,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=180) as r:
        data = json.loads(r.read().decode("utf-8"))
    parts = data["candidates"][0]["content"]["parts"]
    for p in parts:
        inline = p.get("inlineData") or p.get("inline_data")
        if inline and inline.get("data"):
            return base64.b64decode(inline["data"])
    raise RuntimeError("no audio in response: " + json.dumps(data)[:400])


def save_wav(path, pcm, rate=24000):
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
        w.writeframes(pcm)


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else "media/tts"
    os.makedirs(out, exist_ok=True)
    key = os.environ.get("GEMINI_API_KEY", "")
    if not key:
        print("ERROR: GEMINI_API_KEY env var missing"); return 1
    meta = {}
    only = set(sys.argv[2].split(",")) if len(sys.argv) > 2 else None
    for sid, text, style in SCENES:
        if only and sid not in only: continue
        path = os.path.join(out, sid + ".wav")
        if os.path.exists(path) and os.path.getsize(path) > 1000:
            print("exists", sid, flush=True)
        else:
            import time as _time
            last_err = None
            for attempt in range(1, 5):
                try:
                    pcm = synth(key, text, style)
                    save_wav(path, pcm)
                    print("ok", sid, len(pcm), "bytes pcm", "attempt", attempt, flush=True)
                    last_err = None
                    break
                except urllib.error.HTTPError as e:
                    detail = e.read().decode("utf-8", "replace")[:300]
                    print("HTTP error", sid, e.code, detail, flush=True)
                    last_err = f"HTTP {e.code}"
                    if e.code in (400, 401, 403, 404):
                        return 2
                except Exception as e:
                    print("error", sid, "attempt", attempt, repr(e)[:200], flush=True)
                    last_err = repr(e)
                _time.sleep(2.5 * attempt)
            if last_err is not None:
                return 2
        with wave.open(path, "rb") as w:
            meta[sid] = {"path": path, "dur": round(w.getnframes() / w.getframerate(), 3), "text": text}
    mp = os.path.join(out, "narration.json")
    old = {}
    if os.path.exists(mp):
        try: old = json.load(open(mp, encoding="utf-8"))
        except Exception: old = {}
    old.update(meta)
    json.dump(old, open(mp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(json.dumps({k: v["dur"] for k, v in meta.items()}), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
