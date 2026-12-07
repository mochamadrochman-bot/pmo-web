"""Narasi Suara B + musik latar untuk video PMO Dashboard (Des 2026).
Mesin: sherpa-onnx + Supertonic 3 (jalan offline), suara sid=8, bahasa id.
  pip install sherpa-onnx soundfile numpy      (ffmpeg harus ada di PATH)
  Unduh & ekstrak: https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2
  python build-narasi.py <folder-model> <output.mp3>
Musik dibuat sendiri oleh skrip ini (bukan lagu berlisensi) dan otomatis mengecil saat narasi berbunyi.
"""
import sys, os, subprocess, tempfile
import numpy as np, soundfile as sf, sherpa_onnx

SR = 44100
TOTAL = 146.0  # detik, = TOTAL_FRAMES / 30
SID = 8
# (id, mulai dtk, slot dtk, teks). Ejaan fonetik dipakai agar istilah Inggris terbaca benar.
S = [
 ("01a", 0.25, 9.9, "Setiap pagi sebelum rapat pimpinan, ada satu pertanyaan yang selalu muncul. Dari sekian banyak proyek, mana yang aman, dan mana yang butuh keputusan hari ini?"),
 ("01b", 10.2, 8.4, "Selama ini laporan mingguan datang terpisah, rekapnya manual, dan waktu rapat habis untuk menyamakan angka."),
 ("02", 19.25, 14.6, "Sekarang semuanya ada di satu layar, PMO Dasbor. Begitu dibuka, langsung terlihat berapa proyek yang aktif, sejauh mana realisasinya, dan proyek mana yang mulai menyimpang. Semua terbaca dalam hitungan detik."),
 ("03a", 34.25, 4.7, "Mulai dari enjiniring, progres dokumennya langsung terlihat."),
 ("03b", 39.25, 4.7, "Di prokyurmen, terlihat barang sudah sampai tahap apa, dan berapa progresnya."),
 ("03c", 44.25, 4.7, "Untuk konstruksi, progres tiap pekerjaan di lapangan ikut terbaca."),
 ("03d", 49.25, 4.7, "Begitu juga komisyening, sampai fasilitasnya siap beroperasi."),
 ("03e", 54.25, 4.7, "Lalu di master skejul, ketahuan hambatannya ada di titik mana."),
 ("04", 59.25, 11.7, "Laporan mingguan dari kontraktor dihitung dengan rumus yang sama. Hasilnya langsung jadi PDF dan tampilan presentasi, tinggal dibawa ke ruang rapat tanpa salin tempel lagi."),
 ("05a", 71.25, 9.7, "Kadang angka saja belum cukup. Karena itu ada galeri foto lapangan, jadi kondisi di lokasi bisa dilihat langsung, tanpa menunggu kunjungan berikutnya."),
 ("05b", 81.25, 9.7, "Ada juga model tiga dimensi, yang bisa diputar dan diperbesar langsung di brauser. Bentuk akhirnya sudah terbayang, sebelum bangunannya selesai."),
 ("06a1", 91.25, 8.1, "Di tengah rapat, ada yang bertanya soal progres. Tidak perlu buka banyak file, cukup tanya asisten AI kita, Sena."),
 ("06a2", 99.4, 9.1, "Sena membaca data terbaru di dasbor, lalu merangkum jawabannya. Berapa progresnya, di mana deviasinya, dan apa yang perlu diperhatikan."),
 ("06b", 108.75, 6.7, "Untuk layar besar di lobi atau ruang pimpinan, ada mode Spotlait yang menampilkan proyek satu per satu."),
 ("07a", 115.75, 7.4, "Semua dokumen proyek tersimpan dalam satu arsip terpusat, jadi mudah dicari saat dibutuhkan."),
 ("07b", 123.2, 5.2, "Hak aksesnya dipisah, antara kontraktor, tim PMO, dan pimpinan."),
 ("08a", 128.75, 13.3, "Semuanya bisa dibuka dari laptop maupun ponsel. Jadi waktu rapat tidak lagi habis untuk mencocokkan angka, tapi untuk mengambil keputusan. PMO Dasbor, kendali penuh di setiap progres proyek."),
]

def load(d):
    p = lambda n: os.path.join(d, n)
    m = sherpa_onnx.OfflineTtsSupertonicModelConfig(duration_predictor=p('duration_predictor.int8.onnx'), text_encoder=p('text_encoder.int8.onnx'),
        vector_estimator=p('vector_estimator.int8.onnx'), vocoder=p('vocoder.int8.onnx'), tts_json=p('tts.json'),
        unicode_indexer=p('unicode_indexer.bin'), voice_style=p('voice.bin'))
    return sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(supertonic=m, num_threads=2)))

def say(t, text, speed):
    g = sherpa_onnx.GenerationConfig(); g.sid = SID; g.speed = speed; g.num_steps = 16; g.extra = {'lang': 'id'}
    a = t.generate(text, g); x = np.array(a.samples); assert a.sample_rate == SR
    k = np.where(np.abs(x) > .01)[0]
    return x[max(0, k[0] - 1300):k[-1] + 3500]

def music():
    n = int(TOTAL * SR); L = np.zeros(n + SR * 8); R = L.copy(); rng = np.random.default_rng(7)
    hz = lambda m: 440 * 2 ** ((m - 69) / 12)
    bar = 60 / 76 * 4
    chords = [(48, [55, 60, 64, 71]), (45, [55, 60, 64, 67]), (41, [53, 57, 60, 67]), (43, [55, 59, 62, 69])]
    b = 0
    while b * bar < TOTAL:
        root, ch = chords[b % 4]; a = int(b * bar * SR); ln = int((bar + 1.6) * SR); tt = np.arange(ln) / SR
        env = np.minimum(1, tt / 1.3) * np.clip((bar + 1.6 - tt) / 1.6, 0, 1)
        for m in [root] + ch:   # pad hangat
            for det, pan in ((-.0016, .25), (.0016, .75)):
                f = hz(m) * (1 + det); ph = rng.random() * 6.28
                w = sum(np.sin(2 * np.pi * f * h * tt + ph * h) / h ** 2.2 for h in (1, 2, 3)) * env * (.10 if m == root else .055)
                L[a:a + ln] += w * (1 - pan); R[a:a + ln] += w * pan
        if b >= 2:              # petikan lembut
            for i, j in enumerate((0, 2, 1, 3, 2, 1, 3, 2)):
                s = a + int(i * bar / 8 * SR); l2 = int(1.8 * SR); t2 = np.arange(l2) / SR; f = hz(ch[j] + 12)
                w = (np.sin(2 * np.pi * f * t2) + .25 * np.sin(4 * np.pi * f * t2) * np.exp(-5 * t2)) * np.exp(-3.2 * t2) * np.minimum(1, t2 / .006) * (.075 if i % 4 == 0 else .05)
                pan = .35 + .3 * (i % 2); L[s:s + l2] += w * (1 - pan); R[s:s + l2] += w * pan
        b += 1
    out = []
    for c in (L[:n], R[:n]):    # gema ruang
        ir = rng.standard_normal(int(2.2 * SR)) * np.exp(-np.arange(int(2.2 * SR)) / SR * 3.2); ir = np.convolve(ir, np.ones(12) / 12, 'same'); ir /= np.sqrt((ir ** 2).sum())
        N = 1 << int(np.ceil(np.log2(n + len(ir)))); wet = np.fft.irfft(np.fft.rfft(c, N) * np.fft.rfft(ir, N), N)[:n]
        out.append(c + .35 * wet)
    y = np.stack(out, 1); y /= np.sqrt((y ** 2).mean())
    t = np.arange(n) / SR
    return y * (np.clip(t / 1.5, 0, 1) * np.clip((TOTAL - t) / 2.5, 0, 1))[:, None]

def main(model, out):
    t = load(model); n = int(TOTAL * SR); v = np.zeros(n); tmp = tempfile.mkdtemp()
    for i, a, slot, text in S:
        x = say(t, text, 1.0); sp = min(1.1, max(.92, len(x) / SR / (slot - .3)))
        if abs(sp - 1) > .02: x = say(t, text, sp)
        for _ in range(5):      # hasil TTS sedikit acak; ulangi bila melewati slot
            if len(x) / SR <= slot: break
            sp = min(1.1, sp + .02); x = say(t, text, sp)
        assert len(x) / SR <= slot, (i, len(x) / SR, slot)
        k = int(a * SR); v[k:k + len(x)] += x
        print(i, 'mulai', a, 'selesai', round(a + len(x) / SR, 2), 'kecepatan', round(sp, 2), flush=True)
    sf.write(f'{tmp}/v.wav', v, SR)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{tmp}/v.wav', '-af', 'highpass=f=70,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120,loudnorm=I=-16:TP=-2:LRA=11', '-ar', str(SR), '-ac', '1', f'{tmp}/v2.wav'], check=True)
    v = sf.read(f'{tmp}/v2.wav')[0]; v = np.pad(v, (0, max(0, n - len(v))))[:n]
    # ducking: musik -33 dB saat ada suara, -27 dB saat jeda
    w = int(.5 * SR)
    def box(z):                 # jumlah dalam jendela 0,5 dtk, terpusat
        c = np.cumsum(np.pad(z, (w // 2 + 1, w))); return (c[w:] - c[:-w])[:n]
    act = (box((np.abs(v) > .012).astype(float)) > 20).astype(float); sm = box(act) / w
    g = 10 ** ((-27 - 6 * sm) / 20)
    m = music() * g[:, None]
    sf.write(f'{tmp}/m.wav', m, SR); mix = m + v[:, None]
    pk = np.abs(mix).max(); mix *= min(1, .89 / pk); sf.write(f'{tmp}/mix.wav', mix, SR); sf.write(out.rsplit('.', 1)[0] + '-voice.wav', v, SR) if os.environ.get('DEBUG_VO') else None
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{tmp}/mix.wav', '-ar', '48000', '-b:a', '256k', out], check=True)
    r = lambda z: round(20 * np.log10(np.sqrt((z ** 2).mean())), 1)
    print('peak', round(pk, 2), 'rms suara', r(v[v != 0]), 'rms musik', r(m))

main(sys.argv[1], sys.argv[2])
