@echo off
chcp 65001 >nul
cd /d "%~dp0.."
docker compose -f local\docker-compose.yml up -d postgres redis
start "CRM - API" cmd /k "cd api && npm run start:dev"
start "CRM - Site" cmd /k "cd web && npm run dev"
echo Aguarde cerca de 30 segundos e abra: http://localhost:3000
echo Login de exemplo: admin@demo.com  /  senha: 123456
timeout /t 30 >nul
start http://localhost:3000
