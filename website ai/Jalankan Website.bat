@echo off
setlocal
title Hoax Signal - Launcher
cd /d "%~dp0FILE UNTUK DEMO"

if not exist ".venv\Scripts\python.exe" (
  echo [1/3] Membuat virtual environment...
  py -3.13 -m venv .venv 2>nul || python -m venv .venv
)

if not exist ".venv\Scripts\python.exe" (
  echo.
  echo [ERROR] Gagal membuat virtual environment.
  echo Pastikan Python sudah terpasang dari https://www.python.org/downloads/
  pause
  exit /b 1
)

echo [2/3] Memasang library yang dibutuhkan...
".venv\Scripts\python.exe" -m pip install -q -r requirements.txt
if errorlevel 1 (
  echo.
  echo [ERROR] Pemasangan library gagal. Periksa koneksi internet.
  pause
  exit /b 1
)

echo [3/3] Menjalankan server di http://127.0.0.1:5000/
start "Hoax Signal Server" ".venv\Scripts\python.exe" app.py
timeout /t 3 /nobreak >nul
start "" "http://127.0.0.1:5000/"

echo.
echo Website sudah dibuka di browser.
echo Biarkan jendela "Hoax Signal Server" tetap terbuka.
echo Tutup jendela server itu untuk menghentikan website.
pause
