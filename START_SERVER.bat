@echo off
REM Digital Rakhi - starts the local server and opens the app.
title Digital Rakhi
cd /d "%~dp0"

py --version >nul 2>&1 && (py server.py & goto :eof)
python --version >nul 2>&1 && (python server.py & goto :eof)

echo.
echo   Python was not found on this machine.
echo   Install it from https://www.python.org/downloads/
echo   and tick "Add Python to PATH" during setup, then run this file again.
echo.
pause
