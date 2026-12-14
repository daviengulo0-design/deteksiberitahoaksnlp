import os, re, sys
from functools import lru_cache

try:
    import joblib
    import numpy as np
    from flask import Flask, request, render_template_string, send_from_directory
    from Sastrawi.Stemmer.StemmerFactory import StemmerFactory
    from Sastrawi.StopWordRemover.StopWordRemoverFactory import StopWordRemoverFactory
except ModuleNotFoundError as e:
    sys.exit(
        f"\n[!] Library '{e.name}' belum terpasang untuk Python ini.\n"
        "    Jalankan lewat file 'Jalankan Website.bat' di folder utama, atau:\n"
        "      py -3.13 -m venv .venv\n"
        "      .venv\\Scripts\\python.exe -m pip install -r requirements.txt\n"
        "      .venv\\Scripts\\python.exe app.py\n"
    )

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)

best = joblib.load(os.path.join(BASE, "model_hoaks.pkl"))

# preprocessing: sama persis dengan cell D1
stemmer = StemmerFactory().create_stemmer()
stopwords = set(StopWordRemoverFactory().get_stop_words())
slang = {"yg": "yang", "gak": "tidak", "nggak": "tidak", "tdk": "tidak", "dgn": "dengan",
         "utk": "untuk", "krn": "karena", "jg": "juga", "sdh": "sudah", "blm": "belum"}

# kata petunjuk sumber/label yang masih mungkin lolos
bocoran = (r"cnn indonesia|cnnindonesia|kompas\.com|kompas|tempo\.co|tempo|turnbackhoax|mafindo|"
           r"hoaks|hoax|disinformasi|misinformasi|salah|fakta|klarifikasi|penjelasan|penelusuran|"
           r"narasi|kesimpulan|beredar")

@lru_cache(maxsize=None)
def stem(w): return stemmer.stem(w)

def bersihkan(t):
    t = str(t).lower()
    t = re.sub(r"http\S+|www\.\S+", " ", t)
    t = re.sub(bocoran, " ", t)
    t = re.sub(r"[^a-z\s]", " ", t)
    kata = [slang.get(w, w) for w in t.split()]
    kata = [w for w in kata if w not in stopwords and len(w) > 2]
    return " ".join(stem(w) for w in kata)

# demo web: dari cell Flask
BATAS_YAKIN = 65

vec = best.named_steps["tfidf"]
clf = best.named_steps["clf"]
FN = np.array(vec.get_feature_names_out())

def analisis(x):
    v = vec.transform([x])
    nz = v.nonzero()[1]
    kontrib = v.toarray().ravel() * clf.coef_[0]
    ke_hoaks = [FN[i] for i in sorted(nz, key=lambda i: -kontrib[i]) if kontrib[i] > 0][:6]
    ke_fakta = [FN[i] for i in sorted(nz, key=lambda i: kontrib[i]) if kontrib[i] < 0][:6]
    return len(nz), ke_hoaks, ke_fakta

app = Flask(__name__)

HTML = """
<!doctype html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Deteksi Hoaks</title>
<style>
  :root{
    --bg:#F6F6F1;
    --card:#FEFEFA;
    --ink:#1F2A27;
    --muted:#6E726F;
    --line:#DADBD4;
    --accent:#E65F3F;
    --shadow:#DDE8DF;
    --hoaks:#D6452A;
    --fakta:#2F7D55;
    --ragu:#B7791F;
  }
  *{box-sizing:border-box}
  body{
    margin:0; min-height:100vh;
    background:var(--bg); color:var(--ink);
    font-family:'Inter','Helvetica Neue',Arial,sans-serif;
    line-height:1.55; -webkit-font-smoothing:antialiased;
  }
  .mono{font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace}
  .serif{font-family:Georgia,'Times New Roman',Times,serif}
  .wrap{max-width:920px; margin:0 auto; padding:22px 24px 80px}

  /* ---- header ---- */
  header{
    display:flex; align-items:center; justify-content:space-between;
    padding-bottom:20px; border-bottom:1px solid var(--line);
  }
  .brand{display:flex; align-items:center; gap:10px}
  .logo{
    width:30px; height:30px; border-radius:50%;
    background:var(--ink); color:#fff;
    display:grid; place-items:center;
    font-family:ui-monospace,Menlo,Consolas,monospace;
    font-size:8px; font-weight:700; letter-spacing:.08em;
  }
  .brand b{font-family:Georgia,'Times New Roman',serif; font-size:14px; display:block; line-height:1.2}
  .brand span{
    font-family:ui-monospace,Menlo,Consolas,monospace;
    font-size:8.5px; letter-spacing:.14em; text-transform:uppercase; color:var(--muted);
  }
  .status{
    font-family:ui-monospace,Menlo,Consolas,monospace;
    font-size:10px; color:var(--muted);
    display:flex; align-items:center; gap:8px;
  }
  .status i{
    width:8px; height:8px; border-radius:50%;
    background:#4C9A6A; box-shadow:0 0 0 3px rgba(76,154,106,.18);
  }

  /* ---- hero ---- */
  .hero{
    display:grid; grid-template-columns:1fr 386px; gap:56px;
    align-items:center; padding:86px 0 40px;
  }
  .kicker{
    font-family:ui-monospace,Menlo,Consolas,monospace;
    font-size:10px; letter-spacing:.14em; text-transform:uppercase; color:var(--muted);
    margin-bottom:18px;
  }
  .kicker b{color:var(--accent); font-weight:500; margin-right:8px}
  h1{
    font-family:Georgia,'Times New Roman',Times,serif;
    font-size:clamp(46px,8vw,70px); line-height:.94;
    font-weight:700; letter-spacing:-.055em;
    margin:0 0 26px; color:var(--ink);
  }
  h1 em{color:var(--accent); font-weight:400; font-style:italic}
  .lede{color:var(--muted); font-size:14.5px; line-height:1.85; max-width:44ch; margin:0 0 30px}
  .tags{display:flex; gap:22px; flex-wrap:wrap}
  .tag{
    display:flex; align-items:center; gap:8px;
    font-family:ui-monospace,Menlo,Consolas,monospace;
    font-size:10px; color:var(--ink);
  }
  .tag svg{width:14px; height:14px; stroke:var(--accent); fill:none; stroke-width:1.5}

  /* ---- kartu form ---- */
  .card{
    background:var(--card); border:1px solid var(--line);
    box-shadow:12px 12px 0 var(--shadow);
    padding:24px;
  }
  .card-top{display:flex; justify-content:space-between; align-items:flex-start}
  .num{
    font-family:ui-monospace,Menlo,Consolas,monospace;
    font-size:13px; color:var(--accent);
  }
  .card-top svg{width:17px; height:17px; stroke:var(--accent); fill:none; stroke-width:1.5}
  h2{
    font-family:Georgia,'Times New Roman',serif;
    font-size:21px; font-weight:700; letter-spacing:-.02em;
    margin:6px 0 22px;
  }
  label{
    display:block;
    font-family:ui-monospace,Menlo,Consolas,monospace;
    font-size:9px; letter-spacing:.14em; text-transform:uppercase;
    color:var(--muted); margin-bottom:8px;
  }
  textarea{
    width:100%; height:156px; padding:13px 14px;
    font:inherit; font-size:14px; color:var(--ink);
    background:#fff; border:1px solid var(--ink);
    border-radius:0; resize:vertical;
    transition:box-shadow .15s;
  }
  textarea::placeholder{color:#A3A6A2}
  textarea:focus{outline:none; box-shadow:0 0 0 3px rgba(230,95,63,.15); border-color:var(--accent)}
  .row{display:flex; align-items:center; justify-content:space-between; margin-top:14px; gap:12px}
  .hint{font-family:ui-monospace,Menlo,Consolas,monospace; font-size:9px; color:var(--muted)}
  button{cursor:pointer; font-family:inherit; transition:background .15s, transform .1s, border-color .15s}
  button:active{transform:translateY(1px)}
  .primary{
    display:flex; align-items:center; gap:14px;
    padding:11px 14px; border:0; border-radius:0;
    background:var(--accent); color:#fff;
    font-size:11px; font-weight:700;
  }
  .primary:hover{background:#D4512F}
  .primary svg{width:13px; height:13px; stroke:#fff; fill:none; stroke-width:1.8}
  .contoh{
    margin-top:20px; padding-top:16px; border-top:1px solid var(--line);
    display:flex; align-items:center; gap:8px; flex-wrap:wrap;
  }
  .contoh > span{font-family:ui-monospace,Menlo,Consolas,monospace; font-size:9px; color:var(--muted); margin-right:4px}
  .ghost{
    padding:7px 10px; font-size:10px; color:var(--ink);
    background:#fff; border:1px solid var(--line); border-radius:0;
  }
  .ghost:hover{border-color:var(--accent); color:var(--accent)}

  /* ---- hasil ---- */
  .hasil{
    margin-top:36px; padding:28px;
    background:var(--card); border:1px solid var(--line);
    border-left:4px solid var(--muted);
    box-shadow:12px 12px 0 var(--shadow);
    animation:masuk .45s cubic-bezier(.2,.8,.2,1) both;
  }
  @keyframes masuk{from{opacity:0; transform:translateY(14px)} to{opacity:1; transform:none}}
  .hasil.hoaks{border-left-color:var(--hoaks)}
  .hasil.fakta{border-left-color:var(--fakta)}
  .hasil.ragu{border-left-color:var(--ragu)}
  .hasil-label{
    display:flex; align-items:center; gap:8px;
    font-family:ui-monospace,Menlo,Consolas,monospace;
    font-size:9px; letter-spacing:.14em; text-transform:uppercase; color:var(--muted);
    margin-bottom:12px;
  }
  .hasil-label b{color:var(--accent); font-weight:500}
  .verdict{
    font-family:Georgia,'Times New Roman',serif;
    font-size:clamp(30px,6vw,46px); font-weight:700;
    letter-spacing:-.04em; text-transform:uppercase; line-height:1;
    margin:0 0 8px;
  }
  .hoaks .verdict{color:var(--hoaks)}
  .fakta .verdict{color:var(--fakta)}
  .ragu .verdict{color:var(--ragu)}
  .sub{font-family:ui-monospace,Menlo,Consolas,monospace; font-size:11px; color:var(--muted)}

  .meter-wrap{margin:22px 0 4px}
  .meter-head{
    display:flex; justify-content:space-between; align-items:baseline;
    font-family:ui-monospace,Menlo,Consolas,monospace;
    font-size:9px; letter-spacing:.14em; text-transform:uppercase; color:var(--muted);
    margin-bottom:8px;
  }
  .meter-head b{font-size:15px; letter-spacing:0; color:var(--ink)}
  .meter{height:6px; background:#E7E8E1}
  .meter > i{
    display:block; height:100%; width:0; background:var(--accent);
    animation:isi .9s .15s cubic-bezier(.2,.8,.2,1) forwards;
  }
  @keyframes isi{to{width:var(--w,0%)}}

  .kata{margin-top:24px; padding-top:18px; border-top:1px solid var(--line)}
  .kata-judul{
    font-family:ui-monospace,Menlo,Consolas,monospace;
    font-size:9px; letter-spacing:.14em; text-transform:uppercase;
    color:var(--muted); margin:14px 0 8px;
  }
  .chip{
    display:inline-block; margin:0 6px 6px 0; padding:4px 10px;
    font-family:ui-monospace,Menlo,Consolas,monospace; font-size:11px;
    background:#fff; border:1px solid var(--line);
  }
  .chip.h{color:var(--hoaks); border-color:rgba(214,69,42,.35); background:rgba(214,69,42,.05)}
  .chip.f{color:var(--fakta); border-color:rgba(47,125,85,.35); background:rgba(47,125,85,.06)}

  footer{
    margin-top:64px; padding-top:20px; border-top:1px solid var(--line);
    font-family:ui-monospace,Menlo,Consolas,monospace;
    font-size:10px; line-height:1.8; color:var(--muted);
  }
  footer b{color:var(--ink)}

  @media (max-width:820px){
    .hero{grid-template-columns:1fr; gap:44px; padding-top:48px}
    .card{box-shadow:8px 8px 0 var(--shadow)}
  }
  @media (prefers-reduced-motion: reduce){
    *{animation-duration:.001ms !important; transition-duration:.001ms !important}
  }
</style></head><body>
<div class="wrap">

  <header>
    <div class="brand">
      <div class="logo">HS</div>
      <div>
        <b>Hoax Signal</b>
        <span>NLP / Indonesia</span>
      </div>
    </div>
    <div class="status"><i></i>Model siap digunakan
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17L17 7M8 7h9v9"/></svg>
    </div>
  </header>

  <section class="hero">
    <div>
      <div class="kicker"><b>01</b>Ruang pemeriksaan digital</div>
      <h1>Bedakan <em>sinyal</em> dari kebisingan.</h1>
      <p class="lede">Baca pola bahasa di balik sebuah klaim sebelum ikut menyebarkannya. Satu pemeriksaan singkat untuk konteks yang lebih jernih.</p>
      <div class="tags">
        <div class="tag">
          <svg viewBox="0 0 24 24"><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 12h8"/></svg>
          TF&ndash;IDF + SVM
        </div>
        <div class="tag">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/></svg>
          Bahasa Indonesia
        </div>
      </div>
    </div>

    <form class="card" method="post" action="{{ action }}#hasil" id="form"
          onsubmit="document.getElementById('btn').firstChild.textContent='Memindai...'">
      <div class="card-top">
        <span class="num">02</span>
        <svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6M9 9h2"/></svg>
      </div>
      <h2>Periksa sebuah klaim</h2>
      <label for="teks">Teks yang ingin diperiksa</label>
      <textarea id="teks" name="teks" placeholder="Tempel klaim, judul, atau cuplikan berita di sini...">{{ teks }}</textarea>
      <div class="row">
        <span class="hint">Maks. 40 kata pertama</span>
        <button id="btn" class="primary" type="submit">Analisis klaim
          <svg viewBox="0 0 24 24"><path d="M7 17L17 7M8 7h9v9"/></svg>
        </button>
      </div>
      <div class="contoh">
        <span>Coba contoh</span>
        <button type="button" class="ghost" onclick="isi(0)">Pesan berantai</button>
        <button type="button" class="ghost" onclick="isi(1)">Berita resmi</button>
      </div>
    </form>
  </section>

  {% if hasil %}
  <div id="hasil" class="hasil {{ hasil.kelas }}">
    <div class="hasil-label"><b>03</b><span>Hasil analisis</span></div>
    <p class="verdict">{{ hasil.label }}</p>
    {% if hasil.sub %}<div class="sub">{{ hasil.sub }}</div>{% endif %}
    {% if hasil.yakin is not none %}
    <div class="meter-wrap">
      <div class="meter-head">
        <span>Indikator keyakinan</span>
        <b>{{ hasil.yakin }}%</b>
      </div>
      <div class="meter"><i style="--w: {{ hasil.yakin }}%"></i></div>
    </div>
    {% endif %}
    {% if hasil.n_dikenal is not none %}
    <div class="kata">
      <div class="sub">Pola kata dikenal model: {{ hasil.n_dikenal }}</div>
      {% if hasil.ke_hoaks %}
        <div class="kata-judul">Mendorong ke hoaks</div>
        {% for k in hasil.ke_hoaks %}<span class="chip h">{{ k }}</span>{% endfor %}
      {% endif %}
      {% if hasil.ke_fakta %}
        <div class="kata-judul">Mendorong ke fakta</div>
        {% for k in hasil.ke_fakta %}<span class="chip f">{{ k }}</span>{% endfor %}
      {% endif %}
    </div>
    {% endif %}
  </div>
  {% endif %}

  <footer>
    <b>Catatan.</b> TF&ndash;IDF + SVM, dilatih pada hoaks Turnbackhoax dan berita politik CNN, Kompas, Tempo (40 kata pertama). Prediksi statistik berbasis pola kata, bukan penilaian faktual.
  </footer>
</div>

<script>
  const CONTOH = [
    "Hati-hati paracetamol P/500 mengandung virus Machupo, sebarkan pesan ini ke keluarga dan teman anda sekarang juga",
    "Presiden menghadiri rapat terbatas bersama para menteri di Istana untuk membahas anggaran negara tahun depan"
  ];
  function isi(i){ document.getElementById('teks').value = CONTOH[i]; }
</script>
</body></html>
"""

EMBED = """
<!doctype html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Periksa Klaim &mdash; Hoax Signal</title>
<style>
  :root{--bg:#F6F6F1;--card:#FEFEFA;--ink:#1F2A27;--muted:#6E726F;--line:#DADBD4;--accent:#E65F3F;--hoaks:#D6452A;--fakta:#2F7D55;--ragu:#B7791F}
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);font-family:'Inter','Helvetica Neue',Arial,sans-serif;line-height:1.55;-webkit-font-smoothing:antialiased}
  .wrap{max-width:720px;margin:0 auto;padding:22px}
  .card{background:var(--card);border:1px solid var(--line);padding:24px}
  .card-top{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:4px}
  .num{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px;color:var(--accent)}
  h2{font-family:Georgia,'Times New Roman',serif;font-size:21px;font-weight:700;letter-spacing:-.02em;margin:6px 0 20px}
  label{display:block;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:9px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin-bottom:8px}
  textarea{width:100%;height:132px;padding:13px 14px;font:inherit;font-size:14px;color:var(--ink);background:#fff;border:1px solid var(--ink);border-radius:0;resize:vertical;transition:box-shadow .15s}
  textarea::placeholder{color:#A3A6A2}
  textarea:focus{outline:none;box-shadow:0 0 0 3px rgba(230,95,63,.15);border-color:var(--accent)}
  .row{display:flex;align-items:center;justify-content:space-between;margin-top:14px;gap:12px;flex-wrap:wrap}
  .hint{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:9px;color:var(--muted)}
  button{cursor:pointer;font-family:inherit;transition:background .15s,transform .1s,border-color .15s}
  button:active{transform:translateY(1px)}
  .primary{padding:11px 16px;border:0;border-radius:0;background:var(--accent);color:#fff;font-size:11px;font-weight:700}
  .primary:hover{background:#D4512F}
  .contoh{margin-top:20px;padding-top:16px;border-top:1px solid var(--line);display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .contoh>span{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:9px;color:var(--muted);margin-right:4px}
  .ghost{padding:7px 10px;font-size:10px;color:var(--ink);background:#fff;border:1px solid var(--line);border-radius:0}
  .ghost:hover{border-color:var(--accent);color:var(--accent)}
  .hasil{margin-top:24px;padding:24px;background:var(--card);border:1px solid var(--line);border-left:4px solid var(--muted);animation:masuk .45s cubic-bezier(.2,.8,.2,1) both}
  @keyframes masuk{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
  .hasil.hoaks{border-left-color:var(--hoaks)}.hasil.fakta{border-left-color:var(--fakta)}.hasil.ragu{border-left-color:var(--ragu)}
  .hasil-label{display:flex;align-items:center;gap:8px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:9px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin-bottom:12px}
  .hasil-label b{color:var(--accent);font-weight:500}
  .verdict{font-family:Georgia,'Times New Roman',serif;font-size:clamp(28px,6vw,42px);font-weight:700;letter-spacing:-.04em;text-transform:uppercase;line-height:1;margin:0 0 8px}
  .hoaks .verdict{color:var(--hoaks)}.fakta .verdict{color:var(--fakta)}.ragu .verdict{color:var(--ragu)}
  .sub{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11px;color:var(--muted)}
  .meter-wrap{margin:22px 0 4px}
  .meter-head{display:flex;justify-content:space-between;align-items:baseline;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:9px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin-bottom:8px}
  .meter-head b{font-size:15px;letter-spacing:0;color:var(--ink)}
  .meter{height:6px;background:#E7E8E1}.meter>i{display:block;height:100%;width:0;background:var(--accent);animation:isi .9s .15s cubic-bezier(.2,.8,.2,1) forwards}
  @keyframes isi{to{width:var(--w,0%)}}
  .kata{margin-top:24px;padding-top:18px;border-top:1px solid var(--line)}
  .kata-judul{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:9px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin:14px 0 8px}
  .chip{display:inline-block;margin:0 6px 6px 0;padding:4px 10px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11px;background:#fff;border:1px solid var(--line)}
  .chip.h{color:var(--hoaks);border-color:rgba(214,69,42,.35);background:rgba(214,69,42,.05)}
  .chip.f{color:var(--fakta);border-color:rgba(47,125,85,.35);background:rgba(47,125,85,.06)}
  @media (prefers-reduced-motion: reduce){*{animation-duration:.001ms !important;transition-duration:.001ms !important}}
</style></head><body>
<div class="wrap">
  <form class="card" method="post" action="{{ action }}#hasil" id="form"
        onsubmit="document.getElementById('btn').textContent='Memindai...'">
    <div class="card-top"><span class="num">02</span>&nbsp;</div>
    <h2>Periksa sebuah klaim</h2>
    <label for="teks">Teks yang ingin diperiksa</label>
    <textarea id="teks" name="teks" placeholder="Tempel klaim, judul, atau cuplikan berita di sini...">{{ teks }}</textarea>
    <div class="row">
      <span class="hint">Maks. 40 kata pertama</span>
      <button id="btn" class="primary" type="submit">Analisis klaim &nearr;</button>
    </div>
    <div class="contoh">
      <span>Coba contoh</span>
      <button type="button" class="ghost" onclick="isi(0)">Pesan berantai</button>
      <button type="button" class="ghost" onclick="isi(1)">Berita resmi</button>
    </div>
  </form>

  {% if hasil %}
  <div id="hasil" class="hasil {{ hasil.kelas }}">
    <div class="hasil-label"><b>03</b><span>Hasil analisis</span></div>
    <p class="verdict">{{ hasil.label }}</p>
    {% if hasil.sub %}<div class="sub">{{ hasil.sub }}</div>{% endif %}
    {% if hasil.yakin is not none %}
    <div class="meter-wrap">
      <div class="meter-head"><span>Indikator keyakinan</span><b>{{ hasil.yakin }}%</b></div>
      <div class="meter"><i style="--w: {{ hasil.yakin }}%"></i></div>
    </div>
    {% endif %}
    {% if hasil.n_dikenal is not none %}
    <div class="kata">
      <div class="sub">Pola kata dikenal model: {{ hasil.n_dikenal }}</div>
      {% if hasil.ke_hoaks %}<div class="kata-judul">Mendorong ke hoaks</div>{% for k in hasil.ke_hoaks %}<span class="chip h">{{ k }}</span>{% endfor %}{% endif %}
      {% if hasil.ke_fakta %}<div class="kata-judul">Mendorong ke fakta</div>{% for k in hasil.ke_fakta %}<span class="chip f">{{ k }}</span>{% endfor %}{% endif %}
    </div>
    {% endif %}
  </div>
  {% endif %}
</div>
<script>
  const CONTOH = [
    "Hati-hati paracetamol P/500 mengandung virus Machupo, sebarkan pesan ini ke keluarga dan teman anda sekarang juga",
    "Presiden menghadiri rapat terbatas bersama para menteri di Istana untuk membahas anggaran negara tahun depan"
  ];
  function isi(i){ document.getElementById('teks').value = CONTOH[i]; }
</script>
</body></html>
"""


def nilai(teks):
    x = bersihkan(" ".join(teks.split()[:40]))
    if len(x.split()) < 3:
        return {"label": "Teks terlalu pendek untuk dinilai", "kelas": "ragu",
                "yakin": None, "sub": "", "n_dikenal": None}
    skor = float(best.decision_function([x])[0])
    yakin = round(100 / (1 + np.exp(-2 * abs(skor))), 1)
    arah = "HOAKS" if skor > 0 else "FAKTA"
    n_dikenal, ke_hoaks, ke_fakta = analisis(x)
    if yakin < BATAS_YAKIN:
        hasil = {"label": "TIDAK YAKIN", "kelas": "ragu", "sub": "Condong ke " + arah}
    else:
        hasil = {"label": arah, "kelas": arah.lower(), "sub": "Prediksi model"}
    hasil.update({"yakin": yakin, "n_dikenal": n_dikenal,
                  "ke_hoaks": ke_hoaks, "ke_fakta": ke_fakta})
    return hasil


@app.route("/")
def laporan():
    return send_from_directory(ROOT, "index.html")


@app.route("/demo", methods=["GET", "POST"])
def demo():
    embed = request.args.get("embed") == "1"
    teks, hasil = "", None
    if request.method == "POST":
        teks = request.form.get("teks", "")
        hasil = nilai(teks)
    action = "/demo?embed=1" if embed else "/demo"
    tpl = EMBED if embed else HTML
    return render_template_string(tpl, hasil=hasil, teks=teks, action=action)


@app.route("/<path:filename>")
def aset(filename):
    return send_from_directory(ROOT, filename)


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.environ.get("PORT", 5000)), debug=False)
