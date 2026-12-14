@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Please install Node.js 22 or newer from https://nodejs.org, then run this again. & pause & exit /b 1)
call npm install && call npm run setup
pause
