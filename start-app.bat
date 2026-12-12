@echo off
title HUST Planner — 2026.1 Exam Planner
cd /d "%~dp0"
echo Stopping any previous server on port 3456...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :3456 ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>&1
echo Starting HUST Planner on port 3456...
start "" http://localhost:3456
node server.js
pause
