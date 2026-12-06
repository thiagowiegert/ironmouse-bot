@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
if exist "%~dp0runtime\node.exe" (
  "%~dp0runtime\node.exe" bot.js code %*
) else (
  node bot.js code %*
)
set "botExit=%errorlevel%"
pause
exit /b %botExit%
