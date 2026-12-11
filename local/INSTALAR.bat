@echo off
chcp 65001 >nul
title Instalar CRM Michele Grave
echo ============================================
echo  CRM Michele Grave - instalacao (rodar 1 vez)
echo ============================================
echo.
where node >nul 2>nul || (echo [ERRO] Instale o Node.js 22 em https://nodejs.org e rode de novo. & pause & exit /b 1)
where docker >nul 2>nul || (echo [ERRO] Instale o Docker Desktop em https://www.docker.com/products/docker-desktop , abra ele e rode de novo. & pause & exit /b 1)
cd /d "%~dp0.."
if not exist api\.env copy local\.env.example api\.env >nul
if not exist web\.env.local copy local\.env.example web\.env.local >nul
echo [1/5] Subindo banco de dados e Redis...
docker compose -f local\docker-compose.yml up -d postgres redis || (echo [ERRO] O Docker Desktop esta aberto? & pause & exit /b 1)
echo [2/5] Instalando a API...
cd api && call npm install || (pause & exit /b 1)
echo [3/5] Criando as tabelas do banco...
call npx prisma generate || (pause & exit /b 1)
call npx prisma migrate deploy || (pause & exit /b 1)
echo [4/5] Criando usuarios de exemplo...
call npx prisma db seed
cd ..\web
echo [5/5] Instalando o site...
call npm install || (pause & exit /b 1)
cd ..
echo.
echo Pronto! Agora de dois cliques em INICIAR.bat
pause
