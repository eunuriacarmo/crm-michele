# CRM Michele Grave

Este repositório é o lugar oficial de tudo do CRM da Michele: o código, a
configuração do servidor e os scripts de atualização. Nada do CRM deve
depender de estar só no computador de alguém.

## O que tem aqui

| Pasta ou arquivo | O que é |
|---|---|
| `api/` | A API (NestJS + Prisma + PostgreSQL). Tem os módulos de leads, funis, tags, automações, webhooks de entrada, chaves de API e equipe. |
| `web/` | O site do CRM (Next.js), o que a equipe usa no navegador. |
| `mcp/` | Servidor MCP, para o Claude consultar e operar o CRM. |
| `docs/` | Documentos de arquitetura e padrões do projeto. |
| `docker-compose.yml`, `.env.example` | **Produção** na VPS da Hostinger (Docker + Traefik), pasta `/root/crm-michele` do servidor. |
| `atualizar-remoto.sh`, `reverter-remoto.sh` | Rodam na VPS: subir uma versão nova do CRM (com backup do banco antes) e voltar para uma anterior. |
| `local/` | Rodar o CRM no computador (Windows): `INSTALAR.bat` (uma vez), `INICIAR.bat` e `ATUALIZAR.bat`, com o compose e o `.env.example` de teste. Usa senhas de exemplo, nunca as de produção. |

O CRM roda como projeto separado do agente Mi Responde, que fica em
`/opt/agente-responder` no mesmo servidor e não deve ser tocado por nada
daqui.

## Regras de segurança

- O arquivo `.env` de verdade, com senhas e segredos, fica só no servidor e
  **nunca** vai para o GitHub (o `.gitignore` já bloqueia).
- Backups do banco (`backups/`, `*.sql`) e pacotes de imagens (`*.tar.gz`)
  também ficam de fora.

## Como a versão chega na VPS hoje (manual)

1. O código é alterado e as imagens `crm-michele-api` e `crm-michele-web`
   são construídas.
2. As imagens são exportadas como `crm-imagens-<versao>.tar.gz`.
3. O arquivo é colocado em `/root/crm-michele` no servidor.
4. No servidor, roda-se `./atualizar-remoto.sh <versao>`.

Subir uma alteração aqui no GitHub **não muda nada** na VPS por si só.

## O que ainda falta neste repositório

- Os **Dockerfiles** da `api/` e da `web/` foram **recriados** a partir das
  imagens `1.0.0` que rodam na VPS (as originais não foram encontradas). A parte
  final de cada imagem é fiel; a etapa de construção foi deduzida e **ainda não
  foi testada**. Testar com `docker build` antes de usar numa versão nova.
  A `web/next.config.ts` ganhou `output: "standalone"`, que a imagem em produção
  já usava.
- Confirmar que o código aqui é exatamente a versão que está rodando na VPS.
