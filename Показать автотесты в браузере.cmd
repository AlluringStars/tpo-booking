@echo off
setlocal
cd /d "%~dp0"
title TPO Booking - UI Auto Tests
where py >nul 2>nul
if not errorlevel 1 (
  py -3 "%~dp0run_tests.py" --headed %*
  goto end
)
where python >nul 2>nul
if not errorlevel 1 (
  python "%~dp0run_tests.py" --headed %*
  goto end
)
if exist "C:\Python315\python.exe" (
  "C:\Python315\python.exe" "%~dp0run_tests.py" --headed %*
  goto end
)
echo Python 3 not found. Install Python first.
:end
pause
