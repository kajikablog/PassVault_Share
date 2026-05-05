@echo off
setlocal

set ROOT=%~dp0..
set BACKEND=%ROOT%\backend
set UVICORN=%BACKEND%\.venv\Scripts\uvicorn.exe
set LOG=%ROOT%\backend\server.log
set PID_FILE=%ROOT%\backend\server.pid

if not exist "%UVICORN%" (
    echo ERROR: uvicorn not found: %UVICORN%
    echo Run 'uv sync' first
    pause
    exit /b 1
)

echo Starting PassVault server...
start /b "" "%UVICORN%" main:app --host 0.0.0.0 --port 9001 --app-dir "%BACKEND%" > "%LOG%" 2>&1

timeout /t 2 /nobreak > nul

for /f "tokens=2 delims=:" %%i in ('ipconfig ^| findstr /i "IPv4" ^| findstr /v "127.0.0.1"') do (
    set IP=%%i
    goto :found
)
:found
set IP=%IP: =%
echo Server started: http://127.0.0.1:9001
echo LAN access:    http://%IP%:9001
endlocal
