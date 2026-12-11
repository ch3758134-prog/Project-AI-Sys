@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Install supported Node.js LTS first. & goto fail)
where npm >nul 2>nul || goto fail
node scripts\check-env.mjs source || goto fail
if exist package-lock.json (
  call npm ci
) else (
  echo First dependency resolution: npm install will create package-lock.json.
  call npm install
)
if errorlevel 1 goto fail
node scripts\check-env.mjs build || goto fail
call npm test || goto fail
call npm run build || goto fail
echo Development environment and build ready.
pause
exit /b 0
:fail
echo Setup failed. Retain the console error; do not delete the lockfile or disable security.
pause
exit /b 1
