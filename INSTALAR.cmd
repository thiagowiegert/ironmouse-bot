@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto missing
call npm --version >nul 2>nul
if errorlevel 1 goto missing
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)"
if errorlevel 1 goto missing
call npm ci
if errorlevel 1 goto failed
if not exist tools mkdir tools
if not exist tools\yt-dlp.exe powershell -NoProfile -ExecutionPolicy Bypass -Command "Invoke-WebRequest -Uri 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe' -OutFile 'tools\yt-dlp.exe'"
if not exist tools\yt-dlp.exe goto failed
if not exist config.js goto failed
echo Instalacion completa. Configura config.js y abre INICIAR.cmd.
pause
exit /b 0
:missing
echo Instala Node.js 24 o posterior con npm desde https://nodejs.org/ y vuelve a abrir INSTALAR.cmd.
pause
exit /b 1
:failed
echo No se completo la instalacion. Revisa el error anterior antes de iniciar.
pause
exit /b 1
