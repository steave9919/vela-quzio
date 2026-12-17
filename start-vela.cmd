@echo off
setlocal
cd /d "%~dp0"

if not exist "node_modules" (
  echo Installing VELA dependencies...
  call npm install
  if errorlevel 1 goto :error
)

echo Building VELA...
call npm run build
if errorlevel 1 goto :error

echo Starting VELA server...
start "VELA Server" /min powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Set-Location -LiteralPath '%~dp0'; node server.mjs"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8787"

echo.
echo VELA is running at http://127.0.0.1:8787
echo Close the minimized "VELA Server" window to stop it.
echo.
pause
exit /b 0

:error
echo.
echo VELA failed to start. Review the messages above.
pause
exit /b 1
