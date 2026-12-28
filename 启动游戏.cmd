@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0"
if not exist "runtime\node.exe" (
  echo Please extract the complete ZIP before starting.
  pause
  exit /b 1
)
"runtime\node.exe" "server\host.js" start
if errorlevel 1 pause
popd
