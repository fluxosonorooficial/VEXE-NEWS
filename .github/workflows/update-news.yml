# .github/workflows/update-deals.yml
# Atualização automática das PROMOÇÕES do VEXGAME NEWS — 1 vez por dia.
#
# O que acontece em cada rodada (09:00 de Brasília, 12:00 UTC):
#   1. Roda scripts/update-deals.mjs, que busca ofertas reais na hora:
#      Steam Brasil (preços em R$), jogos grátis da Epic Games Store e
#      grátis para jogar na Steam.
#   2. Se houver mudança, commita SÓ deals.js na branch main. O GitHub
#      Pages reconstrói o site sozinho em 1 a 3 minutos.
#
# Tudo em reais (R$): não há seção em dólar nem conversão de câmbio.
# Ofertas mudam de dia em dia, por isso 1 vez por dia basta — o workflow
# de notícias continua separado, a cada 15 minutos.
#
# Observações honestas:
#   - O cron do GitHub Actions não é um relógio exato: em horários de pico
#     a rodada pode atrasar alguns minutos. É normal.
#   - Se o repositório ficar 60 dias sem nenhum commit manual, o GitHub
#     pode pausar os agendamentos; basta abrir a aba Actions e reativar.
#   - Se uma loja estiver fora do ar na hora da rodada, o script pula
#     aquela fonte e segue com as outras — a aba nunca fica vazia por isso.

name: Atualizar promoções do VEXGAME NEWS

on:
  schedule:
    # 1 vez por dia, às 09:00 de Brasília (12:00 UTC).
    - cron: "0 12 * * *"
  workflow_dispatch: # permite rodar manualmente em Actions > Run workflow

permissions:
  contents: write

concurrency:
  group: vexgame-news-deals
  cancel-in-progress: false

jobs:
  update:
    runs-on: ubuntu-latest
    steps:
      - name: Baixar o repositório
        uses: actions/checkout@v4

      - name: Instalar o Node.js 20
        uses: actions/setup-node@v4
        with:
          node-version: "20"

      - name: Buscar ofertas e jogos grátis
        run: node scripts/update-deals.mjs

      - name: Publicar mudanças (se houver)
        run: |
          git config user.name "vexgame-news-bot"
          git config user.email "vexgame-news-bot@users.noreply.github.com"
          git add deals.js
          if git diff --cached --quiet; then
            echo "Nenhuma oferta nova. Nada para publicar."
          else
            git commit -m "Atualização automática das promoções — $(date -u +'%Y-%m-%d %H:%M UTC')"
            git push
            echo "Promoções atualizadas. O GitHub Pages reconstrói em 1 a 3 minutos."
          fi
