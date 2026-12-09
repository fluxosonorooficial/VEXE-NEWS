# VEXGAME NEWS — GitHub Pages (texto completo em todas as matérias, v2)

## O que mudou nesta versão

- **Texto completo em PT-BR dentro do site: 80 das 80 matérias.** Ao clicar numa matéria, ela abre no próprio site com o texto completo traduzido, resumo e pontos principais — sem precisar sair para a fonte original. O botão da fonte continua lá no final, só para conferir.
- **Todas as 80 matérias têm capa (80/80).** As capas do Kotaku e do GameSpot são servidas pelo proxy público de imagens `images.weserv.nl`, porque os sites originais bloqueiam o carregamento direto da imagem no navegador do visitante. As demais fontes usam a imagem original direta.
- **Lista atualizada:** retrato das 80 notícias ao vivo em 08/12/2026, 23:14 (Brasília), incluindo as mais recentes (Teardown, BAFTA 2027, Warframe, Kojima, Valve, Camouflaj).
- **Aviso honesto:** IGN, GamesRadar+, PC Gamer, Kotaku e GameSpot bloqueiam a leitura direta da página original. Os corpos dessas matérias foram feitos a partir da mesma história contada em outra fonte confiável — são fiéis à notícia, mas não são a tradução palavra por palavra do original. A matéria 621 ("Os 25 melhores filmes de 2026") usa o ranking da Inverse, com aviso no próprio texto, porque a lista da GamesRadar+ bloqueou o acesso.

## Como subir (upload flat, na raiz)

1. Extraia o ZIP.
2. No repositório `VEXE-NEWS`, clique em **Add file → Upload files**.
3. Selecione **tudo que está dentro da pasta extraída** (não a pasta em si): `index.html`, `articles.js`, `articles.json`, `full-articles.js`, `videos.js`, `vex-avatar.webp`, `.nojekyll`, `README-DEPLOY-GITHUB.md`.
4. Clique em **Commit changes** e aguarde 1 a 3 minutos para o Pages reconstruir.

O `index.html` tem que ficar na raiz do repositório, junto com os outros arquivos — sem pasta no meio.

## Atualização

Esta é uma versão estática (retrato das notícias de 08/12/2026, horário de Brasília). O script de atualização automática (v3, já instalado no repositório) preserva estes textos completos e vai completando as notícias novas aos poucos (2 novas + 2 antigas por rodada, a cada 15 minutos).
