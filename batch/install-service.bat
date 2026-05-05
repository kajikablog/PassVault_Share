@echo off
setlocal

set SERVICE_NAME=PassVault
set ROOT=%~dp0..
set BACKEND=%ROOT%\backend
set UVICORN=%BACKEND%\.venv\Scripts\uvicorn.exe
set NSSM=%~dp0nssm.exe

where "%NSSM%" > nul 2>&1
if not exist "%NSSM%" (
    echo ERROR: nssm not found: %NSSM%
    pause
    exit /b 1
)

echo Registering Windows service "%SERVICE_NAME%"...

%NSSM% install %SERVICE_NAME% "%UVICORN%"
%NSSM% set %SERVICE_NAME% AppParameters main:app --host 0.0.0.0 --port 9001 --app-dir "%BACKEND%"
%NSSM% set %SERVICE_NAME% AppDirectory "%BACKEND%"
%NSSM% set %SERVICE_NAME% DisplayName "PassVault Password Manager"
%NSSM% set %SERVICE_NAME% Description "PassVault local password manager server"
%NSSM% set %SERVICE_NAME% Start SERVICE_AUTO_START
%NSSM% set %SERVICE_NAME% AppStdout "%BACKEND%\service.log"
%NSSM% set %SERVICE_NAME% AppStderr "%BACKEND%\service.log"
%NSSM% set %SERVICE_NAME% AppRotateFiles 1
%NSSM% set %SERVICE_NAME% AppRotateBytes 10485760

net start %SERVICE_NAME%

echo Service registered and started: %SERVICE_NAME%
endlocal
