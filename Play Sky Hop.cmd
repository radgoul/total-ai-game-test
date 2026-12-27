@echo off
title Sky Hop
cd /d "%~dp0"
where py >nul 2>nul && (py -3 play.py & goto end)
where python >nul 2>nul && (python play.py & goto end)
echo Sky Hop needs Python. Get it free from python.org, then try again.
:end
if errorlevel 1 pause
