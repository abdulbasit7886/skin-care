@echo off
rem Starts production (API on port 4100 + Cloudflare tunnel) with pm2.
rem To run it automatically when you sign in to Windows: Win+R, type shell:startup, Enter,
rem then right-click > New > Shortcut and choose this file.
cd /d "%~dp0.."
call pm2 start ecosystem.config.cjs
