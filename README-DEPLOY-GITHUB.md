# VEXGAME NEWS — GitHub Pages (texto completo em todas as matérias + aba Promoções + DESTAQUE DO DIA)

## O que mudou nesta versão

- **Nova seção ⭐ DESTAQUE DO DIA:** no topo da aba de notícias, a melhor notícia do dia em destaque — capa grande, título grande, resumo em português e botão "Ler agora" que abre o texto completo dentro do site. A matéria em destaque não se repete na grade abaixo.
  - **Escolha automática, nada fixo:** o destaque é calculado na hora pelo navegador (função `pickDestaque()` no `index.html`), entre as matérias com capa e texto completo em português. Pontos: fonte principal (IGN, GameSpot, Polygon, IGN Brasil) = 30; fontes grandes = 20; demais = 10; +25 por ter texto completo; +10 por ter capa; +8 por tema grande no título (GTA, lançamento, trailer, anúncio, The Game Awards, vazamento, remake, grátis, expansão, DLC, Star Wars — máx. +24); −0,3 por hora de idade. Desempate: mais recente, depois texto maior. Ou seja: quando chega uma notícia maior, o destaque muda sozinho — sem subir arquivo novo.
  - No teste desta versão, o destaque foi **"Star Wars é a próxima expansão Universes Beyond de Magic: The Gathering"** (GameSpot, 08/12/2026, texto completo de 1.415 caracteres).
  - O destaque só aparece na visão geral (sem busca e sem filtro de categoria); ao buscar ou filtrar, ele some para não confundir.
  - **Legibilidade:** borda dourada, selo "DESTAQUE DO DIA", fundo mais escuro atrás do texto e sombra forte no título — o mesmo reforço que já tinha sido aplicado à manchete.
- **Nova aba 🏷️ Promoções:** os melhores descontos de games, com capa, preço original riscado, preço em promoção, selo de desconto e botão para a loja oficial.
  - **Steam em reais (R$):** 24 ofertas conferidas na Steam Brasil em 09/12/2026 — ex.: The Walking Dead: The Telltale Definitive Series −90% (R$ 134,99 → R$ 13,49), theHunter: Call of the Wild −85% (R$ 8,99), Chained Echoes −80% (R$ 16,00).
  - **GOG, Epic Games e Fanatical em dólares (US$):** 16 ofertas via CheapShark — ex.: LIMBO US$ 1.24 (−90%), INSIDE US$ 2.49 (−90%).
  - **🎮 Jogos grátis:** Strange Antiquities grátis na Epic Games Store até 10/12/2026 às 13:00 (era R$ 46,99) + jogo misterioso grátis a partir de 10/12/2026; e os grátis para jogar mais populares da Steam (Counter-Strike 2, Dota 2, PUBG, Marvel Rivals, Warframe, Overwatch).
  - Botão **"Buscar ofertas ao vivo"** na aba: busca as ofertas do momento direto da CheapShark, sem sair do site.
- **Título da manchete mais legível:** a manchete agora tem fundo mais escuro e sombra forte no texto, para o título branco não ficar apagado sobre o fundo roxo. O mesmo reforço foi aplicado aos títulos grandes dos cards e do leitor.
- **Visual mais polido:** cards com elevação ao passar o mouse, selo verde de desconto, preço em destaque e filtro por loja na aba de promoções.
- **Texto completo em PT-BR dentro do site: 80 das 80 matérias.** Ao clicar numa matéria, ela abre no próprio site com o texto completo traduzido, resumo e pontos principais — sem precisar sair para a fonte original. O botão da fonte continua lá no final, só para conferir.
- **Todas as 80 matérias têm capa (80/80).** As capas do Kotaku e do GameSpot são servidas pelo proxy público de imagens `images.weserv.nl`, porque os sites originais bloqueiam o carregamento direto da imagem no navegador do visitante. As demais fontes usam a imagem original direta.
- **Lista atualizada:** retrato das 80 notícias ao vivo em 08/12/2026, 23:14 (Brasília), incluindo as mais recentes (Teardown, BAFTA 2027, Warframe, Kojima, Valve, Camouflaj).
- **Aviso honesto:** IGN, GamesRadar+, PC Gamer, Kotaku e GameSpot bloqueiam a leitura direta da página original. Os corpos dessas matérias foram feitos a partir da mesma história contada em outra fonte confiável — são fiéis à notícia, mas não são a tradução palavra por palavra do original. A matéria 621 ("Os 25 melhores filmes de 2026") usa o ranking da Inverse, com aviso no próprio texto, porque a lista da GamesRadar+ bloqueou o acesso.
- **Prime Gaming não entrou:** não existe API pública gratuita do Prime Gaming — só com login ou raspagem do site, então ficou de fora. As ofertas grátis cobertas são Epic Games Store (jogo grátis da semana) e Steam (grátis para jogar).

## O que mudou nesta versão

- **Texto completo em PT-BR dentro do site: 80 das 80 matérias.** Ao clicar numa matéria, ela abre no próprio site com o texto completo traduzido, resumo e pontos principais — sem precisar sair para a fonte original. O botão da fonte continua lá no final, só para conferir.
- **Todas as 80 matérias têm capa (80/80).** As capas do Kotaku e do GameSpot são servidas pelo proxy público de imagens `images.weserv.nl`, porque os sites originais bloqueiam o carregamento direto da imagem no navegador do visitante. As demais fontes usam a imagem original direta.
- **Lista atualizada:** retrato das 80 notícias ao vivo em 08/12/2026, 23:14 (Brasília), incluindo as mais recentes (Teardown, BAFTA 2027, Warframe, Kojima, Valve, Camouflaj).
- **Aviso honesto:** IGN, GamesRadar+, PC Gamer, Kotaku e GameSpot bloqueiam a leitura direta da página original. Os corpos dessas matérias foram feitos a partir da mesma história contada em outra fonte confiável — são fiéis à notícia, mas não são a tradução palavra por palavra do original. A matéria 621 ("Os 25 melhores filmes de 2026") usa o ranking da Inverse, com aviso no próprio texto, porque a lista da GamesRadar+ bloqueou o acesso.

## Como subir (upload flat, na raiz)

1. Extraia o ZIP.
2. No repositório `VEXE-NEWS`, clique em **Add file → Upload files**.
3. Selecione **tudo que está dentro da pasta extraída** (não a pasta em si): `index.html`, `articles.js`, `articles.json`, `full-articles.js`, `videos.js`, `vex-avatar.webp`, `deals.js`, `.nojekyll`, `README-DEPLOY-GITHUB.md`.
4. Clique em **Commit changes** e aguarde 1 a 3 minutos para o Pages reconstruir.

O `index.html` tem que ficar na raiz do repositório, junto com os outros arquivos — sem pasta no meio.

## Atualização

Esta é uma versão estática (retrato das notícias de 08/12/2026, horário de Brasília). O script de atualização automática (v3, já instalado no repositório) preserva estes textos completos e vai completando as notícias novas aos poucos (2 novas + 2 antigas por rodada, a cada 15 minutos).

## Atualizar as promoções

As ofertas do arquivo `deals.js` foram conferidas em 09/12/2026. Para renovar sem subir pacote novo:

1. Suba o arquivo `update-deals.mjs` na pasta `scripts/` do repositório (ele está junto com este pacote, fora do ZIP — peça ele no chat).
2. No workflow `.github/workflows/update-news.yml`, adicione um passo que rode `node scripts/update-deals.mjs` e faça commit de `deals.js` quando mudar — ou rode o script no seu PC de vez em quando e suba o `deals.js` novo.
3. Sem isso, a aba continua mostrando as ofertas conferidas em 09/12/2026 — e o botão **"Buscar ofertas ao vivo"** dentro da aba sempre traz as ofertas do momento da CheapShark.
