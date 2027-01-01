"""Makes src/data/sounds-si.json and sounds-ta.json from src/data/phrases.js.
Needs: pip install espeakng-loader, and ffmpeg. A computer voice; replace with a real speaker when you can."""
import base64, ctypes, json, os, re, subprocess, wave, tempfile
import espeakng_loader as loader

here = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'data')
rows = re.findall(r"^    \['(\w+)', '[^']*', '([^']*)', '[^']*', '([^']*)', '[^']*'\]", open(os.path.join(here, 'phrases.js'), encoding='utf8').read(), re.M)
lib = ctypes.CDLL(loader.get_library_path())
rate = lib.espeak_Initialize(2, 0, loader.get_data_path().encode(), 0)
chunks = []
CALL = ctypes.CFUNCTYPE(ctypes.c_int, ctypes.POINTER(ctypes.c_short), ctypes.c_int, ctypes.c_void_p)
keep = CALL(lambda wav, n, ev: (chunks.append(ctypes.string_at(wav, n * 2)) if wav and n else None, 0)[1])
lib.espeak_SetSynthCallback(keep)
for lang, at in (('si', 1), ('ta', 2)):
    assert lib.espeak_SetVoiceByName(lang.encode()) == 0, lang
    lib.espeak_SetParameter(1, 130, 0)  # slower than normal speech
    out = {}
    for row in rows:
        chunks.clear()
        text = row[at].encode() + b'\0'
        assert lib.espeak_Synth(text, ctypes.c_size_t(len(text)), 0, 1, 0, 1, None, None) == 0
        lib.espeak_Synchronize()
        with tempfile.TemporaryDirectory() as d:
            with wave.open(f'{d}/a.wav', 'wb') as w:
                w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(b''.join(chunks))
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f'{d}/a.wav', '-af', 'lowpass=f=7000,volume=1.6', '-b:a', '32k', f'{d}/a.mp3'], check=True)
            out[row[0]] = base64.b64encode(open(f'{d}/a.mp3', 'rb').read()).decode()
    json.dump(out, open(os.path.join(here, f'sounds-{lang}.json'), 'w'), indent=0)
    print(lang, len(out), sum(map(len, out.values())) // 1024, 'KB')
