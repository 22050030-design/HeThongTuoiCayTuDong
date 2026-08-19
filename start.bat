@echo off
title He Thong Tuoi Cay Tu Dong - Smart Irrigation
echo ============================================
echo   HE THONG TUOI CAY TU DONG
echo   Smart Irrigation System
echo ============================================
echo.

:: Khoi dong Backend
echo [1/2] Khoi dong Backend (Node.js)...
cd /d "%~dp0backend"
start "Backend" cmd /c "npm start"
echo       Backend dang khoi tai tren port 3001
echo.

:: Khoi dong Cloudflare Tunnel (neu da cai)
echo [2/2] Khoi dong Cloudflare Tunnel...
where cloudflared >nul 2>nul
if %ERRORLEVEL% EQU 0 (
    echo       Cloudflare Tunnel dang khoi dong...
    start "Cloudflare Tunnel" cmd /c "cloudflared tunnel run tuoicaytudong"
) else (
    echo       [WARN] cloudflared chua duoc cai dat.
    echo       Tai tai: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/
    echo       Sau khi cai, chay: cloudflared tunnel create tuoicaytudong
    echo.
)

echo.
echo ============================================
echo   Backend:   http://localhost:3001
echo   API Key:   xem trong file backend/.env
echo ============================================
echo.
echo Nhan phim bat ky de tat...
pause >nul
