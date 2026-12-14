@echo off
setlocal
cd /d "%~dp0"
title Options QuantLab v0.4
where py >nul 2>nul
if errorlevel 1 (
  echo Python launcher was not found. Install Python 3 and try again.
  pause
  exit /b 1
)
echo Starting Options QuantLab v0.4 from:
cd
start "Options QuantLab v0.4 Server" cmd /k "py -m http.server 8010"
timeout /t 2 /nobreak >nul
start "" http://127.0.0.1:8010/
echo.
echo Website: http://127.0.0.1:8010/
echo Check the header badge: v0.4 - CYBER
echo To stop the server, close the server command window or press Ctrl+C in it.
pause
