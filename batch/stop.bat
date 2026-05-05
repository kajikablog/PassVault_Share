@echo off
echo Stopping PassVault server...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":9001 " ^| findstr "LISTENING"') do (
    echo Killing PID %%a
    taskkill /f /pid %%a > nul 2>&1
)
echo Done
