@echo off
setlocal
cd /d "%~dp0"
title TPO Booking
where py >nul 2>nul
if not errorlevel 1 (
  py -3 "%~dp0launch_web.py" --api-demo
  if not errorlevel 1 exit /b 0
)
where python >nul 2>nul
if not errorlevel 1 (
  python "%~dp0launch_web.py" --api-demo
  if not errorlevel 1 exit /b 0
)
if exist "C:\Python315\python.exe" (
  "C:\Python315\python.exe" "%~dp0launch_web.py" --api-demo
  if not errorlevel 1 exit /b 0
)
echo Failed to start Python. Install Python 3 or check the error above.
pause
