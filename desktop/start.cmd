@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Run check-env.cmd and setup-dev.cmd first. & goto fail)
node scripts\check-env.mjs build || goto fail
call npm start
if errorlevel 1 goto fail
exit /b 0
:fail
echo Development launch failed. No dependencies were automatically installed.
pause
exit /b 1
