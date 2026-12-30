"""Generate per-character Hinglish voice clips for Patna Life NPCs using Gemini TTS.
Usage: python tools/tts_voices.py [out_dir]
Reads GEMINI_API_KEY from the environment (never printed). Output: media/voice/<id>.wav
"""
import os, sys, json, base64, wave, time, urllib.request, urllib.error

MODEL = "gemini-2.5-flash-preview-tts"
URL = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent"

# id -> (voice, style, text)
VOICES = {
    "ramu": ("Puck", "Warm middle-aged Bihari chaiwala, friendly grin in his voice.", "Arre aao beta, baitho! Cutting chai banata hoon, adrak wala. Patna aake chai nahi piya to kya piya!"),
    "litti_bhaiya": ("Fenrir", "Hearty, proud street-food cook, loud and cheerful.", "Litti chokha khaoge? Garam litti, baingan chokha aur nimbu! Ek plate mein pet bhar jayega, kasam se!"),
    "grocery_bhai": ("Orus", "Calm, trustworthy kirana shopkeeper, soft-spoken.", "Kaun si cheez chahiye bhaiya? Atta, dal, sab milega. Udhaar khata mein likh deta hoon, kal de dena."),
    "medical_didi": ("Kore", "Caring young pharmacist woman, gentle and clear.", "Namaste! Dawai time par lena, aur neend poori karna. Sehat ka dhyan rakho, paisa baad mein."),
    "fashion_didi": ("Aoede", "Energetic saree-shop woman, sales-smile in her voice.", "Aaiye aaiye, naya saree collection aaya hai! Shaadi ke liye? Ye wala dekho, rang to dekho!"),
    "electronics_bhaiya": ("Charon", "Smart, slightly pushy electronics salesman.", "Mobile lena hai? Naya model, full warranty ke saath. Daam bilkul sahi lagaunga, pakka!"),
    "showroom_ji": ("Orus", "Polished showroom manager, courteous and formal.", "Namaste ji, showroom mein swagat hai. Kaunsi gaadi dekhni hai aapko? Test drive bhi milegi."),
    "property_ji": ("Fenrir", "Smooth, persuasive property dealer, unhurried.", "Dekho beta, Patna mein zameen kabhi ghaate mein nahi jaati. Kankarbagh mein ek plot dikhata hoon, dil khush ho jayega."),
    "auto_bhai": ("Puck", "Street-smart auto driver, fast-talking, funny.", "Bhaiya, baith jao! Meter se chalenge, dhoka nahi. Kahan jaana hai? Junction? Boring Road? Sab chalega!"),
    "mechanic_bhai": ("Charon", "Young mechanic, casual, hands-on voice.", "Gaadi band ho gayi? Leke aao, abhi theek kar dunga. Plug, tyre, sab dekhta hoon tension mat lo."),
    "doctor_madam": ("Aoede", "Calm, reassuring woman doctor, professional warmth.", "Namaste. Ghabrao mat, ilaaj ho jayega. Paani khoob piyo, aur check-up ke liye time par aana."),
    "professor": ("Charon", "Dignified elderly professor, slow and scholarly.", "Padhai hi jeevan hai beta. Patna College ke darwaze sabke liye khule hain, bas mehnat chahiye."),
    "teacher_madam": ("Kore", "Warm schoolteacher woman, encouraging.", "Bahut achha, shabash! Padho likho aage badho — yahi to Maa Saraswati ka aashirwad hai."),
    "thana_incharge": ("Fenrir", "Strict, booming police inspector voice, authoritative.", "Ruko! Kaun ho tum? Sheher mein kanoon ka raj hai. Galat kaam kiya to FIR pakka hogi, samjhe?"),
    "baba": ("Orus", "Very old, gentle riverfront caretaker, slow and spiritual.", "Jai Ganga maiya... subah ki hawa, shaam ki aarti. Zindagi yahin behti hai beta, Ganga ki god mein."),
    "sardar": ("Puck", "Warm, welcoming Sikh sewadar, respectful and kind.", "Waheguru ji ka khalsa! Langar mein prasad lo, koi bhookha nahi soyega yahan. Sat Sri Akal!"),
    "hr_neha": ("Zephyr", "Polished young HR manager woman, crisp and friendly.", "Hello, welcome to Patna Techworks. Aapka interview lena mera kaam hai — confidence rakho, ho jayega."),
    "maa": ("Aoede", "Loving mother, soft and caring, a little scolding.", "Beta, haath dho ke kha lo. Ghar ka khana kha ke dekho, sehat kitni achhi rahegi. Bahar ka khana kam karo!"),
    "papa": ("Orus", "Stern yet loving father, slow Bihari elder.", "Kaam dhyan se karo beta. Paisa zaroori hai, magar imaandari sabse badi. Hum hain tumhare saath."),
    "announce": ("Kore", "Indian Railways station announcement, formal female PA voice.", "Yatriyon dhyan dein. Patna Junction se chalne wali train platform par aa gayi hai. Kripa karke pahunchein, aur apna saaman sambhal kar rakhein."),
    "police": ("Fenrir", "Urgent police warning shout, loud.", "Ruko! Police! Ruk jao warna pakde jaoge!"),
    "amb1": ("Puck", "Cheerful young Patna local, casual.", "Kya haal hai bhai? Maidan mein cricket ho raha hai, chalke dekhein?"),
    "amb2": ("Kore", "Friendly young woman, laughing lightly.", "Haha, ye Patna ki hawa hi alag hai! Shaam ko Marine Drive chalte hain."),
    "amb3": ("Charon", "Mature uncle, relaxed evening-walk voice.", "Arre beta, subah ki sair sehat ke liye sabse achhi. Roz aaya karo maidan."),
    "amb4": ("Aoede", "Sweet young student girl, energetic.", "Exam ki tension hai yaar... par chai pee lo, dimaag khul jayega!"),
}


def synth(api_key, voice, style, text):
    prompt = f"{style}\n\nSay exactly the following line in natural Hinglish (do not add extra words):\n{text}"
    body = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}},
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
    out = sys.argv[1] if len(sys.argv) > 1 else "media/voice"
    os.makedirs(out, exist_ok=True)
    key = os.environ.get("GEMINI_API_KEY", "")
    if not key:
        print("ERROR: GEMINI_API_KEY env var missing"); return 1
    only = set(sys.argv[2].split(",")) if len(sys.argv) > 2 else None
    meta = {}
    for vid, (voice, style, text) in VOICES.items():
        if only and vid not in only: continue
        path = os.path.join(out, vid + ".wav")
        if os.path.exists(path) and os.path.getsize(path) > 1000:
            print("exists", vid, flush=True)
        else:
            last_err = None
            for attempt in range(1, 5):
                try:
                    pcm = synth(key, voice, style, text)
                    save_wav(path, pcm)
                    print("ok", vid, voice, len(pcm), "attempt", attempt, flush=True)
                    last_err = None
                    break
                except urllib.error.HTTPError as e:
                    detail = e.read().decode("utf-8", "replace")[:300]
                    print("HTTP error", vid, e.code, detail, flush=True)
                    last_err = f"HTTP {e.code}"
                    if e.code in (400, 401, 403, 404):
                        return 2
                except Exception as e:
                    print("error", vid, "attempt", attempt, repr(e)[:200], flush=True)
                    last_err = repr(e)
                time.sleep(2.5 * attempt)
            if last_err is not None:
                return 2
        with wave.open(path, "rb") as w:
            meta[vid] = {"path": path, "dur": round(w.getnframes() / w.getframerate(), 3), "voice": voice, "text": text}
    json.dump(meta, open(os.path.join(out, "voices.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(json.dumps({k: v["dur"] for k, v in meta.items()}), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
