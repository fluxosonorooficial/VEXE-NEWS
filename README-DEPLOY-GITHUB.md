# VEXGAME NEWS — GitHub Pages (com capas nas matérias)

Snapshot do site em **08/12/2026, 18:51 (Brasília)** — 80 notícias em PT-BR, 70 com capa original da fonte e 18 trailers/gameplays.

## Arquivos (todos na raiz, sem pastas)

- `index.html` — a página do site
- `articles.js` — as 80 notícias (com o campo `image` da capa)
- `articles.json` — as mesmas notícias em JSON
- `full-articles.js` — texto completo em PT-BR das 4 matérias mais recentes
- `videos.js` — os 18 trailers/gameplays mais recentes
- `vex-avatar.webp` — o avatar do Vex
- `.nojekyll` — arquivo vazio, deixa o GitHub Pages servir o site como está

## Como subir (do zero, no computador)

1. No GitHub, crie (ou abra) o repositório público `VEXE-NEWS`, na conta `fluxosonorooficial`.
2. Baixe o ZIP `vexgame-news-com-imagens.zip` e extraia.
3. Abra a pasta extraída, **selecione tudo que está dentro dela** e arraste para o repositório (Add file → Upload files).
4. Importante: os arquivos têm que ficar **direto na raiz** do repositório, e não dentro de outra pasta. O `index.html` tem que aparecer na lista principal do repositório.
5. Clique em **Commit changes**.
6. Vá em **Settings → Pages → Source: Deploy from a branch → main → / (root) → Save**.
7. Espere 1 a 3 minutos e abra: https://fluxosonorooficial.github.io/VEXE-NEWS/

## Para atualizar depois

Peça um novo snapshot ("atualiza o snapshot do VEXGAME NEWS"), baixe o novo ZIP e suba os arquivos por cima dos antigos, no mesmo repositório. O link continua o mesmo.

## Sobre as capas

- 70 das 80 matérias trazem a capa original da fonte (a imagem `og:image` da matéria, verificada).
- As 10 matérias do **GameSpot** não têm capa: o site do GameSpot bloqueia o acesso (erro 403) e não libera a imagem. Nesses cartões aparece um gradiente vermelho/roxo com "VEXGAME NEWS", sem imagem quebrada.
- Se alguma capa falhar ao carregar no celular de alguém, o cartão mostra só o gradiente — nunca o ícone de imagem quebrada.
