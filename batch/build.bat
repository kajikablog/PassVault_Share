@echo off
setlocal

set ROOT=%~dp0..
set FRONTEND=%ROOT%\frontend
set BACKEND_STATIC=%ROOT%\backend\static

echo [1/3] Building frontend...
cd /d "%FRONTEND%"
call npm run build
if errorlevel 1 (
    echo ERROR: npm run build failed
    pause
    exit /b 1
)

echo [2/3] Initializing backend\static...
if exist "%BACKEND_STATIC%" (
    rd /s /q "%BACKEND_STATIC%"
)
mkdir "%BACKEND_STATIC%"

echo [3/3] Copying build artifacts...
xcopy /e /i /q "%FRONTEND%\dist\*" "%BACKEND_STATIC%\"
if errorlevel 1 (
    echo ERROR: Copy failed
    pause
    exit /b 1
)

echo Done: Frontend build deployed to backend\static.
endlocal
