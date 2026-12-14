@echo off
title Deploy HUST Planner to GitHub Pages
cd /d "%~dp0"
git add public docs
git commit -m "Auto-select current date on load, midnight rollover, and Today button"
git push origin main
echo.
echo Done! GitHub Pages will update in ~1 minute: https://zeak-lab.github.io/Hust-Planner/
pause
