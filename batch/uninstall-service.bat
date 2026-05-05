@echo off
setlocal

set SERVICE_NAME=PassVault
set NSSM=%~dp0nssm.exe

where "%NSSM%" > nul 2>&1
if not exist "%NSSM%" (
    echo ERROR: nssm not found: %NSSM%
    pause
    exit /b 1
)

echo Removing Windows service "%SERVICE_NAME%"...

net stop %SERVICE_NAME% > nul 2>&1
%NSSM% remove %SERVICE_NAME% confirm

echo Service removed: %SERVICE_NAME%
endlocal
