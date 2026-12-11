# Receita da API do CRM (reconstruída a partir da imagem crm-michele-api:1.0.0 em produção).
# Construir (na pasta api/):  docker build -t crm-michele-api:<versao> .

FROM node:22-alpine AS builder
WORKDIR /app
RUN apk add --no-cache openssl
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx prisma generate && npm run build

FROM node:22-alpine
# postgresql-client fornece o pg_dump usado no botão "Baixar backup"
RUN apk add --no-cache openssl postgresql-client
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY package.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
USER node
EXPOSE 3333
# Aplica migrações do banco e sobe a API
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/src/main"]
