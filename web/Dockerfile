# Receita do site do CRM (reconstruída a partir da imagem crm-michele-web:1.0.0 em produção).
# Construir (na pasta web/):
#   docker build --build-arg NEXT_PUBLIC_API_URL=https://crm-api.187-53-106-169.sslip.io -t crm-michele-web:<versao> .
# O endereço da API fica gravado dentro do site na hora de construir.

FROM node:22-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
