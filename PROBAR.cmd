@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
if exist "%~dp0runtime\node.exe" (
  "%~dp0runtime\node.exe" --test %*
) else (
  node --test %*
)
set "botExit=%errorlevel%"
pause
exit /b %botExit%
