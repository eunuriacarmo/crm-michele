# CRM Michele Grave — implantação

Este repositório guarda a configuração de implantação do CRM que roda em um
VPS da Hostinger (Docker + Traefik), dentro da pasta `/root/crm-michele`
daquele servidor. Ele é um projeto separado do agente Mi Responde, que roda
no mesmo servidor, em `/opt/agente-responder`, e não deve ser tocado por
nenhum processo relacionado a este repositório.

## O que este repositório contém hoje

- `docker-compose.yml`: a definição dos quatro containers (banco Postgres,
  Redis, API e o site), incluindo como o Traefik expõe cada um na internet.
- `atualizar-remoto.sh`: script rodado diretamente no servidor para subir
  uma nova versão do CRM. Faz backup do banco, carrega as novas imagens
  (a partir de um arquivo `crm-imagens-<versao>.tar.gz` colocado manualmente
  na pasta) e reinicia os containers na nova versão.
- `reverter-remoto.sh`: script irmão do anterior, para voltar a uma versão
  anterior cuja imagem ainda esteja carregada no servidor.
- `.env.example`: lista os nomes das variáveis de ambiente necessárias,
  sem valores reais. O `.env` de verdade, com senhas e segredos, fica só
  no servidor e nunca deve ser commitado aqui.

## O que ainda não está aqui

O código fonte da aplicação (o que gera as imagens `crm-michele-api` e
`crm-michele-web`) não está neste repositório. As imagens chegam ao
servidor já compiladas, como um arquivo `.tar.gz`, então o código fonte
em si provavelmente vive em outra máquina (de quem programa o CRM). Trazer
esse código para cá é um passo separado, pendente.

## Fluxo de atualização hoje (manual)

1. O código é alterado e as imagens são construídas em outra máquina.
2. As imagens são exportadas e compactadas como `crm-imagens-<versao>.tar.gz`.
3. Esse arquivo é colocado em `/root/crm-michele` no servidor.
4. No servidor, roda-se `./atualizar-remoto.sh <versao>`.

Não existe, até o momento, nenhuma atualização automática a partir deste
repositório: subir uma alteração aqui no GitHub não muda nada no servidor
por si só. Isso exigiria configurar um pipeline de implantação à parte.
