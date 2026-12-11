@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Install supported Node.js LTS first. & pause & exit /b 1)
where npm >nul 2>nul || (echo npm is required for development. & pause & exit /b 1)
node scripts\check-env.mjs source
set "result=%errorlevel%"
pause
exit /b %result%
