@echo off
chcp 65001 >nul
title Atualizar CRM Michele Grave
cd /d "%~dp0.."
echo Atualizando o banco de dados e a API (feche as janelas do CRM antes)...
docker compose -f local\docker-compose.yml up -d postgres redis
cd api
call npm install || (pause & exit /b 1)
call npx prisma generate || (pause & exit /b 1)
call npx prisma migrate deploy || (pause & exit /b 1)
cd ..\web
call npm install || (pause & exit /b 1)
cd ..
echo.
echo Pronto! Agora de dois cliques em INICIAR.bat
pause
