@echo off
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 goto use_python
py serve.py
goto end
:use_python
python serve.py
:end
if errorlevel 1 pause
