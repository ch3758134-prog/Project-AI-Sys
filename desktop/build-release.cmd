@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || goto fail
node scripts\check-env.mjs build || goto fail
rem Reinstall from the locked graph to ensure the candidate uses it.
call npm ci || goto fail
call npm test || goto fail
for /f %%T in ('node -p Date.now^(^)') do set "BUILD_STARTED=%%T"
if not defined BUILD_STARTED goto fail
call npm run make:win || goto fail
node scripts\collect-release.mjs "%BUILD_STARTED%" || goto fail
echo Candidate only. Complete Windows runtime acceptance before release.
pause
exit /b 0
:fail
echo Candidate build failed. No release was published. Keep the error output.
pause
exit /b 1
