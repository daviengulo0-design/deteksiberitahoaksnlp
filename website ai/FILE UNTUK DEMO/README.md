# Hoax Signal — Laporan + Demo Live

Halaman laporan ada di `../index.html`. Demo di bagian **Demonstrasi** berjalan langsung di browser memakai model yang sama (`model_hoaks.pkl` sudah diekspor ke `../hoax-data.js` + `../hoax-engine.js`), jadi cukup buka `index.html` dengan klik dua kali.

## Cara membuka

- Klik dua kali `../index.html`, atau
- Jalankan lewat server Flask: klik dua kali `../Jalankan Website.bat` lalu buka `http://127.0.0.1:5000/`.

Jika `index.html` dipindahkan, ikut sertakan `hoax-data.js` dan `hoax-engine.js` di folder yang sama.

## Menjalankan server Flask (opsional)

```bat
py -3.13 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe app.py
```

- `http://127.0.0.1:5000/` — halaman laporan
- `http://127.0.0.1:5000/demo` — demo versi Flask

## Membuat ulang data JS

Jika model diganti, jalankan:

```bat
.venv\Scripts\python.exe build_js_model.py
```
