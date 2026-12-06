@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
if exist "%~dp0runtime\node.exe" (
  "%~dp0runtime\node.exe" bot.js diagnose %*
) else (
  node bot.js diagnose %*
)
set "botExit=%errorlevel%"
pause
exit /b %botExit%
