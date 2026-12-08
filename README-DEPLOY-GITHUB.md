# VEXGAME NEWS — pacote pronto para o GitHub Pages (grátis, sem Netlify)

> **Não publiquei nada, não comprei domínio e não inventei nenhum link.**
> Este é só o pacote pronto para subir. O link público só existe depois
> que o Wagner seguir o passo a passo abaixo. **Nunca passe senha para
> ninguém, nem para a Muse** — tudo aqui é feito com a conta dele, na
> página do GitHub.

## O que tem nesta pasta

| Arquivo | O que é |
|---|---|
| `index.html` | O site inteiro: capa, busca, filtros, leitor de notícias dentro do site e aba Gameplay & Trailers com player embutido |
| `data/articles.js` | **80 notícias reais em PT-BR** (retrato de 08/12/2026, 08:51 de Brasília), com título, resumo, fonte, categoria, data e link original |
| `data/full-articles.js` | Texto completo em PT-BR de 6 matérias de capa (WoW, GTA 6, Portal 2, Marvel/IA, Vingadores: Guerras Secretas, Back 4 Blood 2) + resumo expandido e pontos principais de outras 8 |
| `data/videos.js` | **18 trailers/gameplays** dos canais oficiais de PlayStation, Xbox e Nintendo, com ficha em PT-BR e player do YouTube embutido |
| `data/articles.json` | A mesma lista de 80 notícias em JSON, para referência/reaproveitamento |
| `assets/vex-avatar.webp` | Avatar do Vex (1600×1600, rosto centralizado). **Atenção:** é uma recriação gerada para esta versão estática, seguindo o perfil do Vex (cabelo preto bagunçado, corrente, camiseta preta, LED vermelho/roxo, neon GAME ON). A foto original do Vex (recorte só no rosto) continua no site original no Muse — para usar a foto exata, basta substituir este arquivo pelo original antes de subir |
| `.nojekyll` | Arquivinho vazio que diz ao GitHub Pages para servir o site do jeito que ele é, sem mexer em nada. Não apague. |

**Não tem `netlify.toml` nesta pasta — de propósito.** O Netlify não
será mais usado. Não há nada do Netlify aqui.

## Como os caminhos funcionam (para não quebrar o site)

Todos os caminhos do site são **relativos** (`data/articles.js`,
`assets/vex-avatar.webp`, sem `/` no começo). Por isso o site funciona
igual nos dois jeitos de link do GitHub Pages:

- Na raiz: `https://seu-usuario.github.io/` (se o repositório se chamar
  `seu-usuario.github.io`)
- Em subpasta: `https://seu-usuario.github.io/vexgame-news/` (se o
  repositório se chamar `vexgame-news`)

Não precisa mudar nada no código para um jeito ou para o outro.

## Passo 1 — criar a conta no GitHub (grátis, 1 vez só)

1. Abra https://github.com e crie uma conta grátis, se ainda não tiver.
   Anote o **nome de usuário** que você escolheu — ele vai aparecer no
   link do site.
2. Confirme o e-mail que o GitHub mandar.

## Passo 2 — criar o repositório

1. Depois de entrar no GitHub, clique no **+** no canto superior direito
   e depois em **New repository**.
2. Em **Repository name**, escreva: `vexgame-news`
3. Deixe em **Public** (o GitHub Pages grátis precisa de repositório
   público para o site abrir para todo mundo).
4. **Não** marque “Add a README file” nem nenhuma outra opção.
5. Clique em **Create repository**.

## Passo 3 — subir os arquivos desta pasta

1. Na página do repositório vazio que acabou de abrir, clique em
   **uploading an existing file**.
2. Arraste **todos os arquivos e pastas desta pasta**
   (`vexgame-news-github-pages`) para dentro da página: `index.html`,
   `.nojekyll`, a pasta `data` e a pasta `assets`.
   - Atenção: arraste o **conteúdo** da pasta, não a pasta em si por
     cima de outra pasta. O `index.html` tem que ficar na raiz do
     repositório, não dentro de uma subpasta.
   - Se o `.nojekyll` não aparecer na hora de arrastar (ele é um
     arquivo escondido), confira depois na lista de arquivos se ele
     está lá. Se não estiver, crie um arquivo novo chamado
     `.nojekyll` vazio no GitHub.
3. Embaixo, na caixinha “Commit changes”, clique no botão verde
   **Commit changes**.

## Passo 4 — ligar o GitHub Pages

1. No repositório, clique em **Settings** (no menu de cima).
2. No menu da esquerda, clique em **Pages**.
3. Em **Build and deployment**, em **Source**, escolha
   **Deploy from a branch**.
4. Em **Branch**, escolha **main** e a pasta **/ (root)**.
5. Clique em **Save**.
6. Espere 1 a 3 minutos e recarregue a página de Settings → Pages.
   O GitHub vai mostrar o link do site, do tipo:
   `https://seu-usuario.github.io/vexgame-news/`
7. **Copie esse link e mande aqui no chat** — é o link para mandar ao
   amigo e testar no celular.

Se aparecer “Your site is ready to be published” e depois o link, deu
certo. Se der erro 404, espere mais uns minutos e confira se o
`index.html` está na raiz do repositório.

## Passo 5 — quando comprar o domínio (depois, sem pressa)

1. Compre o domínio (ex.: `vexgamenews.com.br`, ~R$ 40/ano no
   Registro.br, Hostinger ou GoDaddy). **Só o domínio é pago. O GitHub
   Pages e a hospedagem continuam grátis.**
2. No repositório, vá em **Settings → Pages → Custom domain** e digite
   o domínio comprado. Clique em **Save**.
3. O GitHub vai mostrar os registros DNS para apontar no site onde o
   domínio foi comprado. Depois de apontar, o site passa a abrir no
   domínio próprio (pode levar de alguns minutos a poucas horas).
4. Marque **Enforce HTTPS** quando ele aparecer disponível.
5. O link antigo `seu-usuario.github.io/vexgame-news/` continua
   funcionando também.

## Como atualizar o site (a parte importante)

Esta versão estática **é um retrato (snapshot)**: ela não busca notícias
novas sozinha. É a maior diferença para a versão com servidor no Muse.

| | Versão com servidor (Muse, atual) | Versão estática (GitHub Pages, este pacote) |
|---|---|---|
| Atualização | Sozinha, a cada **15 minutos** | Só quando gerar um **novo snapshot** e subir de novo |
| Tradução | Na hora, em segundo plano, com busca em outra fonte | Já vem traduzida no snapshot; notícia nova só no próximo snapshot |
| Notícias | 203 no banco, 80 carregadas por vez | 80 neste snapshot |
| Leitor dentro do site | Sim, texto completo/resumo em PT-BR | Sim — texto completo nas 6 de capa, resumo expandido em 8, resumo em PT-BR nas demais |
| Player de vídeo embutido | Sim | Sim (YouTube embutido, sem sair do site) |
| Foto do Vex | Original, recorte só no rosto | Recriação (ver tabela acima) — troque pelo arquivo original se quiser a foto exata |
| Custo de hospedagem | — | **R$ 0** (GitHub Pages grátis) |

**Para atualizar hoje:** peça aqui no chat “atualiza o snapshot do
VEXGAME NEWS”. A Muse gera um novo pacote com as notícias do momento e
você sobe os arquivos novos no repositório do mesmo jeito do passo 3
(pode arrastar por cima dos antigos). Leva menos de 1 minuto e o link
continua o mesmo.

**Para o futuro — automático com GitHub Actions (não feito agora):**
dá para deixar automático de graça com o GitHub Actions: um arquivo de
trabalho agendado (por exemplo, a cada 30 minutos) que busca os feeds
RSS gringos, traduz, gera um novo `data/articles.js` e publica sozinho
no Pages. Isso **não foi implementado agora** de propósito, para não
travar a publicação de hoje — ele precisa de um script de busca e
tradução e de testes, e é o próximo passo depois que o site estiver no
ar e o domínio comprado. Quando quiser, peça “liga a atualização
automática no GitHub Actions”.

## O que foi mantido / o que se perde

**Mantido:** visual escuro vermelho/roxo, Vex apresentando, notícias em
PT-BR com fonte original sempre visível, leitor dentro do site, aba
Gameplay & Trailers com player embutido, busca, filtros por categoria,
manchete em destaque, “Lançamento da semana”.

**Perde-se (por ser estático, sem servidor):** atualização automática a
cada 15 min, tradução sob demanda ao abrir a matéria, busca da mesma
notícia em outra fonte quando a original bloqueia, e as 203 matérias do
banco (o snapshot traz as 80 mais recentes).

**Ganha-se:** link público de verdade, grátis, sem Netlify, que qualquer
pessoa abre no celular sem precisar do Muse — e que aceita domínio
próprio.

## Checagem feita antes de entregar

- Caminhos conferidos: nenhum caminho absoluto (`/data/...`,
  `/assets/...`) no `index.html` nem nos arquivos de dados — todos
  relativos, então funcionam na raiz e em `/vexgame-news/`.
- `node --check` nos 3 arquivos JS de dados: OK.
- 80 artigos em `articles.json` (70 Notícias, 4 Trailers, 3 Lançamentos,
  1 Ofertas, 1 Esports, 1 Reviews).
- 18 vídeos com `video_id` válido do YouTube e capa via `i.ytimg.com`.
- Avatar `assets/vex-avatar.webp` existe (1600×1600).
- `.nojekyll` presente na raiz da pasta.
- `netlify.toml` **removido** desta pasta.
- Nenhuma matéria exibida em inglês: os 4 resumos de vídeo que estavam
  em inglês no feed foram marcados como “resumo em PT-BR pendente” em
  vez de servir a descrição crua em inglês.
- **Não testado:** o deploy real no GitHub Pages (nada foi publicado) e
  o player do YouTube no celular do Wagner — testar no link do passo 4.
- As capas das notícias usam gradiente/texto (as imagens originais do
  artefato não são transferíveis para fora do Muse); as capas dos vídeos
  usam as thumbnails públicas do YouTube.
