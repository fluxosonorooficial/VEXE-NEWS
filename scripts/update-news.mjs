// update-news.mjs — Atualização automática do VEXGAME NEWS (GitHub Pages)
// Versão 6 (v6): SÓ FONTES BRASILEIRAS + caça de notícias.
//   - Base: o script ao vivo do repo (commit 6f55df3, 09/12/2026 19:18),
//     que já veio SÓ BR — os 9 feeds gringos já tinham sido removidos lá
//     (IGN, Eurogamer, VG247, Rock Paper Shotgun, GameSpot, PC Gamer,
//     GamesRadar+, Kotaku, Polygon), por decisão do Wagner (09/12/2026,
//     19:08). A v6 mantém a remoção e soma a caça; o loop morto de
//     tradução de gringas novas (4b) foi retirado — tradução só para o
//     corpo das matérias gringas LEGADAS que ainda estão no site.
//     Exclusivas que estouram primeiro lá fora chegam depois, via
//     portal BR — ressalva conhecida e aceita.
//   - Fontes BR diretas (10 feeds RSS): IGN Brasil, Adrenaline, Eurogamer
//     PT, Canaltech, Flow Games, EiNerd, MeuPS, PSX Brasil, GameVicio e
//     Critical Hits. Matérias BR já chegam em PT-BR com texto completo —
//     sem tradução, sem gastar a cota gratuita.
//   - Caça (novo na v6): 6 buscas do Google Notícias PT-BR (games, GTA 6,
//     PS5, Xbox, Nintendo, lançamentos de jogos — todas com when:1d),
//     10 subreddits BR (r/Jogos + 9 candidatos, 1x/hora) e 9 canais BR no
//     YouTube (Opção A: o robô gera videos.js, zero mudança no index.html).
//     A caça tem sub-tetos próprios (Google 6, Reddit 4, YouTube 8/rodada)
//     e nunca expulsa os feeds diretos do limite de 12 BR/rodada.
//   - Tradução: o código de tradução (Google gtx + MyMemory) FICOU no
//     script, mas SÓ serve para completar o corpo das matérias gringas
//     LEGADAS que ainda estão no site (backfill 12+6). Nenhum item novo
//     em inglês pode ser publicado em hipótese alguma: não há mais fonte
//     gringa; item do Google com título em inglês é descartado
//     (looksEnglishTitle) e corpo que não parecer PT-BR é descartado
//     (looksPortuguese); item do Reddit só entra com link para veículo
//     BR da allowlist. Se a tradução falhar, a matéria fica de fora.
//   - Limites preservados da v5: MAX_ARTICLES=200, MAX_BR_NEW_PER_RUN=12,
//     texto completo 12 novas + 6 antigas por rodada (teto 120s),
//     validação de imagens (embed de vídeo vira capa, URL não-imagem
//     rejeitada, nunca URL quebrada guardada), sitemap, feed.xml, share
//     pages e JSON-LD.
// ---------------------------------------------------------------------------
// Roda no GitHub Actions a cada 5 minutos (e manualmente, quando quiser).
// O que ele faz:
//   1. Baixa os RSS das fontes brasileiras (IGN Brasil, Adrenaline,
//      Eurogamer PT, Canaltech Games, Flow Games, EiNerd, MeuPS, PSX
//      Brasil, GameVicio e Critical Hits). Adrenaline e Canaltech têm
//      feeds gerais, então só entram as matérias de games (categoria
//      "Games" no Adrenaline, link /games/ no Canaltech).
//   1b. Caça: busca o Google Notícias PT-BR (6 buscas), os subreddits BR
//      (1x por hora) e os canais BR no YouTube (Opção A — gera videos.js).
//      A caça só soma: item sem link real resolvido (Google) ou sem link
//      para veículo BR confiável (Reddit) fica fora da rodada.
//   2. Compara com as notícias que já estão no site (articles.json).
//      As novas BR entram direto (já em PT-BR, sem tradução e sem gastar
//      a cota). Não há mais matéria gringa nova para traduzir.
//   2b. Capa de cada matéria: usa a imagem do RSS e, quando ela falta,
//       busca a og:image da matéria. Matérias antigas sem capa também
//       são corrigidas (até 10/rodada).
//   2c. Texto completo: as 12 primeiras matérias novas e as 6 matérias
//       antigas sem texto ganham o corpo completo em PT-BR por rodada,
//       com prioridade para as BR (corpo direto do RSS, sem tradução).
//       Nas BR, o corpo vem direto do RSS ou da página original, já em
//       português, sem traduzir — por isso ele conta no limite de 12+6
//       corpos por rodada, mas NÃO no limite de tradução.
//       Se a fonte bloquear ou a tradução falhar, a matéria fica só com
//       o resumo e é tentada de novo depois (24h para bloqueio, 6h para
//       tradução).
//   3. Regrava articles.js / articles.json / full-articles.js na raiz do
//      repositório, o sitemap.xml com a home + uma URL por matéria, o
//      feed.xml (RSS 2.0) com as matérias atuais, e as páginas estáticas
//      de compartilhamento noticia/<id>/index.html — uma por matéria da
//      lista final, com og:image real e JSON-LD (schema.org NewsArticle).
//      O GitHub Pages reconstrói o site sozinho.
//   3b. Por que as páginas noticia/<id>/ existem: os robôs de prévia do
//      WhatsApp, Discord, Facebook e X NÃO executam JavaScript — sem a
//      página estática, o link da matéria abre um 404 para o robô e a
//      prévia sai sem imagem. A página tem og:title, og:description,
//      og:image, og:url e Twitter Card, e redireciona o visitante para
//      /?noticia=<id>. Sem elas, compartilhar no Discord não mostra imagem.
//   3c. Vídeos (YouTube BR, Opção A): o robô também grava videos.js
//      (window.VEX_VIDEOS, máx. 60) para a aba "Gameplay & Trailers".
//      Vídeo NÃO entra em articles.json, NÃO conta no limite de texto
//      completo e NÃO ocupa vaga das 200 matérias. Vídeo não tem texto
//      completo: fica só com resumo + link/player.
//   4. NUNCA publica matéria em inglês: se a tradução falhar, a matéria
//      fica de fora desta rodada e é tentada de novo na próxima.
//
// Tradução gratuita, sem chave paga e sem segredo obrigatório:
//   - 1º Google Translate (endpoint público, sem chave) — melhor qualidade.
//   - 2º MyMemory (sem chave; com o e-mail do dono no segredo opcional
//     MYMEMORY_EMAIL a cota diária sobe de 5 mil para 50 mil caracteres).
//   - Se os dois falharem, a matéria é pulada (nunca em inglês, nunca
//     inventada). O resumo, quando só ele falha, usa uma frase genérica
//     em PT-BR que não inventa nenhum fato.
//
// Uso local (teste):
//   node scripts/update-news.mjs --dry-run            (não grava nada)
//   node scripts/update-news.mjs --no-translate       (só testa os feeds)
//   node scripts/update-news.mjs --existing ./        (pasta com articles.json)
//   MYMEMORY_EMAIL=voce@email.com node scripts/update-news.mjs
//
// Sem dependências: só Node 20+ (fetch embutido). Não precisa npm install.


import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = process.cwd(); // no Actions, o job roda na raiz do repositório
const MAX_ARTICLES = 200; // retenção das matérias de outras fontes; as próprias (VEXGAME NEWS/manual) ficam sempre, além das 200
const MAX_NEW_PER_RUN = 12; // protege as cotas gratuitas de tradução (só as gringas contam)
const MAX_BR_NEW_PER_RUN = 12; // matérias BR novas por rodada (já em PT-BR, sem tradução — o limite aqui é só para não virar o site de uma vez)
// Etapa 2 (15/12/2026): teto de participação por fonte agregada, só na ENTRADA.
// Nenhuma matéria já publicada é apagada por este teto: a base atual dilui aos
// poucos conforme entram matérias de outras fontes (e as próprias, sem teto).
// Fonte abaixo do teto: até 3 das 12 vagas da rodada (25%). Fonte que já está
// no teto ou acima dele na base agregada: só a mais nova da rodada (1), para
// não travar a atualização nem deixar uma fonte só dominar as entradas.
const SOURCE_SHARE_CAP = 0.25;
const MAX_BR_NEW_PER_SOURCE_PER_RUN = 3;
const MAX_BR_NEW_PER_SOURCE_OVER_CAP_PER_RUN = 1;
const MAX_FULL_NEW_PER_RUN = 12; // v5: texto completo — 12 matérias novas por rodada (era 8). Quando o agendamento falha e entram ~19 novas de uma vez, 2 por rodada não davam conta e o total com texto caía rodada após rodada.
const MAX_FULL_BACKFILL_PER_RUN = 6; // v5: texto completo — 6 matérias antigas sem texto por rodada (era 4). O teto de tempo (BODY_BUDGET_MS, 120s) continua valendo: se estourar, o resto fica para a próxima rodada.
const BODY_FETCH_TIMEOUT_MS = 12000; // buscar a página da matéria: 1 tentativa curta
const BODY_MAX_CHARS = 6000; // corpo em inglês: no máximo 6 mil caracteres (o resto é cortado no fim de um parágrafo)
const BODY_CHUNK_CHARS = 1200; // tradução do corpo: em pedaços de até 1.200 caracteres
const BODY_BUDGET_MS = 120000; // teto total do trabalho de texto completo por rodada (busca + tradução)
const BODY_RETRY_BLOCKED_HOURS = 24; // fonte bloqueou (403/tempo esgotado/sem texto): só tenta de novo depois de 24h
const BODY_RETRY_TRANSLATE_HOURS = 6; // tradução do corpo falhou: tenta de novo depois de 6h
const MAX_IMAGE_BACKFILL_PER_RUN = 15; // matérias antigas sem capa corrigidas por rodada
const DELAY_MS = 400; // pausa entre chamadas de tradução
const FETCH_TIMEOUT_MS = 30000;
const OG_FETCH_TIMEOUT_MS = 8000; // capa: 1 tentativa curta por matéria
const IMAGE_FETCH_BUDGET_MS = 150000; // teto total de busca de capas por rodada (camadas extras: WP + Microlink)

// ------------------------------------------------------------ Discord
// Postagem automática das maiores notícias no canal de notícias do
// Discord (servidor Wagnaoplay). O webhook é o segredo
// DISCORD_WEBHOOK_NEWS_URL (Actions secrets) — o valor nunca aparece
// aqui, no log nem em nenhum arquivo; o workflow injeta via env.
// Sem o segredo, esta seção só registra e segue: a atualização do
// site nunca depende do Discord.
const DISCORD_WEBHOOK_URL = process.env.DISCORD_WEBHOOK_NEWS_URL || "";
const DISCORD_MAX_PER_RUN = 1; // no máximo 1 matéria por rodada (redução forte pedida pelo Wagner em 11/12/2026: não inundar o Discord)
const DISCORD_MIN_SCORE = 70; // piso de "bombástica" (mesma escala do Destaque; era 50, subiu em 11/12/2026 a pedido do Wagner)
const DISCORD_MIN_INTERVAL_MIN = 120; // no máximo 1 notícia a cada 2 horas no Discord (redução aprovada pelo Wagner em 11/12/2026 à noite)
const DISCORD_BOMB_SCORE = 80; // bombástica de verdade fura o intervalo de 2 horas e entra na hora
const DISCORD_MAX_AGE_HOURS = 6; // candidata pode esperar a vez por até 6 h (senão esfria e não posta)
const DISCORD_POSTED_FILE = "discord-posted.json"; // estado: ids já postados + última postagem
const DISCORD_POSTED_KEEP = 500; // ids guardados no arquivo de estado
const DISCORD_SITE_URL = "https://vexgamenews.com.br";

const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has("--dry-run");
const NO_TRANSLATE = args.has("--no-translate");
const existingDir = (() => {
  const i = process.argv.indexOf("--existing");
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : ROOT;
})();

// ---------------------------------------------------------------- feeds
// Fontes gringas REMOVIDAS em 09/12/2026, por decisão do Wagner: o site
// fica SÓ com portais BR por enquanto — sem tradução, a matéria já chega
// completa em PT-BR, e quem quiser vai pra fonte original. As 9 que saíram:
// IGN, Eurogamer, VG247, Rock Paper Shotgun, GameSpot, PC Gamer,
// GamesRadar+, Kotaku e Polygon.

// ------------------------------------------------------- feeds brasileiros
// Testados em 09/12/2026 (curl, com User-Agent de navegador): só entram
// os que devolveram RSS de verdade com itens. Fontes BR já publicam em
// PT-BR — título, resumo e corpo não precisam de tradução e não gastam
// a cota gratuita. Cada uma tem sua particularidade:
//   - IGN Brasil: feed próprio (br.ign.com/rss), imagem em <enclosure> e
//     texto no <description> (às vezes curto, aí o corpo vem da página).
//   - Adrenaline: feed geral do site — só entram os itens com categoria
//     "Games" (29 de 40 no teste), para não entrar notícia de tecnologia.
//   - Eurogamer PT: feed de Portugal (eurogamer.pt) — português de
//     Portugal, mas português: sem tradução. Imagem em media:content.
//     O resumo do RSS é só um teaser, então o corpo vem da página.
//   - Canaltech: feed geral — só entram links /games/ (12 de 50 no
//     teste). O <description> já traz o corpo quase completo.
//   - Flow Games: site BR só de games, <content:encoded> com o corpo
//     completo. Só 10 itens por rodada, mas todos de games.
// NÃO entraram (testado, sem feed usável): TecMundo e Voxel (feed vazio,
// HTTP 204), Eurogamer Brasil (não responde), Jovem Nerd e Omelete
// (feed 404), The Enemy (certificado inválido / não responde a robôs).
const BR_FEEDS = [
  { source: "IGN Brasil", url: "https://br.ign.com/rss" },
  { source: "Adrenaline", url: "https://adrenaline.com.br/feed/", filter: "games-category" },
  { source: "Eurogamer PT", url: "https://www.eurogamer.pt/feed" },
  { source: "Canaltech", url: "https://canaltech.com.br/rss", filter: "games-link" },
  { source: "Flow Games", url: "https://flowgames.gg/feed" },
  { source: "EiNerd", url: "https://www.einerd.com/feed/" },
  { source: "MeuPS", url: "https://meups.com.br/feed/" },
  { source: "PSX Brasil", url: "https://psxbrasil.com.br/feed/" },
  { source: "GameVicio", url: "https://www.gamevicio.com/feed", filter: "games-category" },
  { source: "Critical Hits", url: "https://criticalhits.com.br/feed/" },
];

// ------------------------------------------------- caça: Google Notícias (PT-BR)
// Buscas RSS em PT-BR (testadas em 09/12/2026 — ver RELATORIO-FONTES-CACA.md).
// when:1d = só últimas 24h. "jogos" NÃO entra: 15/105 fora do tema
// (esporte). "games" é mais limpo (3/101).
// ATENÇÃO — ponto fraco conhecido: o link do RSS é um redirect do Google
// (news.google.com/rss/articles/CBMi...) e, em 09/12/2026, NENHUM método
// por HTTP simples resolveu esse link para a URL real (o redirect cai na
// página-visualizador do Google; a variante /articles/ cai em
// google.com/sorry + 429). Por isso resolveGoogleNewsLink é best-effort
// COM SKIP SEGURO: sem link resolvido, o item fica fora da rodada —
// NUNCA entra com link do Google. Se a resolução continuar falhando no
// GitHub Actions, as buscas não agregam nada; os feeds diretos BR
// continuam sendo a fonte confiável.
// DESLIGADO em 09/12/2026 às 19:33: o log do Actions (execução 48420487981)
// mostrou 0 de 10 links resolvidos — o Google devolve só a página-visualizador
// e não o link real da matéria. As buscas não agregam nada; os feeds diretos
// BR continuam sendo a fonte confiável. Para religar, basta preencher o array
// de novo (ver RELATORIO-FONTES-CACA.md).
const GOOGLE_NEWS_SEARCHES = [];

const GN_BASE = "https://news.google.com/rss/search";
const GN_LOCALE = "hl=pt-BR&gl=BR&ceid=BR:pt-419";
const GN_RESOLVE_TIMEOUT_MS = 10000; // 1 tentativa curta por item, como BODY_FETCH_TIMEOUT_MS
const GN_MAX_RESOLVE_PER_RUN = 10; // teto de resoluções/rodada: o Google 429/503 escala com volume
const GN_MAX_NEW_PER_RUN = 6; // sub-teto: itens do Google por rodada (dentro do teto BR)
const GN_TITLE_SIMILARITY = 0.8; // Jaccard >= 0,8 = quase-duplicata

// ------------------------------------------------- caça: Reddit BR (Atom)
// Feeds de subreddits BRASILEIROS. Só r/Jogos tem existência confirmada
// por fonte externa; os demais são candidatos a validar no dry-run do
// Actions (sub inexistente só loga FALHOU — ver RELATORIO-FONTES-CACA.md).
// Testado em 09/12/2026 desta VM: o Reddit devolveu 429/404 em tudo
// (bloqueio por IP) — nenhum item real foi lido aqui. O teste de verdade
// é o --dry-run no GitHub Actions.
// DESLIGADO em 09/12/2026 às 20:09: o teste na janela das 20h no Actions
// (execução 48426538007) falhou em 100% dos subs — 404 em r/Jogos, r/brasil
// e r/GamesBrasil; 429 nos demais. Nenhum item retornado. O bloco 1x/hora
// continua, mas não busca nada. Para religar, basta preencher o array de
// novo (lista original em RELATORIO-FONTES-CACA.md).
const REDDIT_BR_FEEDS = [];

// O robô roda a cada 5 min no Actions: bater no Reddit 12x/hora por
// subreddit é pedir 429. Só busca o Reddit 1x por hora — na rodada cujo
// minuto está entre 0 e 4 (uma rodada por hora cai nessa janela).
const REDDIT_WINDOW_MINUTES = 5; // buscar só quando getMinutes() < 5
const REDDIT_DELAY_MS = 2000; // pausa entre um subreddit e o próximo
const REDDIT_BR_MAX_NEW_PER_RUN = 4; // teto de itens do Reddit BR por rodada
// O User-Agent de navegador é o que o Reddit menos bloqueia; o UA de robô
// (VEXGAME-NEWS/1.0) também tomou 429 no teste desta VM.
const REDDIT_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

// Só entra link externo para veículo BRASILEIRO de notícia / vídeo.
// Allowlist, não blocklist: um domínio novo e desconhecido fica de fora
// até ser avaliado (melhor perder uma matéria do que publicar link de
// fórum/meme). SITE BR-ONLY: veículo gringo (ign.com, gamespot.com,
// theverge.com...) NÃO entra — a mesma notícia chega via portal BR.
// Blogs oficiais em inglês (blog.playstation.com, news.xbox.com) também
// ficam fora pelo mesmo motivo.
const REDDIT_BR_TRUSTED_HOSTS = [
  // veículos que o robô já usa como fonte BR (BR_FEEDS)
  "br.ign.com", "adrenaline.com.br", "eurogamer.pt", "canaltech.com.br",
  "flowgames.gg", "einerd.com", "meups.com.br", "psxbrasil.com.br",
  "gamevicio.com", "criticalhits.com.br",
  // outros veículos BR de games/tecnologia
  "tecmundo.com.br", "voxel.com.br", "olhardigital.com.br",
  "uol.com.br", "terra.com.br", "jovemnerd.com.br", "omelete.com.br",
  "nintendoblast.com.br", "comboinfinito.com.br", "gameoverdrive.com.br",
  "ultracombo.com.br", "dropsdejogos.com.br", "centralxbox.com.br",
  // vídeo (a capa vira a miniatura do YouTube via normalizeImageUrl)
  "youtube.com", "youtu.be",
];

// Hosts que NUNCA valem como "matéria": mídia do próprio Reddit, redes
// sociais, encurtadores e fóruns (mesmo que o domínio passe na allowlist
// por engano, esta lista ganha).
const REDDIT_BLOCKED_HOSTS = [
  "reddit.com", "old.reddit.com", "new.reddit.com", "i.redd.it",
  "preview.redd.it", "v.redd.it", "imgur.com", "i.imgur.com",
  "gfycat.com", "streamable.com", "twitter.com", "x.com", "t.co",
  "discord.com", "discord.gg", "facebook.com", "instagram.com",
  "tiktok.com", "twitch.tv", "clips.twitch.tv", "bit.ly", "trib.al",
];

// Títulos de fórum em PT-BR — descartados mesmo com link bom.
// Cobre pergunta, pedido de opinião/ajuda/recomendação, desabafo, meme,
// "olhem meu/minha..." e gíria de post ("eai galera", "só passando").
const REDDIT_FORUM_TITLE_RE =
  /^(o que voc[eê]s|o que voce|algu[eé]m (mais|a[ií])|voc[eê]s|ser[aá] que|e se|qual ([ée]|o|a|jogo)|quais|por ?que|como (fa[cç]o|fazer|consigo|jogo|roda)|vale a pena|opini[aã]o impopular|hot take|comprei|terminei|zerei|avalie|avaliem|ajuda|me ajuda|recomenda|procuro|procurando|discuss[aã]o|d[uú]vida|pergunta|desabafo|rant|meme|meu (pc|setup|primeiro)|minha (primeira|cole[cç][aã]o)|setup|olhem|vejam|eai|e a[ií]|galera|s[oó] (passando|vim|pra))/i;
const REDDIT_RUMOR_RE = /\b(rumor|rumour|leak|leaked|vazamento|vazou|vazado|vazada|supostamente|segundo fontes|insider)\b/i;

// ------------------------------------------------- caça: YouTube BR (Opção A)
// O robô GERA o videos.js da aba "Gameplay & Trailers" (window.VEX_VIDEOS).
// Zero mudança no index.html — aba, cards e player (youtube-nocookie) já
// existem. Vídeo NÃO entra em articles.json, NÃO conta no limite de texto
// completo (12+6/rodada) e NÃO ocupa vaga das 200 matérias.
// IDs confirmados pelo CONTEÚDO DO FEED (<name>), não pelo @handle —
// não trocar (ex.: @PSXBrasil aponta para "Fábio Cunha"; o certo é
// @psx-brasil). Ver RELATORIO-FONTES-CACA.md.
const YT_BR_FEEDS = [
  { source: "PlayStation Brasil", channelId: "UC6i4mzH3OPrZV0p64zoz-Ww", br: true },
  { source: "Xbox Brasil", channelId: "UCi9Uzh14BHqkN7UO_2lbrMw", br: true },
  { source: "GameBlast", channelId: "UCDWxl1MaYfdmJt4Cbi7aZOw", br: true },
  { source: "Nintendo Blast", channelId: "UCCvUSvAX9E1S4UE71bCtOPQ", br: true },
  { source: "IGN Brasil", channelId: "UCfg4PAgKIurlvYJRhhukv_g", br: true },
  { source: "Combo Infinito", channelId: "UC_GqAJpzUzTkXzTIXBYXk1w", br: true },
  { source: "PSX Brasil", channelId: "UCgo8qP50yVGHCaF03qo4ovw", br: true },
  { source: "Flow Games Trailers", channelId: "UC-gFN7bHEyvtevqhd86z-JQ", br: true },
  { source: "Omelete Z", channelId: "UCr5OeB8s6JolHpT8aLtyB_Q", br: true },
];

// Tetos dos vídeos (fora dos limites de matérias e de texto completo).
const MAX_YT_PER_CHANNEL = 3; // vídeos novos por canal, por rodada
const MAX_YT_NEW_PER_RUN = 8; // vídeos novos no total, por rodada
const MAX_VIDEOS = 60; // vídeos guardados no videos.js

// Títulos que NÃO são notícia/trailer: lives, VOD de live, podcast,
// AMA, spoilercast e cortes de podcast. O RSS não marca live/Short nem
// traz duração — o filtro por título é o que existe.
// "ao vivo": 9/15 do Combo Infinito e 2/15 da IGN Brasil são lives.
// "#shorts": pega parte dos Shorts (os que trazem a tag no título).
// "corte": a IGN Brasil marca cortes de podcast/debate como "Corte Controle²".
const YT_SKIP_TITLE_RE =
  /🔴|\blive\b|livestream|live stream|\bao vivo\b|#shorts|\bama\b|podcast|spoilercast|\bcorte\b|gamescoop|backseat gaming/i;

// Resumo genérico de vídeo: não inventa nenhum fato (mesmo papel do
// GENERIC_SUMMARY, mas falando de vídeo e não de matéria).
const YT_GENERIC_SUMMARY =
  "Assista ao vídeo no YouTube — o link está no final desta página.";


// ---------------------------------------------------------------- util
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* Entidades HTML nomeadas (acentos PT-BR e símbolos comuns): fonte externa em PT manda &eacute; etc. Sem isto o texto publicado mostrava a entidade crua ("pr&eacute; mios"). Decodifica na entrada (tag/stripHtml) e na limpeza do já publicado (cleanBoilerplate/applyTextRules), inclusive dupla codificação (&amp;eacute;). */ const NAMED_HTML_ENTITIES = { amp:"&", lt:"<", gt:">", quot:'"', apos:"'", nbsp:" ", ensp:" ", emsp:" ", thinsp:" ", shy:"", copy:"©", reg:"®", trade:"™", deg:"°", plusmn:"±", times:"×", divide:"÷", middot:"·", bull:"•", hellip:"…", ndash:"–", mdash:"—", lsquo:"‘", rsquo:"’", ldquo:"“", rdquo:"”", laquo:"«", raquo:"»", euro:"€", pound:"£", yen:"¥", cent:"¢", sect:"§", para:"¶", micro:"µ", sup1:"¹", sup2:"²", sup3:"³", frac12:"½", frac14:"¼", frac34:"¾", iexcl:"¡", iquest:"¿", ordf:"ª", ordm:"º", aacute:"á", agrave:"à", acirc:"â", atilde:"ã", auml:"ä", aring:"å", aelig:"æ", ccedil:"ç", eacute:"é", egrave:"è", ecirc:"ê", euml:"ë", iacute:"í", igrave:"ì", icirc:"î", iuml:"ï", ntilde:"ñ", oacute:"ó", ograve:"ò", ocirc:"ô", otilde:"õ", ouml:"ö", oslash:"ø", uacute:"ú", ugrave:"ù", ucirc:"û", uuml:"ü", yacute:"ý", yuml:"ÿ", szlig:"ß", oelig:"œ", scaron:"š", fnof:"ƒ", circ:"ˆ", tilde:"˜", Aacute:"Á", Agrave:"À", Acirc:"Â", Atilde:"Ã", Auml:"Ä", Aring:"Å", AElig:"Æ", Ccedil:"Ç", Eacute:"É", Egrave:"È", Ecirc:"Ê", Euml:"Ë", Iacute:"Í", Igrave:"Ì", Icirc:"Î", Iuml:"Ï", Ntilde:"Ñ", Oacute:"Ó", Ograve:"Ò", Ocirc:"Ô", Otilde:"Õ", Ouml:"Ö", Oslash:"Ø", Uacute:"Ú", Ugrave:"Ù", Ucirc:"Û", Uuml:"Ü", Yacute:"Ý", OElig:"Œ", Scaron:"Š", dagger:"†", Dagger:"‡", permil:"‰", lsaquo:"‹", rsaquo:"›", sbquo:"‚", bdquo:"„", prime:"′", Prime:"″", oline:"‾", frasl:"⁄", minus:"−", lowast:"∗", radic:"√", prop:"∝", infin:"∞", ang:"∠", and:"∧", or:"∨", cap:"∩", cup:"∪", int:"∫", there4:"∴", sim:"∼", cong:"≅", asymp:"≈", ne:"≠", equiv:"≡", le:"≤", ge:"≥", sub:"⊂", sup:"⊃", nsub:"⊄", sube:"⊆", supe:"⊇", oplus:"⊕", otimes:"⊗", perp:"⊥", sdot:"⋅", larr:"←", uarr:"↑", rarr:"→", darr:"↓", harr:"↔", alpha:"α", beta:"β", gamma:"γ", delta:"δ", epsilon:"ε", theta:"θ", lambda:"λ", mu:"μ", pi:"π", sigma:"σ", tau:"τ", phi:"φ", omega:"ω", Alpha:"Α", Beta:"Β", Gamma:"Γ", Delta:"Δ", Theta:"Θ", Lambda:"Λ", Pi:"Π", Sigma:"Σ", Phi:"Φ", Omega:"Ω" }; function decodeEntitiesLegacy(s) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&#8217;/g, "'")
    .replace(/&#8220;/g, '"')
    .replace(/&#8221;/g, '"')
    .replace(/&#8211;/g, "–")
    .replace(/&#8212;/g, "—")
    .replace(/&#8230;/g, "…")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

/* A fonte às vezes parte a palavra no acento: "pr&eacute; mios", "vota&ccedil;&atilde; o", "dispon&iacute; vel". Recola só quando o pedaço seguinte não é palavra solta ou é sufixo típico; "j&aacute; est&aacute;", "chegar&aacute; no" e "ser&aacute; feita" mantêm o espaço. */ const ENTITY_SPLIT_SUFFIXES = new Set("mios mia mias vel veis rie ries ria rias rio rios cio cia cias ncia ncias gina ginas quina quinas cil ceis ltimo ltima ltimos ltimas fico fica ficos ficas pido pida pidos pidas pidamente ximo xima ximos ximas dia dias dio dios rea reas lise lises bito bita bitos bitas dito dita ditos ditas rito rita vido vida todo toda todos todas cie cies cula culo culas culos tulo tula tulos tulas nimo nima nimos nimas sica sico sicas sicos blico blica blicos blicas nico nica nicos nicas mida mido midas midos xito xita grafia grafias logia logias metro metros grafo grafa fonia scopia dade dades mente mento mentos amento amentos ador adora adores ado ada ados adas ido ida idos idas ando endo indo es ou eu ei ar er ir al el il ol am em ais eis ois uis mara mpada mica mico ntico ntica stico stica gico gica logo loga pria prio prias prios tima timo timas timos tica tico ticas ticos digo diga dulo dula camente vamente damente lmente rmente smente tamente velmente az ez iz oz uz poca pocas is ndice ndices ngulo ngulos nfase nfases rgão rgãos gua guas cone cones ndio ndios".split(" ")); const ENTITY_COMPLETE_WORDS = new Set("já está será até só após também você avô avó aí daí não irmã amanhã manhã maçã romã põe têm vêm dão são vão estão além através três mês português inglês francês japonês mãe pão mão chão irmão coração café chá sofá jacaré maré boné filé purê bebê cipó dominó paletó metrô robô vovô vovó açaí".split(" ")); const ENTITY_COMMON_WORDS = new Set("a e o as os de do da dos das em no na nos nas se que para com por pelo pela mais como mas ao aos um uma uns umas foi ser ter tem vai quer pode hoje bem mal sim vem cedo dele dela deles delas entre sobre desde quando onde muito pouco este esta esse essa isso isto ele ela eles elas meu minha seu sua novo nova grande outro outra mesmo mesma depois antes agora aqui ali".split(" ")); function shouldJoinEntitySplit(word, frag) { const w = word.toLowerCase(); const last = w.slice(-1); if (!last || !/[a-zà-ÿ]/.test(last)) return false; if (frag.length === 1) { if (!"aeiou".includes(frag)) return true; return "çãõ".includes(last) && !ENTITY_COMPLETE_WORDS.has(w); } if (last === "ç") return true; if (ENTITY_SPLIT_SUFFIXES.has(frag)) return !ENTITY_COMPLETE_WORDS.has(w); if ("âôãõ".includes(last) && frag.length <= 4 && !ENTITY_COMMON_WORDS.has(frag)) return true; return false; } function stripHtml(s) {
  // Bloco de estilo/script nunca é texto da matéria: sem tirar o bloco
  // inteiro antes, o CSS do widget da fonte (ex.: MeuPS, matéria 4187 em
  // 16/12/2026) vazava como texto no corpo e nos Pontos principais.
  const semCodigo = String(s || "").replace(/<(script|style|noscript|svg|iframe|template)[\s\S]*?<\/\1>/gi, " ");
  return decodeEntities(semCodigo.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim());
}
/* Trava anti-código (Wagner, 16/12/2026): mesmo se um bloco de estilo
   escapar da extração, ele não pode chegar ao leitor. Remove regras CSS
   coladas no texto e reconhece parágrafo que é código, não matéria. */
function stripCssRules(text) {
  let t = String(text || "");
  for (let i = 0; i < 4; i++) {
    const antes = t;
    t = t.replace(/@(?:font-face|media|keyframes|supports|import|charset)[^{;]*\{[\s\S]*?\}\s*\}?/gi, " ");
    t = t.replace(/[.#][\w-]+(?:\s*[.#:*][\w-]*(?:\([^)]*\))?|\s+[a-z][\w-]*)*\s*\{[^{}]*\}/g, " ");
    t = t.replace(/(?:^|\s)[a-z][\w-]*(?:\s*,\s*[.#a-z][\w-]*)*\s*\{[^{}]*:[^{}]*\}/gi, " ");
    if (t === antes) break;
  }
  // Sobrou seletor quebrado (ex.: "*::before" partido): corta do primeiro
  // marcador de código em diante, preservando a frase boa colada antes.
  const corte = t.search(/(?:^|\s)[.#][\w-]+(?:[.#:\s*][\w*-]*)*\s*\{|@(?:font-face|media|keyframes|supports)|--[\w-]+\s*:|!important/);
  if (corte > 0 && looksLikeCode(t.slice(corte))) t = t.slice(0, corte).trim();
  return t;
}
function looksLikeCode(t) {
  const s = String(t || "");
  if (/!important|@font-face|@media|@keyframes|--[\w-]+\s*:|var\(--/.test(s)) return true;
  if (/[.#][\w-]+\s*\{[^}]*:[^}]*\}/.test(s)) return true;
  const braces = (s.match(/[{}]/g) || []).length;
  const semis = (s.match(/;/g) || []).length;
  return braces >= 2 && semis >= 3;
}

function decodeEntityTokens(s) { let out = String(s ?? ""); for (let i = 0; i < 3; i++) { const before = out; out = out.replace(/&(#x[0-9a-fA-F]+|#\d+|[A-Za-z][A-Za-z0-9]+);/g, (m, body) => { if (body[0] === "#") { const cp = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10); return cp > 0 && cp < 0x110000 && !(cp >= 0xd800 && cp <= 0xdfff) ? String.fromCodePoint(cp) : m; } const v = NAMED_HTML_ENTITIES[body] ?? NAMED_HTML_ENTITIES[body.toLowerCase()]; return v === undefined ? m : v; }); if (out === before) break; } return out; } function decodeEntities(s) { const joined = String(s ?? "").replace(/([A-Za-zÀ-ÿ]+(?:&(?:[A-Za-z][A-Za-z0-9]*|#\d+|#x[0-9A-Fa-f]+);)+) +([a-zà-ÿ]{1,8})(?=[\s.,;:!?%)\]}"»'\-]|$)/g, (m, word, frag) => shouldJoinEntitySplit(decodeEntityTokens(word), frag) ? word + frag : m); const decoded = decodeEntityTokens(joined); return decoded.replace(/([A-Za-zÀ-ÿ]{1,20}) +([a-zà-ÿ]{1,8})(?=[\s.,;:!?%)\]}"»'\-]|$)/g, (m, word, frag) => shouldJoinDecodedSplit(word, frag) ? word + frag : m); } function shouldJoinDecodedSplit(word, frag) { const w = word.toLowerCase(); const last = w.slice(-1); if (!"áàâãéèêíïóôõúùüç".includes(last)) return false; if (w.length === 1) return ["poca","pocas","az","is","rie","ries","mios","vel","cio","ncia","rea","lise","bito","gua","xito","timo","til","nico","ndice","cone","ltimo","ltima"].includes(frag) || (frag.length === 1 && !"aeiou".includes(frag)); if (frag.length === 1) { if (!"aeiou".includes(frag)) return true; return "çãõ".includes(last) && !ENTITY_COMPLETE_WORDS.has(w); } if (last === "ç") return true; if (ENTITY_SPLIT_SUFFIXES.has(frag)) return !ENTITY_COMPLETE_WORDS.has(w); return false; } function tag(block, name) {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m ? decodeEntities(m[1].trim()) : "";
}

function attr(block, name, attrName) {
  const m = block.match(new RegExp(`<${name}[^>]*${attrName}="([^"]+)"`, "i"));
  return m ? decodeEntities(m[1]) : "";
}

function normalizeLink(link) {
  try {
    const u = new URL(link);
    u.search = "";
    u.hash = "";
    return u.toString().replace(/\/$/, "");
  } catch {
    return link.trim().replace(/\?.*$/, "").replace(/\/$/, "");
  }
}

// ------------------------------------------------------------- capa (imagem)
// Kotaku e GameSpot bloqueiam o hotlink direto no navegador (Cloudflare /
// anti-robô): a URL existe e o curl retorna 200, mas no navegador a capa
// fica em branco e o card cai para o gradiente. O proxy images.weserv.nl
// busca a imagem no servidor e a entrega com cabeçalhos cross-origin —
// é o mesmo padrão do snapshot com capas (80/80), onde só Kotaku (11) e
// GameSpot (10) foram proxados e as outras 59 ficaram diretas.
const PROXY_HOSTS = ["kotaku.com", "gamespot.com"];

function isProxyHost(host) {
  const h = (host || "").toLowerCase().replace(/^www\./, "");
  return PROXY_HOSTS.includes(h);
}

function proxyImageUrl(url) {
  try {
    const u = new URL(url);
    // O weserv recebe só host+caminho, sem query (a query de tamanho
    // das fontes — ?w=300, ?w=636 — não faz sentido proxada).
    return `https://images.weserv.nl/?url=${u.host}${u.pathname}&w=1200`;
  } catch {
    return null;
  }
}

// --- Imagens que não são imagem ---------------------------------------
// Feeds às vezes entregam o link de um VÍDEO no campo de imagem (ex.:
// PSX Brasil e Flow Games mandam youtube.com/embed/<id>). O card
// tentava carregar uma página HTML como foto e a capa quebrava. Regra:
// embed de vídeo vira a capa do vídeo; URL que não parece imagem vira
// null e o fluxo cai para a og:image da matéria (ou fica sem capa —
// nunca URL quebrada guardada).
const IMAGE_EXT_RE = /\.(jpg|jpeg|png|webp|gif|avif|bmp)(\?|#|$)/i;

function extractVideoId(html){ if(!html) return ""; const s=String(html).split("&amp;").join("&"); const pats=[/youtube(-nocookie)?[.]com[/]embed[/]([A-Za-z0-9_-]{6,})/i,/youtube[.]com[/]watch[?][^"<> ]*v=([A-Za-z0-9_-]{6,})/i,/youtu[.]be[/]([A-Za-z0-9_-]{6,})/i,/i[.]ytimg[.]com[/]vi[/]([A-Za-z0-9_-]{6,})[/]/i,/youtube[.]com[/]shorts[/]([A-Za-z0-9_-]{6,})/i]; for(const p of pats){ const m=s.match(p); if(m) return m[2]||m[1]; } return ""; } function youtubeVideoId(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  const m = s.match(/(?:youtube\.com\/(?:embed\/|shorts\/|watch\?(?:[^#]*&)?v=)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/i);
  return m ? m[1] : null;
}

function youtubeThumbUrl(videoId) {
  return `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;
}

// Confere se a capa maxresdefault do YouTube existe de verdade (nem
// todo vídeo tem: os mais antigos ou sem miniatura HD devolvem 404).
// Se for 404, cai para hqdefault, que existe para todo vídeo público.
// Outro erro HTTP ou falha de rede mantém a maxresdefault.
async function verifyYoutubeThumb(url) {
  if (!url || !url.startsWith("https://i.ytimg.com/vi/") || !url.endsWith("/maxresdefault.jpg")) return url;
  try {
    const res = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(8000) });
    if (res.ok) return url;
    if (res.status === 404) return url.replace(/\/maxresdefault\.jpg$/, "/hqdefault.jpg");
    return url;
  } catch {
    return url;
  }
}

// Normaliza a URL da capa: resolve relativa contra o link da matéria,
// troca http por https, converte embed de vídeo para a capa do vídeo,
// descarta o que não é imagem e proxa Kotaku / GameSpot. Devolve null
// quando não há capa usável — nunca inventa URL.

// Logo genérico de portal NUNCA vira capa (bug 11042/10156: og:image do
// MeuPS é o logo MeuPlayStation.jpg de 2020, sem a palavra "logo" no nome,
// então passava no filtro /logo[-_.]/ e travava como capa real, sem
// backfill). Nome de arquivo = marca do portal, ou caminho conhecido de
// logo/placeholder de fonte, é descartado em toda camada (RSS, página,
// WP, Microlink) e o fluxo cai para a próxima candidata/capa da marca.
const GENERIC_PORTAL_COVER_RE = /(?:^|\/)(?:meuplaystation|meups|psxbrasil|psx-brasil|gamevicio|criticalhits|critical-hits|flowgames|flow-games|einerd|adrenaline|canaltech|eurogamer|ign|gamespot)(?:[-_.](?:logo|brand|placeholder|default|og|share|social|avatar|icon))?\.(?:jpe?g|png|webp|gif|avif)(?:\?|#|&|$)/i;
function isGenericPortalCover(raw) {
  if (!raw || typeof raw !== "string") return false;
  let u = raw.trim();
  try { u = decodeURIComponent(u); } catch {}
  // weserv/photon: o caminho real vai embutido na URL do proxy.
  return GENERIC_PORTAL_COVER_RE.test(u) || /meups\.com\.br\/wp-content\/uploads\/2020\/03\/MeuPlayStation\.jpg/i.test(u);
}

// Capa manual hospedada no próprio site (og/<id>.jpg conferida e subida
// na mão): vale como capa real da matéria e NUNCA é apagada pelo reparo/
// backfill. Regressão 11042 (01/01/2027): a trava do logo genérico
// invalidou a image do MeuPS e o reparo apagou junto o og manual bom
// (arte GTA VI), o backfill não achou capa real na fonte e a matéria
// caiu na capa da marca com og 404. Com o override, a image passa a ser
// o próprio og manual e nenhuma camada mexe nele.
const MANUAL_COVER_OVERRIDES = {
  11042: "https://vexgamenews.com.br/og/11042.jpg", // GTA VI, arte oficial Rockstar enquadrada (fonte só traz logo genérico MeuPS)
  11139: "https://vexgamenews.com.br/og/11139.jpg", // Feliz 2027 PSX: og real da fonte (fogos PlayStation); RSS só trouxe miniatura de vídeo embutido (Order Automatica)
  11295: "https://vexgamenews.com.br/og/11295.jpg", // Ofertas Steam: banner largo da fonte cortava o texto no og gerado; og manual com a arte inteira sobre fundo desfocado
  11864: "https://vexgamenews.com.br/og/11864.jpg", // Vingadores/Wolverine EiNerd: entrou sem foto (capa da marca, og 404); og manual com a arte oficial da fonte inteira sobre fundo desfocado
  11873: "https://vexgamenews.com.br/og/11873.jpg", // Sonic/Cacau Show PSX: fonte retrato cortava cabecas das miniaturas no og gerado; og manual so com a secao Sonic inteira sobre fundo desfocado
  11874: "https://vexgamenews.com.br/og/11874.jpg?v=20270102capa", // Killer Peter Critical Hits: fonte retrato cortava o logo no og gerado; og manual com a arte inteira sobre fundo desfocado
  11910: "https://vexgamenews.com.br/og/11910.jpg?v=20270102capa", 11925: "https://vexgamenews.com.br/og/11925.jpg?v=20270102capa", // Caixa LEGO Star Wars: fonte retrato cortava caixa/logo; og manual com caixa/logo inteiros sobre fundo desfocado.
};
function manualCover(a) {
  const url = a && MANUAL_COVER_OVERRIDES[a.id];
  if (!url) return null;
  try {
    const f = join(ROOT, "og", `${a.id}.jpg`);
    if (existsSync(f) && capaLocalValida(readFileSync(f))) return url;
  } catch {}
  return null; // sem o arquivo válido no repo, não aponta para 404
}

function normalizeImageUrl(raw, link) {
  if (!raw) return null;
  let url = decodeEntities(String(raw).trim());
  if (!url || url.startsWith("data:")) return null;
  try {
    url = new URL(url, link).toString();
  } catch {
    return null;
  }
  if (!/^https?:\/\//i.test(url)) return null;
  url = url.replace(/^http:\/\//i, "https://");
  // Vídeo no lugar da imagem: vira a capa do vídeo (maxresdefault; a
  // conferência com fallback para hqdefault acontece em resolveImage e
  // no reparo das antigas, que são assíncronos).
  const ytId = youtubeVideoId(url);
  if (ytId) return youtubeThumbUrl(ytId);
  if (/\.svg(\?|$)/i.test(url)) return null;
  if (/\/logo[-_.]/i.test(url) || /placeholder/i.test(url)) return null;
  if (isGenericPortalCover(url)) return null; // logo genérico de portal não é capa (11042)
  if (url.includes("images.weserv.nl")) return url; // já proxada: idempotente
  // A URL precisa parecer imagem: sem extensão de imagem no caminho, é
  // página HTML (ou outro arquivo) — não serve como capa. Devolve null
  // para o fluxo tentar a og:image da matéria.
  try {
    const path = new URL(url).pathname;
    // Exceção: uploads do WordPress e CDNs de imagem às vezes servem a
    // capa sem extensão no caminho (ex.: GameVicio .../gta-vi-...-e1797).
    // og:image dessas pastas é imagem de verdade, não página HTML.
    const looksLikeImagePath = /\/wp-content\/uploads\/|\/images\//i.test(path);
    if (!IMAGE_EXT_RE.test(path) && !looksLikeImagePath) return null;
  } catch {
    return null;
  }
  try {
    const host = new URL(url).hostname;
    if (isProxyHost(host)) return proxyImageUrl(url);
  } catch {
    return null;
  }
  return url;
}

// ------------------------------------------------- capas de vez (12/12/2026)
// Causa das capas faltantes (medido em 12/12/2026 nas 10 sem capa):
//   - MeuPS e PSX Brasil: o feed NÃO traz media:content/enclosure e a
//     imagem destacada não entra no content:encoded quando a matéria não
//     tem imagem no corpo; a página e a API WordPress respondem 403 do
//     Cloudflare ("Just a moment...") para robô — só o feed passa.
//   - GameVicio: feed também sem imagem no corpo; a página responde 200
//     com og:image daqui, mas no GitHub Actions a busca falhava/expirava
//     e não havia segunda camada.
// Camadas até achar a capa REAL da matéria (nunca de outro tema):
//   1. RSS: media:content/thumbnail/enclosure, img (src/data-src/srcset)
//      da descrição/corpo e miniatura de embed do YouTube no corpo;
//   2. página: og:image/twitter:image/JSON-LD/image_src/img/poster/YouTube;
//   3. API WordPress do próprio site (slug -> featured_media/yoast og);
//   4. Microlink (metadados públicos da URL, com retry) — fura o 403 do
//      Cloudflare do MeuPS/PSX e devolve a og:image real da matéria;
//   5. capa gerada da marca (SVG neon + título + categoria) como ÚLTIMO
//      recurso: nenhuma matéria entra sem capa, e o backfill continua
//      tentando trocar a capa da marca pela real nas rodadas seguintes.
const PAGE_BLOCKED_HOSTS = ["meups.com.br", "psxbrasil.com.br"]; // 403 Cloudflare p/ robô: pula página/WP, vai direto ao Microlink
const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
  "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.7",
};
function hostOf(link) {
  try { return new URL(link).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; }
}
function isBrandCover(img) {
  return typeof img === "string" && img.startsWith("data:image/svg+xml") && img.includes("vexgame-news-brand");
}
function xmlEsc(t) {
  return String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
// Capa da marca determinística (mesmo título/categoria = mesmo SVG, sem
// commit à toa): fundo neon escuro, selo da categoria, título e fonte.
function brandCoverUrl(title, category, source) {
  const words = String(title || "VEXGAME NEWS").replace(/\s+/g, " ").trim().split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > 30 && cur) { lines.push(cur); cur = w; } else cur = (cur + " " + w).trim();
    if (lines.length === 4) break;
  }
  if (cur && lines.length < 4) lines.push(cur);
  if (lines.length === 4 && words.join(" ").length > lines.join(" ").length) lines[3] = lines[3].replace(/\s*\S*$/, "") + "…";
  const fs = lines.length <= 2 ? 64 : lines.length === 3 ? 56 : 48;
  const y0 = 340 - ((lines.length - 1) * (fs + 14)) / 2;
  const tspans = lines.map((l, i) => `<tspan x="80" dy="${i === 0 ? 0 : fs + 14}">${xmlEsc(l)}</tspan>`).join("");
  const cat = xmlEsc(String(category || "Games").toUpperCase());
  const src = xmlEsc(source || "");
  const svg = `<svg data-brand="vexgame-news-brand" xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675">`
    + `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b0f2e"/><stop offset=".55" stop-color="#0b0b14"/><stop offset="1" stop-color="#2b0a1e"/></linearGradient>`
    + `<linearGradient id="n" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff2e63"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient></defs>`
    + `<rect width="1200" height="675" fill="url(#g)"/><circle cx="1050" cy="90" r="260" fill="#8b5cf6" opacity=".18"/><circle cx="90" cy="620" r="220" fill="#ff2e63" opacity=".15"/>`
    + `<rect x="0" y="0" width="1200" height="10" fill="url(#n)"/>`
    + `<rect x="80" y="70" width="${Math.max(150, cat.length * 17 + 44)}" height="46" rx="23" fill="url(#n)"/>`
    + `<text x="102" y="101" font-family="Arial,Helvetica,sans-serif" font-size="24" font-weight="bold" fill="#ffffff" letter-spacing="2">${cat}</text>`
    + `<text x="80" y="${y0}" font-family="Arial,Helvetica,sans-serif" font-size="${fs}" font-weight="bold" fill="#ffffff">${tspans}</text>`
    + `<text x="80" y="605" font-family="Arial,Helvetica,sans-serif" font-size="34" font-weight="bold" fill="#ffffff">VEXGAME <tspan fill="#ff2e63">NEWS</tspan></text>`
    + (src ? `<text x="1120" y="605" text-anchor="end" font-family="Arial,Helvetica,sans-serif" font-size="24" fill="#b8b8cc">${src}</text>` : "")
    + `</svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
function srcsetBest(srcset) {
  const parts = String(srcset || "").split(",").map((x) => x.trim()).filter(Boolean);
  let best = null, bestW = -1;
  for (const part of parts) {
    const [url, desc] = part.split(/\s+/);
    const w = desc && /^\d+w$/.test(desc) ? parseInt(desc, 10) : 0;
    if (url && w >= bestW) { best = url; bestW = w; }
  }
  return best;
}
// Candidatas <img> de um HTML (página ou corpo do feed): src, lazy-load
// (data-src/data-lazy-src/data-original) e srcset; fora logo/avatar/ícone.
function imgCandidatesFromHtml(html) {
  const out = [];
  for (const m of String(html || "").matchAll(/<img\b[^>]*>/gi)) {
    const tagHtml = m[0];
    const get = (name) => (tagHtml.match(new RegExp(`\\b${name}=["']([^"']+)["']`, "i")) || [])[1];
    const w = parseInt(get("width") || "0", 10);
    if (w && w < 300) continue;
    const url = get("data-src") || get("data-lazy-src") || get("data-original") || get("data-image")
      || srcsetBest(get("data-srcset") || get("srcset")) || get("src");
    if (url && !/logo|avatar|icon|emoji|gravatar|placeholder|sprite|blank\.|1x1/i.test(url)) out.push(decodeEntities(url));
  }
  return out;
}
function metaImageCandidates(html) {
  const out = [];
  for (const m of String(html || "").matchAll(/<meta\b[^>]*>/gi)) {
    const t = m[0];
    const key = ((t.match(/\b(?:property|name)=["']([^"']+)["']/i) || [])[1] || "").toLowerCase();
    if (!["og:image", "og:image:url", "og:image:secure_url", "twitter:image", "twitter:image:src"].includes(key)) continue;
    const content = (t.match(/\bcontent=["']([^"']+)["']/i) || [])[1];
    if (content) out.push(decodeEntities(content));
  }
  const linkImg = String(html || "").match(/<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/i)
    || String(html || "").match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["']image_src["']/i);
  if (linkImg) out.push(decodeEntities(linkImg[1]));
  return out;
}
function jsonLdImageCandidates(html) {
  const out = [];
  const walk = (v) => {
    if (!v || typeof v !== "object") return;
    if (Array.isArray(v)) { v.forEach(walk); return; }
    for (const [k, val] of Object.entries(v)) {
      if (k === "image") {
        if (typeof val === "string") out.push(val);
        else if (Array.isArray(val)) val.forEach((x) => { if (typeof x === "string") out.push(x); else if (x && x.url) out.push(x.url); });
        else if (val && typeof val === "object" && val.url) out.push(val.url);
      } else walk(val);
    }
  };
  for (const m of String(html || "").matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(m[1].trim())); } catch { /* JSON-LD quebrado: ignora */ }
  }
  return out.filter((u) => !/gravatar|avatar|logo/i.test(u));
}
// Camada 2: página da matéria (pula hosts com 403 conhecido p/ robô).
async function fetchPageImageCandidates(link) {
  if (PAGE_BLOCKED_HOSTS.includes(hostOf(link))) return [];
  try {
    const res = await fetch(link, { headers: BROWSER_HEADERS, signal: AbortSignal.timeout(OG_FETCH_TIMEOUT_MS) });
    if (!res.ok) return [];
    const html = await res.text();
    const posters = [...html.matchAll(/<video[^>]+poster=["']([^"']+)["']/gi)].map((m) => m[1]);
    const yt = youtubeVideoId(html) ? [youtubeThumbUrl(youtubeVideoId(html))] : [];
    return [...metaImageCandidates(html), ...jsonLdImageCandidates(html), ...posters, ...imgCandidatesFromHtml(html), ...yt];
  } catch { return []; }
}
// Camada 3: API WordPress do próprio site (featured_media / yoast og).
async function fetchWpImageCandidates(link) {
  if (PAGE_BLOCKED_HOSTS.includes(hostOf(link))) return [];
  try {
    const u = new URL(link);
    const slug = decodeURIComponent(u.pathname.replace(/\/$/, "").split("/").pop() || "");
    if (!slug) return [];
    const res = await fetch(`${u.origin}/wp-json/wp/v2/posts?slug=${encodeURIComponent(slug)}&_fields=featured_media,yoast_head_json`,
      { headers: BROWSER_HEADERS, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return [];
    const posts = await res.json();
    const post = Array.isArray(posts) ? posts[0] : null;
    if (!post) return [];
    const out = [];
    const yoast = post.yoast_head_json && post.yoast_head_json.og_image;
    if (Array.isArray(yoast)) yoast.forEach((x) => { if (x && x.url) out.push(x.url); });
    if (post.featured_media) {
      const mr = await fetch(`${u.origin}/wp-json/wp/v2/media/${post.featured_media}?_fields=source_url,media_details`,
        { headers: BROWSER_HEADERS, signal: AbortSignal.timeout(8000) });
      if (mr.ok) {
        const media = await mr.json();
        const sizes = media.media_details && media.media_details.sizes;
        if (sizes) for (const k of ["large", "medium_large", "full"]) if (sizes[k] && sizes[k].source_url) out.push(sizes[k].source_url);
        if (media.source_url) out.push(media.source_url);
      }
    }
    return out;
  } catch { return []; }
}
// Camada 4: Microlink — metadados públicos da URL; a og:image real mesmo
// quando a fonte bloqueia robô (MeuPS/PSX). Retry porque a 1ª chamada
// às vezes volta "fail" transitório (medido: 8/10 na 1ª, 10/10 no retry).
async function fetchMicrolinkImageCandidates(link) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`https://api.microlink.io?url=${encodeURIComponent(link)}`,
        { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(15000) });
      if (res.ok) {
        const data = (await res.json()).data || {};
        const img = data.image && data.image.url;
        const logo = data.logo && data.logo.url;
        if (img && img !== logo && !/\/logo[-_.]/i.test(img)) return [img];
      }
    } catch { /* tenta de novo */ }
    if (attempt === 0) await sleep(1500);
  }
  return [];
}
// Confere se a candidata existe de verdade (404/HTML = não serve; 403 de
// hotlink mantém — o navegador pode carregar onde o HEAD não passa).
async function verifyCoverCandidate(url) {
  if (!url || url.includes("images.weserv.nl")) return url;
  const yt = await verifyYoutubeThumb(url);
  if (yt !== url) return yt;
  try {
    const res = await fetch(url, { method: "HEAD", headers: { ...BROWSER_HEADERS, Referer: "https://vexgamenews.com.br/" }, signal: AbortSignal.timeout(5000) });
    if (res.status === 404 || res.status === 410) return null;
    const ct = res.headers.get("content-type") || "";
    if (res.ok && ct && !ct.startsWith("image/")) return null;
    return url;
  } catch { return url; }
}
async function pickCoverCandidate(candidates, link) {
  for (const raw of candidates || []) {
    const n = normalizeImageUrl(raw, link);
    if (!n) continue;
    const v = await verifyCoverCandidate(n);
    if (v) return v;
  }
  return null;
}

// Categorias do site (12/12/2026, pedido do Wagner): Games / Filmes /
// Séries / Animes / Livros + formatos (Ofertas/Trailers/Lançamentos/Reviews).
// Antes quase tudo caía em "Notícias" (177/200). Regras em PT-BR usando
// título, resumo e a seção do link (Critical Hits entrega a editoria na
// URL: /anime/, /cinema-e-tv/, /games/). Fora da editoria de tela, filme/
// série só entra com sinal no TÍTULO — matéria de jogo que cita filme ou
// série de passagem fica em Games; adaptação anunciada no título é sobre
// o filme/série, então entra na categoria certa. Temporada/episódio de
// jogo (passe de temporada, bastidores) não vira Séries.
function categorize(title, excerpt = "", source = "", link = "") {
  const t = (title || "").toLowerCase();
  const x = (excerpt || "").toLowerCase();
  const l = (link || "").toLowerCase();
  const all = t + " " + x;
  const secAnime = /\/(animes?|quadrinhos|manga)\//.test(l);
  const secTela = /\/(cinema-e-tv|filmes?|series?|tv|cinema)\//.test(l);
  const secGames = /\/(games?|dicas|card-games)\//.test(l);
  const secLivros = /\/(livros?|literatura)\//.test(l);
  const livroTitle = /^\d*\s*livros?\b|\blivro (de|do|da|dos|das|novo|ganha|entra|chega)\b|\blivros (de|para|que|mais)\b/.test(t);
  const animeTitle = /\banimes?\b|mangá|\bmanga\b|crunchyroll|one piece|naruto|dragon ball|demon slayer|jujutsu|attack on titan|shingeki|my hero academia|boku no hero|chainsaw man|spy x family|frieren|solo leveling|black clover/.test(t);
  const filmeTxt = /\bfilmes?\b|bilheterias?|bilheteiras?|estreia nos cinemas|nos cinemas|longa-metragem|live-action|live action/.test(all);
  const serieTxt = /\bséries?\b|showrunner|\bpiloto\b|renovação|renovada/.test(all);
  const temporadaTxt = /\btemporada\b|\bepisódios?\b/.test(all);
  const gameSeason = secGames || /\b(jogo|gameplay|atualização|patch|dlc|passe de batalha|bastidores)\b/.test(t);
if ((animeTitle || secAnime) && /\b(jogo|jogos|gameplay|dlc|skins?|mod|ps5|ps4|xbox|nintendo|switch|steam|ios|android)\b|\bcódigos\b|personagens jogáveis/.test(t) && !filmeTxt) return "Games";
  if (/\bmodder\b/.test(t)) return "Games";
  if (/\b\S+ games\b/.test(t) && /desenvolvedora|estúdio|studio|da série/.test(all) && !filmeTxt) return "Games"; // estudio de jogo (ex.: 4A Games, da serie Metro) nao e serie de TV (02/01/2027)
// Serie live-action adaptada de anime/manga/manhwa e Serie, nao Anime,
// mesmo quando a fonte arquiva em /anime/ (Killer Peter 11874, decisao
// do Wagner em 02/01/2027). Exige os dois sinais no titulo/resumo.
  if (/\bséries?\b/.test(all) && /live-action|live action/.test(all) && !/\b(jogo|jogos|gameplay|dlc|skins?|mod|ps5|ps4|xbox|nintendo|switch|steam)\b/.test(t)) return "Séries";
if (secAnime || animeTitle || /crunchyroll/.test(all)) return "Animes";
  // Livros (31/12/2026, aprovado pelo Wagner): seção /livros/ ou título
  // de livro, com trava de jogo: jogo baseado em livro continua Games e
  // mangá segue Animes (regra acima). "Livro de regras" de RPG de mesa
  // sem plataforma também cai aqui, é livro mesmo.
  if ((secLivros || livroTitle) && !/\b(jogo|jogos|gameplay|dlc|skins?|mod|ps5|ps4|xbox|nintendo|switch|steam|ios|android|console)\b/.test(t)) return "Livros";
  const guardTela = /\b(jogo|jogos|gameplay|dlc|patch|atualização|atualizações|impressões|steam|ps5|ps4|xbox|nintendo|switch|console|skins?|mod|fortnite|roblox)\b/.test(t);
  if (!guardTela && /demolidor: renascido|\bahsoka\b|o mandaloriano|the mandalorian|harry potter.*(season|temporada|série)|wandavision|loki.*(temporada|série)|the last of us.*(hbo|série|temporada)|fallout.*(prime video|série|temporada)|stranger things|ficheiros secretos|arquivo x|the x-files|the boys|house of the dragon|a casa do dragão|game of thrones.*(hbo|série|temporada|spin-off)|the witcher.*(netflix|série|temporada)/.test(t)) return "Séries";
  if (!guardTela && /homem-aranha: um novo dia|godzilla|king kong|monsterverse/.test(t)) return "Filmes";
  if (secTela) {
    if (serieTxt || (temporadaTxt && !filmeTxt)) return "Séries";
    return "Filmes";
  }
  const filmeTitle = /\bfilmes?\b|bilheterias?|bilheteiras?|estreia nos cinemas|nos cinemas|longa-metragem|live-action|live action/.test(t);
  const tSerie = t.replace(/xbox séries|séries x\|s/g, "");
  let serieTitle = /\bséries?\b|showrunner/.test(tSerie) ||
    (/\btemporada\b|\bepisódios?\b/.test(t) && !gameSeason &&
     /\b(netflix|hbo|disney|prime video|streaming|filmagens|elenco|ator|atriz)\b/.test(all));
  if (serieTitle && /lançamento|diretor de|volumes da série|fim da série|série sonic|série de tv|personagens da série|produtor de .* quer contar/.test(t) &&
      !/netflix|hbo|streaming/.test(all)) serieTitle = false;
  if (filmeTitle && !serieTitle) {
    if (/sequência|novo jogo|gameplay/.test(all) && /não terá ligação com o filme|fala do filme/.test(t)) return "Games";
    if (/\bpragmata\b/.test(t)) return "Games"; // PRAGMATA é jogo; filmes citados são só inspiração (02/01/2027)
    if (/filme de abertura|opening movie|filme de introdução/.test(all) && /\b(ps5|ps4|xbox|nintendo|switch|steam|pc|jogo|gameplay|demo|demonstração)\b/.test(all)) return "Games";
    return "Filmes";
  }
  if (serieTitle && !filmeTitle) return "Séries";
  if (filmeTitle && serieTitle)
    return t.search(/\bfilmes?\b|bilheteria/) < t.search(/\bséries?\b|\btemporada\b/) ? "Filmes" : "Séries";
  const gameGuard = /\b(jogo|jogos|gameplay|dlc|patch|atualização|atualizações|impressões|pós-lançamento|prévia|beta|demo|acesso antecipado|steam|ps5|ps4|xbox|nintendo|switch|console|game pass|ps plus|skins?|mod|modder|injustice|arkham|marvel rivals|midnight suns|fortnite|roblox)\b/.test(t) ||
    (/\b(jogo|gameplay)\b/.test(x) && !filmeTxt);
    if (/cole young/.test(all) && !gameGuard) return "Filmes";
  if (/duna: parte|\bduna 3\b|dune: part/.test(all) && !/jogo|gameplay|dlc|skin|mod|fortnite|roblox|ps5|ps4|xbox|nintendo|switch|steam|pc/.test(all)) return "Filmes";
  const telaFranquia = /capitão américa|mjolnir|vingadores|avengers|doutor destino|doomsday|x-men|stan lee|homem-aranha|jean grey|lobis-homem|star wars|\bmarvel\b|\bdc\b|\bdcu\b|batman|superman|\bthor\b|oscorp|alan ritchson|joe russo|irmãos russo|\brussos\b|godzilla|mechagodzilla|king kong|monsterverse|spacegodzilla|galactus|guerras secretas|\bmcu\b|quarteto fantástico|pantera negra|homem de ferro|capitão marvel|doutor estranho|guardiões da galáxia|deadpool|senhor dos anéis|o hobbit|jurassic world|transformers|tartarugas ninja|power rangers|mortal kombat.*filme|street fighter.*filme|kevin feige|james gunn|piratas das caraíbas|piratas do caribe|pirates of the caribbean|jack sparrow/.test(t);
  if (telaFranquia && !gameGuard) return "Filmes";
  if (/harry potter|snape|hogwarts/.test(t) && /série|hbo/.test(all) && !gameGuard) return "Séries";
  if (/\/reviews?\//.test(l) || /\breview\b|\banálise\b|reviewed/.test(t)) return "Reviews";
  if (/\/ofertas?\/|\/descontos?\//.test(l) || /\bdeal\b|\bdiscount\b|\bsale\b|\bofertas?\b|\bdescontos?\b|\bpromoç(?:ão|ões)\b|free\b.*\bgame\b|\bgrátis\b|\bgratuito\b|jogos gratuitos/.test(t)) {
    if (/\bgratuito\b/.test(t) && /estreia|lançamento/.test(t) && !/está grátis|grátis na|grátis até/.test(t)) return "Lançamentos";
    if (/recebe .*gratuito|atualização gratuita/.test(all)) return "Games";
    return "Ofertas";
  }
  if (/impressões|pós-lançamento/.test(t)) return "Games";
  if (/\btrailer\b/.test(t)) return "Trailers";
  if (/\blaunch\b|launches\b|released\b|release date\b|coming out|lançamento/.test(t)) return "Lançamentos";
  return "Games";
}

function parseFeed(xml, source, opts = {}) {
  // Os feeds usam <![CDATA[...]]> em título/descrição. Sem remover os
  // marcadores, o stripHtml comeria o texto inteiro como se fosse tag.
  xml = xml.replace(/<!\[CDATA\[/g, "").replace(/\]\]>/g, "");
  const items = [];
  const blocks = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
  for (const b of blocks) {
    const title = stripHtml(tag(b, "title"));
    const link = tag(b, "link") || attr(b, "link", "href");
    if (!title || !link) continue;
    // Filtros dos feeds gerais: Adrenaline só entra com categoria Games;
    // Canaltech só entra com link /games/. Sem isso, o site encheria de
    // notícia de tecnologia que não é de games.
    if (opts.filter === "games-category") {
      const cats = [...b.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/gi)].map((m) => m[1].trim().toLowerCase());
      if (!cats.some((c) => c.includes("game"))) continue;
    }
    if (opts.filter === "games-link" && !/\/games\//i.test(link)) continue;
    const rawDesc = tag(b, "description") || tag(b, "content:encoded") || "";
    // Para o corpo: content:encoded (quando existe) traz o texto completo
    // — o description do Adrenaline, por exemplo, é só um teaser de 119
    // caracteres, enquanto o content:encoded tem 17 parágrafos.
    const rawBodyHtml = tag(b, "content:encoded") || rawDesc;
    const excerpt = trimToSentence(stripHtml(rawDesc), 220);
    if (isGamblingSpam({ title, excerpt, link, source })) { spamDropped++; continue; }
    const pubRaw = tag(b, "pubDate") || tag(b, "updated") || tag(b, "dc:date") || "";
    const parsed = pubRaw ? new Date(pubRaw) : new Date();
    if (Number.isNaN(parsed.getTime())) continue;
    const published_at = parsed.toISOString();
    // Imagem do RSS: media:content costuma ser a capa em tamanho real.
    // Exceção GameSpot: o media:content é só uma miniatura (w=300); a
    // imagem da descrição (w=636) é maior e é a mesma usada no snapshot
    // com capas. Por isso, no GameSpot a descrição ganha.
    const mediaImg =
      attr(b, "media:content", "url") ||
      attr(b, "media:thumbnail", "url") ||
      attr(b, "enclosure", "url") ||
      (b.match(/<(?:media:content|media:thumbnail|enclosure)[^>]*url=['"]([^'"]+)['"]/i) || [])[1] ||
      null;
    // Capa na descrição OU no corpo do feed (content:encoded): o MeuPS,
    // por exemplo, não traz media:content nem imagem na descrição — a
    // capa é a primeira imagem do corpo. Sem isso ele entrava sem capa
    // e a página original bloqueia robô (403), então nunca recuperava.
    const bodyImgs = imgCandidatesFromHtml(rawBodyHtml);
    const descImgs = imgCandidatesFromHtml(rawDesc);
    // Embed/link do YouTube no corpo vira miniatura (trailer da matéria):
    // MeuPS/PSX/GameVicio sem imagem no feed costumam ter o trailer.
    const ytId = youtubeVideoId(rawBodyHtml) || youtubeVideoId(rawDesc);
    const descImg = descImgs[0] || bodyImgs[0] || (ytId ? youtubeThumbUrl(ytId) : null);
    const image = source === "GameSpot" ? descImg || mediaImg : mediaImg || descImg;
    items.push({
      title,
      excerpt,
      source,
      source_br: Boolean(opts.br), // matéria brasileira: já em PT-BR, sem tradução
      link: normalizeLink(link),
      published_at: new Date(published_at).toISOString(),
      image: image ? decodeEntities(image) : null,
      // HTML cru do RSS (content:encoded quando existe, senão o
      // description). Nas fontes BR ele já traz o corpo da matéria em
      // português — o texto completo pode vir daqui sem nem abrir a
      // página original.
      video_id: ytId || extractVideoId(rawBodyHtml || "") || undefined, rawHtml: rawBodyHtml || null,
    });
  }
  return items;
}


// ------------------------------------------------- caça: Google Notícias
// O Google anexa " - NomeDaFonte" ao título. O nome real da fonte vem da
// tag <source>; sem ela, usa o sufixo.
function stripGoogleNewsSourceSuffix(title) {
  return title.replace(/\s+-\s+[^-]{2,60}$/, "").trim() || title;
}

// Guarda anti-inglês (regra permanente: nada em inglês). Permissiva de
// propósito: título PT-BR com "The Game Awards" ou "trailer" NÃO pode ser
// descartado — só barra quando há stopwords EN e nenhum marcador PT.
// Teste em 09/12: 0 títulos realmente em inglês nos 6 feeds.
// Anti-spam cassino/apostas (Wagner, 14/12/2026): feed comprometido injetou propaganda em inglês; o site não quer nenhuma. Termo forte de cassino/aposta/bônus (PT e EN) no título ou no link bloqueia; no excerpt exige 2 termos distintos, para não derrubar notícia legítima que só mencione o tema de passagem. Matéria própria (VEXGAME NEWS) nunca é bloqueada.
const GAMBLING_SPAM_RE = /(^|[^a-zà-ÿ0-9])(casino|casinos|cassino|cassinos|aposta|apostas|apostar|betting|bookmaker|bookmakers|slots|slot games|slot machine|slot machines|jackpot|roulette|roleta online|poker online|blackjack|baccarat|free spins|welcome bonus|bonus code|promo code|sign[- ]?up bonus|no deposit|wagering|odds boost|bet365|1xbet|betano|betfair|pixbet|sportingbet|bwin|unibet|pinnacle|tigrinho|fortune tiger|jogo do bicho|caça[- ]?níquel|caca[- ]?niquel|slot online|online slot|sic bo|tembak ikan|real money|house edge|rtp|gambling|gamble)([^a-zà-ÿ0-9]|$)/i;
let spamDropped = 0;
function isGamblingSpam(a) {
  if (!a || a.source === "VEXGAME NEWS") return false;
  if (GAMBLING_SPAM_RE.test(String(a.title || "")) || GAMBLING_SPAM_RE.test(String(a.link || a.url || ""))) return true;
  const hits = new Set((String(a.excerpt || "").match(new RegExp(GAMBLING_SPAM_RE.source, "gi")) || []).map((s) => s.toLowerCase()));
  return hits.size >= 2;
}
function looksEnglishTitle(title) {
  const t = ` ${title.toLowerCase()} `;
  const hasPt = /[àáâãéêíóôõúç]| de | que | os | as | para | com | não | uma? | dos | das | no | na | por | jogo/i.test(t);
  if (hasPt) return false;
  const enHits = (t.match(/ (the|and|with|from|review|trailer|gameplay|update|launch|announced|reveals|shows|free|new|best|top) /g) || []).length;
  return enHits >= 2;
}

function parseGoogleNewsFeed(xml, source) {
  // Mesmo esqueleto de parseFeed, mas com as particularidades do Google:
  // description é só link (sem resumo), não há imagem, guid é o token CBM.
  xml = xml.replace(/<!\[CDATA\[/g, "").replace(/\]\]>/g, "");
  const items = [];
  const blocks = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
  for (const b of blocks) {
    const rawTitle = stripHtml(tag(b, "title"));
    const googleLink = tag(b, "link");
    const guid = tag(b, "guid");
    if (!rawTitle || !googleLink || !guid) continue;
    const sourceName =
      (b.match(/<source[^>]*>([\s\S]*?)<\/source>/i) || [])[1]?.trim() || source;
    const title = stripGoogleNewsSourceSuffix(rawTitle);
    if (looksEnglishTitle(title)) continue; // nunca publica inglês
    const pubRaw = tag(b, "pubDate") || "";
    const parsed = pubRaw ? new Date(pubRaw) : new Date();
    if (Number.isNaN(parsed.getTime())) continue;
    items.push({
      title,
      excerpt: "", // sem resumo no RSS do Google; o corpo vem da página (fetchBrBody) ou fica GENERIC_SUMMARY
      source: sourceName,
      source_br: true, // PT-BR: sem tradução, igual aos BR_FEEDS
      google_news: true,
      google_guid: guid,
      google_link: googleLink,
      link: null, // preenchido por resolveGoogleNewsLink; null = descartar
      published_at: parsed.toISOString(),
      image: null, // sem <media:content> no RSS do Google; a capa vem da og:image (resolveImage)
      rawHtml: null,
    });
  }
  return items;
}

// ------------------------------------------------- resolver o redirect (best-effort)
// Tenta 1: o próprio link do RSS, seguindo redirects com fetch (o fetch do
// Node segue redirect por padrão; res.url é a URL final).
// Tenta 2: a variante /articles/ (sem /rss) — em navegador ela redireciona
// para a fonte, mas em IP de datacenter costuma cair em google.com/sorry +
// 429; mantida só como segunda chance, com a mesma validação.
// Validação (qualquer falha = null = item descartado, nunca link do Google):
//   - HTTP 2xx; host final NÃO pode ser news.google.com nem google.com
//     (visualizador / sorry); tem que ser http(s).
//   - 429/503/timeout contam como falha silenciosa (log + próxima rodada).
// Em 09/12/2026, a partir desta VM, as duas tentativas falharam em 5/5
// itens reais — o código está pronto para o dia em que o Google voltar a
// redirecionar, mas hoje o esperado é que quase tudo seja descartado.
async function resolveGoogleNewsLink(googleLink) {
  const candidates = [googleLink];
  const m = googleLink.match(/\/rss\/articles\/([A-Za-z0-9_-]+)/);
  if (m) candidates.push(`https://news.google.com/articles/${m[1]}?${GN_LOCALE}`);
  for (const url of candidates) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "pt-BR,pt;q=0.9",
        },
        redirect: "follow",
        signal: AbortSignal.timeout(GN_RESOLVE_TIMEOUT_MS),
      });
      if (!res.ok) continue; // 429/503/etc: sem link real, sem item
      let finalUrl;
      try { finalUrl = new URL(res.url); } catch { continue; }
      if (!/^https?:$/.test(finalUrl.protocol)) continue;
      const host = finalUrl.hostname.toLowerCase();
      if (host === "news.google.com" || host.endsWith(".google.com")) continue; // visualizador ou sorry
      return normalizeLink(finalUrl.toString()); // link real da matéria
    } catch {
      continue;
    }
  }
  return null;
}

// ------------------------------------------- dedup por título parecido
// Mesma história em outra fonte com URL diferente: a dedup por link não
// casa. Jaccard sobre palavras normalizadas (sem acento/pontuação, sem o
// sufixo " - Fonte"). Pega quase-duplicatas; NÃO pega paráfrases
// (ex.: Estadão x Tecnoblog sobre GTA 6 na TV Samsung, Jaccard ~0,4).
// Aplicada só aos itens do Google, para não mudar os feeds diretos.
function normalizeTitleKey(title) {
  return title
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .sort()
    .join(" ");
}

function titleSimilarity(a, b) {
  const A = new Set(normalizeTitleKey(a).split(" ").filter(Boolean));
  const B = new Set(normalizeTitleKey(b).split(" ").filter(Boolean));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}

function isNearDuplicateTitle(title, titles) {
  for (const t of titles) {
    if (titleSimilarity(title, t) >= GN_TITLE_SIMILARITY) return true;
  }
  return false;
}

// Busca as 6 pesquisas do Google Notícias PT-BR. Devolve os itens já com
// link real resolvido, prontos para o fresh.push(...). Itens sem link
// resolvido são descartados aqui — nunca chegam ao site.
async function fetchGoogleNewsSearches(existing, fresh, stats) {
  const out = [];
  const seenGuids = new Set(); // mesmo link CBM em 2+ buscas (41 em 552 no teste)
  const knownTitles = [
    ...existing.map((a) => a.title || ""),
    ...fresh.map((i) => i.title || ""),
  ];
  let resolved = 0;
  for (const search of GOOGLE_NEWS_SEARCHES) {
    const url = `${GN_BASE}?q=${encodeURIComponent(search.query)}&${GN_LOCALE}`;
    let items = [];
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; VEXGAME-NEWS/1.0; +https://fluxosonorooficial.github.io/VEXE-NEWS/)",
        },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const xml = await res.text();
      if (!/<item>/i.test(xml)) throw new Error("resposta não é RSS (possível bloqueio anti-robô)");
      items = parseGoogleNewsFeed(xml, search.source);
      stats[search.source] = { ok: true, items: items.length, br: true, google: true };
      console.log(`  ${search.source} (Google Notícias, BR): ${items.length} itens`);
    } catch (e) {
      stats[search.source] = { ok: false, error: String(e.message || e), br: true, google: true };
      console.log(`  ${search.source} (Google Notícias, BR): FALHOU — ${e.message}`);
      continue;
    }
    for (const item of items) {
      if (seenGuids.has(item.google_guid)) continue;
      seenGuids.add(item.google_guid);
      if (isNearDuplicateTitle(item.title, knownTitles)) continue;
      if (resolved >= GN_MAX_RESOLVE_PER_RUN) break;
      const realLink = await resolveGoogleNewsLink(item.google_link);
      resolved++;
      if (!realLink) {
        console.log(`    [google] sem link real, descartado: "${item.title.slice(0, 60)}..." (${item.source})`);
        continue;
      }
      item.link = realLink;
      delete item.google_link;
      out.push(item);
      knownTitles.push(item.title);
      console.log(`    [google] OK: "${item.title.slice(0, 60)}..." (${item.source}) -> ${realLink.slice(0, 80)}`);
    }
  }
  return out;
}

// ------------------------------------------------- caça: Reddit BR
function redditHost(url) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

function redditIsTrustedLink(url) {
  const host = redditHost(url);
  if (!host || !/^https?:\/\//i.test(url)) return false;
  if (REDDIT_BLOCKED_HOSTS.some((b) => host === b || host.endsWith(`.${b}`))) return false;
  return REDDIT_BR_TRUSTED_HOSTS.some((t) => host === t || host.endsWith(`.${t}`));
}

// Normaliza o link externo para guardar: o normalizeLink() do robô tira
// a query string — certo para matéria, mas DESTRÓI link de YouTube
// (?v=<id> é o vídeo). Por isso o link do YouTube vira youtu.be/<id>
// (sem query) ANTES de normalizar. Sem isso, todos os vídeos virariam
// "https://www.youtube.com/watch" e deduplicariam entre si.
function normalizeRedditLink(url) {
  const ytId = youtubeVideoId(url);
  if (ytId) return `https://youtu.be/${ytId}`;
  return normalizeLink(url);
}

function cleanRedditTitle(title) {
  // Tira tags no começo ("[Rumor] GTA 6..." / "[Vazamento] ..." -> "GTA 6...";
  // o fato de ser rumor fica no campo rumor, não no título cru).
  return title.replace(/^(\[[^\]]+\]\s*)+/, "").trim();
}

// Lê o Atom do Reddit e devolve itens NO MESMO FORMATO do parseFeed()
// (title, excerpt, source, source_br, link, published_at, image, rawHtml),
// já filtrados. Devolve [] quando o feed falha ou nada passa no filtro.
// O `link` é o link EXTERNO da matéria — é ele que entra no dedup por
// normalizeLink(), no corpo e na capa. O link do post no Reddit fica em
// reddit_link, só para referência no log.
// source_br: true — o item entra no fluxo 4a (BR, sem tradução). O título
// já está em PT-BR e fica como postado.
function parseRedditFeed(xml, feed) {
  xml = xml.replace(/<!\[CDATA\[/g, "").replace(/\]\]>/g, "");
  const items = [];
  const blocks = xml.match(/<entry>[\s\S]*?<\/entry>/gi) || [];
  for (const b of blocks) {
    const titleRaw = stripHtml(tag(b, "title"));
    if (!titleRaw) continue;
    const linkM = b.match(/<link[^>]+href="([^"]+)"/i);
    const redditLink = linkM ? decodeEntities(linkM[1]) : "";
    const contentRaw = tag(b, "content") || "";
    // O link externo é a âncora "[link]" dentro do <content>. Self-post,
    // imagem, vídeo e enquete não têm essa âncora -> descartados aqui.
    const linkAnchor = [...contentRaw.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)]
      .map((m) => ({ href: decodeEntities(m[1]), text: stripHtml(m[2]).trim() }))
      .find((a) => a.text === "[link]");
    const external = linkAnchor ? linkAnchor.href : null;
    if (!external) continue; // sem link externo: self-post, meme, imagem, pergunta
    if (!redditIsTrustedLink(external)) continue; // fora da allowlist BR ou host bloqueado
    const title = cleanRedditTitle(titleRaw);
    if (!title || title.length < 15) continue;
    if (REDDIT_FORUM_TITLE_RE.test(title)) continue; // pergunta/discussão de fórum em PT-BR
    if (title.endsWith("?")) continue; // título-pergunta que sobrou do filtro acima
    const pubRaw = tag(b, "updated") || tag(b, "published") || "";
    const parsed = pubRaw ? new Date(pubRaw) : new Date();
    if (Number.isNaN(parsed.getTime())) continue;
    const published_at = parsed.toISOString();
    items.push({
      title,
      excerpt: "", // o RSS do Reddit não traz resumo útil; o corpo vem da matéria
      source: feed.source,
      source_br: true, // BR: título já em PT-BR, entra no fluxo 4a sem tradução
      link: normalizeRedditLink(external),
      reddit_link: redditLink,
      rumor: REDDIT_RUMOR_RE.test(titleRaw),
      published_at,
      image: null, // RSS do Reddit não traz capa; resolveImage() busca a og:image
      rawHtml: null,
    });
  }
  // Mais novos primeiro (o fluxo principal já ordena, mas o teto por
  // rodada precisa cortar os mais velhos).
  items.sort((a, b) => new Date(b.published_at) - new Date(a.published_at));
  return items;
}

// ------------------------------------------------- caça: YouTube BR (Opção A)
// O feed do YouTube é ATOM (<entry>), não RSS 2.0 (<item>).
// O primeiro <published> do XML é o do CANAL: só lemos o <published>
// dentro de cada <entry>, então ele é ignorado sozinho. A descrição vem
// em <media:description> (texto corrido, em PT-BR nos canais BR); a
// miniatura do feed é só hqdefault — a capa usada é a maxresdefault
// (youtubeThumbUrl), verificada depois.
function parseYoutubeFeed(xml, source, opts = {}) {
  xml = xml.replace(/<!\[CDATA\[/g, "").replace(/\]\]>/g, "");
  const items = [];
  const blocks = xml.match(/<entry>[\s\S]*?<\/entry>/gi) || [];
  for (const b of blocks) {
    const videoId = tag(b, "yt:videoId");
    if (!videoId || !/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) continue;
    const title = stripHtml(tag(b, "title"));
    if (!title) continue;
    if (YT_SKIP_TITLE_RE.test(title)) continue; // live / podcast / AMA / corte / #shorts
    const pubRaw = tag(b, "published") || tag(b, "updated") || "";
    const parsed = pubRaw ? new Date(pubRaw) : new Date();
    if (Number.isNaN(parsed.getTime())) continue;
    // Resumo: primeiro parágrafo da descrição, sem hashtags e sem links.
    const rawDesc = stripHtml(tag(b, "media:description") || "");
    const firstPara = rawDesc.split(/\n\s*\n/)[0] || rawDesc;
    const clean = firstPara
      .split("\n")
      .filter((l) => !/^\s*#/.test(l) && !/^\s*https?:\/\//.test(l))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    items.push({
      video_id: videoId,
      title,
      excerpt: trimToSentence(clean, 220),
      source,
      source_br: Boolean(opts.br),
      // Link curto: o id vai no CAMINHO e sobrevive ao normalizeLink()
      // (watch?v=… seria apagado e todos os vídeos virariam 1 link só).
      link: `https://youtu.be/${videoId}`,
      published_at: parsed.toISOString(),
    });
  }
  return items;
}

// Título -> nome do jogo (para o campo `game` do videos.js): tira os
// sufixos mais comuns de trailer. Se não sobrar nada útil, usa o título
// inteiro — nunca inventa nome de jogo.
function ytGameFromTitle(title) {
  let g = String(title || "")
    .replace(/\s*[|–—-]\s*(official\s+)?(reveal|launch|announcement|gameplay|story|teaser|accolades|overview)\s+trailer.*$/i, "")
    .replace(/\s*[|–—-]\s*(PS5|PS4|PS VR2|Xbox Series X\|S|Nintendo Switch 2?|PC|Steam).*/i, "")
    .replace(/\s*[|–—-]\s*Official\s+Trailer.*$/i, "")
    // PT-BR: "Pokémon Legends: Z-A - Trailer de Gameplay | Legendado PT BR"
    // e "Guns of Eschaton (PS5) - Gameplay - Primeiros 17 Minutos - Legendado PT-BR"
    .replace(/\s*[|–—-]\s*(trailer|legendado|oficial).*/i, "")
    .replace(/\s*\(\s*(PS5|PS4|PS VR2|Xbox|Nintendo Switch 2?|PC)\s*\)\s*[-–—]\s*Gameplay.*$/i, "")
    .trim();
  return g || title;
}

function ytKindFromTitle(title) {
  const t = title.toLowerCase();
  if (t.includes("trailer")) return "Trailer";
  if (t.includes("gameplay")) return "Gameplay";
  return "Vídeo";
}

// Coleta os vídeos novos dos 9 canais BR. BR: título e resumo já em
// PT-BR — entram como estão, sem passar por translatePt() e sem gastar
// a cota gratuita. Devolve { built, ytStats }.
// IMPORTANTE — o que NÃO fazer com vídeos:
//   - NÃO colocar itens de vídeo na fila de texto completo (newBodyQueue):
//     não há corpo para buscar; o tryFullBody tentaria extrair "texto"
//     da página do YouTube e traria lixo. Vídeo = resumo + link.
//   - NÃO contar vídeos no MAX_NEW_PER_RUN de tradução das matérias:
//     eles têm teto próprio (MAX_YT_NEW_PER_RUN) — e, sendo todos BR,
//     nem gastam tradução.
//   - NÃO usar o link watch?v=… como `link`: sempre https://youtu.be/<id>.
async function collectYoutubeVideos(existingVideos) {
  const seenVideoIds = new Set((existingVideos || []).map((v) => v.video_id));
  let maxVideoId = (existingVideos || []).reduce((m, v) => Math.max(m, v.id || 0), 0);
  const fresh = [];
  const ytStats = {};
  for (const feed of YT_BR_FEEDS) {
    try {
      const res = await fetch(
        `https://www.youtube.com/feeds/videos.xml?channel_id=${feed.channelId}`,
        {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
          },
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const xml = await res.text();
      if (!/<entry>/i.test(xml)) throw new Error("resposta não é Atom (possível bloqueio anti-robô)");
      const items = parseYoutubeFeed(xml, feed.source, { br: feed.br });
      ytStats[`YouTube: ${feed.source}`] = { ok: true, items: items.length, br: true, youtube: true };
      // Só os novos (ainda não no videos.js), mais recentes primeiro,
      // no máximo MAX_YT_PER_CHANNEL por canal nesta rodada.
      const news = items
        .filter((i) => !seenVideoIds.has(i.video_id))
        .sort((a, b) => new Date(b.published_at) - new Date(a.published_at))
        .slice(0, MAX_YT_PER_CHANNEL);
      // BR: título e resumo já em PT-BR — entram como estão.
      for (const item of news) {
        fresh.push({ ...item, title_pt: item.title, excerpt_pt: item.excerpt || YT_GENERIC_SUMMARY });
      }
      console.log(`  YouTube ${feed.source}: ${items.length} itens no feed, ${news.length} novos`);
    } catch (e) {
      ytStats[`YouTube: ${feed.source}`] = { ok: false, error: String(e.message || e), br: true, youtube: true };
      console.log(`  YouTube ${feed.source}: FALHOU — ${e.message}`);
    }
  }
  // Teto global por rodada + mais recentes primeiro.
  const picked = fresh
    .sort((a, b) => new Date(b.published_at) - new Date(a.published_at))
    .slice(0, MAX_YT_NEW_PER_RUN);
  const built = [];
  for (const item of picked) {
    // Capa maxresdefault (com fallback para hqdefault quando 404) —
    // os mesmos helpers já usados para capas de matéria com embed.
    const image = await verifyYoutubeThumb(youtubeThumbUrl(item.video_id));
    built.push({
      id: ++maxVideoId,
      video_id: item.video_id,
      title: item.title_pt,
      game: ytGameFromTitle(item.title_pt),
      channel: item.source,
      kind: ytKindFromTitle(item.title_pt),
      link: item.link, // https://youtu.be/<id>
      published_at: item.published_at,
      summary: item.excerpt_pt,
      duration_seconds: null, // o RSS do YouTube não informa duração
      platforms: null, // idem: não dá para extrair do RSS sem inventar
      release_info: null,
      genre: null,
      week_launch: false,
      // Campo interno, só para o log (não vai para o videos.js):
      _image: image,
    });
    console.log(`  YouTube novo: "${item.title_pt.slice(0, 60)}..." (${item.source})`);
  }
  return { built, ytStats };
}

// ------------------------------------------------------- tradução gratuita
async function googleTranslate(text) {
  const url =
    "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=pt&dt=t&q=" +
    encodeURIComponent(text);
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 VEXGAME-NEWS/1.0" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Google gtx HTTP ${res.status}`);
  const data = await res.json();
  const out = (data?.[0] || []).map((x) => x?.[0] || "").join("");
  if (!out) throw new Error("Google gtx: resposta vazia");
  return out;
}

async function myMemoryTranslate(text) {
  const email = process.env.MYMEMORY_EMAIL || "";
  const url =
    "https://api.mymemory.translated.net/get?q=" +
    encodeURIComponent(text) +
    "&langpair=en|pt-BR" +
    (email ? `&de=${encodeURIComponent(email)}` : "");
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 VEXGAME-NEWS/1.0" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);
  const data = await res.json();
  const out = data?.responseData?.translatedText || "";
  if (!out || /MYMEMORY WARNING/i.test(out)) throw new Error("MyMemory: cota esgotada ou sem tradução");
  return out;
}

// Devolve null quando nenhum tradutor gratuito conseguiu — o chamador decide.
async function translatePt(text) {
  const clean = text.trim();
  if (!clean) return null;
  if (/[\u00c0-\u00ff]/.test(clean) && !/[a-z]{4,}/i.test(clean.replace(/[\u00c0-\u00ff]/g, ""))) {
    // texto já parece PT-BR; não traduzir à toa
  }
  for (const fn of [googleTranslate, myMemoryTranslate]) {
    try {
      const out = (await fn(clean)).trim();
      // Guarda: tradução idêntica ao original = tradutor não traduziu.
      if (out && out.toLowerCase() !== clean.toLowerCase()) return out;
    } catch (e) {
      console.log(`    [tradutor] ${e.message}`);
    }
    await sleep(DELAY_MS);
  }
  return null;
}

const GENERIC_SUMMARY =
  "Confira a matéria completa na fonte original — o link está no final desta página.";

// ------------------------------------------------- texto completo (corpo)
// O leitor do site mostra FULL[id].body quando existe; sem ele, mostra só
// o resumo e o aviso "o texto completo ainda não estava no snapshot".
// Por isso o script agora também busca o corpo da matéria original:
//   1. Baixa a página da matéria (1 tentativa curta, 12s).
//   2. Extrai SÓ os parágrafos do texto — tira menu, newsletter, rodapé,
//      links relacionados, anúncios e banners de cookie.
//   3. Traduz o corpo para PT-BR em pedaços, com o mesmo fluxo gratuito
//      (Google, depois MyMemory). Se qualquer pedaço falhar, o corpo
//      inteiro é descartado: nunca sai meio em inglês, nunca inventado.
//   4. Se a fonte bloquear (403, tempo esgotado, página de desafio) ou
//      não houver texto extraível, a matéria fica só com o resumo e é
//      tentada de novo depois (24h para bloqueio, 6h para falha de
//      tradução). Fontes que bloqueiam robôs de forma permanente
//      (Kotaku e GameSpot, testado) não comem as vagas das outras:
//      o adiamento fica guardado em body_retry_after na entrada da
//      matéria em full-articles.js (o leitor ignora esse campo).

/* Qualidade Filmes/Séries/Animes + limpeza de boilerplate (anti-lista-genérica) */
const normText = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Matéria agregada bloqueada manualmente (duplicada de matéria própria):
// nunca volta pelo feed, mesmo depois de sair da lista (quando o link
// dela sai do seenLinks). Bloqueio por id E trecho do link de origem;
// matéria própria/manual nunca é removida por esta lista.
const BLOCKED_AGGREGATED = [{ id: 4979, linkPart: "/diz-o-que-vais-jogar-neste-fim-de-semana-148" }, // 18/12/2026: post genérico de comunidade (Eurogamer PT), não é notícia
  { id: 4547, linkPart: "/grand-theft-auto-vi/158630/" }, // duplicada da própria 4539 (China veta lives de GTA 6), aprov. 17/12/2026
  { id: 6799, linkPart: "/dlc-evangelion-pack-sera-lancado-em-13-de-janeiro-para-sonic-racing-crossworlds", redirectTo: 6808 }, // duplicada da própria 6808 (Sonic Racing Evangelion), Wagner autorizou remover em 22/12/2026
  { id: 8005, linkPart: "/tech/doom-3-roda-a-30-fps-na-impressora-3d-snapmaker-u1", redirectTo: 8031 }, // duplicada da 8007 (DOOM 3 na impressora 3D, GameVicio entrou primeiro), Wagner autorizou remover em 26/12/2026
  { id: 8765, linkPart: "/noticias/cantora-xinga-muito-square-enix", redirectTo: 8711 }, // duplicada da própria 8711 (Doja Cat xinga Square Enix e se desculpa), remover em 27/12/2026
  { id: 7815, linkPart: "/games/hidden-palace-divulga-codigo-fonte-de-sonic-1-e-2-com-conteudo-inedito", redirectTo: 8826 }, // duplicada da propria 8826 (codigo-fonte Sonic 1 e 2, Yuji Naka), remover em 28/12/2026
  { id: 9173, linkPart: "/games/pc-games/jogao-alien-isolation-de-graca-hoje-resgate-agora", redirectTo: 9171 }, // duplicada da própria 9171 (Alien: Isolation grátis na Epic), remover em 28/12/2026
  { id: 10258, linkPart: "/epic-games-store-libera-o-seu-14o-jogo-natal-gratis", redirectTo: 10235 }, // duplicada da própria 10235 (Another Crab's Treasure grátis na Epic), remover em 30/12/2026
  { id: 10259, linkPart: "/games/pc-games/jogo-de-acao-soulslike-de-graca-por-24-horas-resgate-agora", redirectTo: 10235 }, // duplicada da própria 10235 (Another Crab's Treasure grátis na Epic), remover em 30/12/2026
  { id: 10282, linkPart: "/ps-plus-essential-janeiro-de-2027", redirectTo: 10395 }, // duplicada da própria 10395 (PS Plus janeiro 2027), Wagner aprovou remover em 30/12/2026
  { id: 10471, linkPart: "/ai-limit-recebe-dlc-e-atualizacao-em-2027", redirectTo: 10127 }, // duplicada agrupada da 10127 (AI Limit DLC 2027, MeuPS mantida, PSX Brasil em also_in); 10423 saiu no agrupamento e voltou como 10471, remover em 30/12/2026
  { id: 11091, linkPart: "/gta-6-ja-tera-passado-os-65-milhoes-de-copias-vendidas", redirectTo: 11042 }, // duplicada agrupada da 11042 (GTA 6, 65 milhoes; Eurogamer PT ja em also_in), remover em 01/01/2027
  { id: 11097, linkPart: "/dead-island-2-avistado-para-a-nintendo-switch-2", redirectTo: 10912 }, // duplicada agrupada da 10912 (Dead Island 2 Switch 2; Eurogamer PT ja em also_in), remover em 01/01/2027
  { id: 11099, linkPart: "/kingdom-come-deliverance-ii/158920/", redirectTo: 9799 }, // duplicada agrupada da 9799 (diretor de Kingdom Come 2, RPG com IA; IGN Brasil ja em also_in), remover em 01/01/2027
  { id: 11913, linkPart: "/noticias/2027/01/ananta-live-9-janeiro", redirectTo: 11897 }, // duplicada agrupada da 11897 (ANANTA ao vivo 9/jan; GameVicio ja em also_in da 11897 e voltou como 11913), remover em 02/01/2027
];
function isBlockedAggregated(a) {
  const link = String(a?.link || "");
  return BLOCKED_AGGREGATED.some((b) => Number(a?.id) === b.id || (b.linkPart && link.includes(b.linkPart)));
}
function isGenericCommunity(a){if(!a||a.source==='VEXGAME NEWS')return false;const t=normText(a.title);const forte=[/\b(diz|diga|conta|conte|fala|fale)(-nos|-me)?\b[^.!?]{0,50}\bo que (vais|vai|voce vai|tu vais) (jogar|fazer)\b/,/\b(diz-nos|conta-nos|diga nos comentarios|conte nos comentarios|deixe nos comentarios|comente abaixo|responda nos comentarios)\b/,/\b(enquete|votacao)\b[^.!?]{0,60}\b(qual|o que|favorit\w*|melhor jogo)\b/,/\b(conversa|bate-papo) (de|do) fim de semana\b/,/\bpergunta (da semana|aos leitores|a comunidade)\b/];if(forte.some(p=>p.test(t)))return true;const fato=/\b(lanca|lancou|lancamento|anuncia|anunciou|estreia|estreou|chega|chegou|ganha|ganhou|recebe|recebeu|atualizacao|trailer|data|preco|gratis|game pass|ps plus|desconto|promocao|confirma|confirmou|revela|revelou|vazou|adia|adiou|cancela|cancelou|vendas|recorde|patch|dlc|expansao)\b/.test(t);if(fato)return false;const fraco=[/\bo que (vais|vai|voce vai) jogar\b/,/\b(quais|que) jogos (vais|vai|voce vai) jogar\b/,/\bfim de semana\b[^.!?]{0,50}\b(o que|quais jogos|vai jogar|vais jogar|seus planos)\b/,/\bqual (e )?(o |a )?(seu|sua|teu|tua) (jogo|personagem|console|filme|serie|anime) favorit\w*\b/,/\b(vote|vota)\b[^.!?]{0,60}\b(qual|favorit\w*|melhor jogo)\b/,/\bo que (voce )?(achou|acha) (de|do|da|deste|desta)\b[^.!?]{0,60}\?\s*$/, /\bja (jogaste|testaste)\b[^.!?]{0,60}\?\s*$/];return fraco.some(p=>p.test(t));} function isGenericListicle(a) { if(isGenericCommunity(a))return true;
  if (!a || a.source === 'VEXGAME NEWS') return false; // nunca barrar a nossa
  const cat = a.category || (typeof categorize === 'function' ? categorize(a.title, a.excerpt, a.source, a.link) : '');
  if (!['Filmes', 'Séries', 'Animes'].includes(cat)) return false; // games intacto
  const t = normText(a.title);
  if(/^\d+ (animes|filmes|series|personagens)\b[^.]*\bpara assistir\b/.test(t)) return true;
  const legit = /\b(estreia|estreiam|estreou|data de estreia|trailer|anuncia|anunciado|anunciada|anunciou|confirma|confirmado|confirmada|recorde|bilheteria|renovad[ao]|cancelad[ao]|elenco|adaptacao|nova temporada|ganhou|ganham|ganha|chega em|chegam em|lancamento|producao|filmagens|gravacoes|morreu|morte de|homenagem|oscar|emmy|globo de ouro|venceu|premio|atrasad[ao]|adiad[ao]|retorna|volta em|retorno de|sequencia|reboot|remake|spin-off|live-action|segunda temporada|terceira temporada|quarta temporada|quinta temporada|temporada final|episodio final|final da serie|chegou ao|chegou a|estreia em|disponivel em|entra para o catalogo|sai do catalogo|deixa o catalogo)\b/.test(t);
  if (legit) return false;
  const pats = [
    /^(os|as)?\s*\d{1,2}\s+(animes?|filmes?|series?|personagens?|episodios?|magos?|versoes|momentos?|cenas?|viloes|herois|protagonistas?|casais|mortes?|finais|temporadas?)\b/,
    /\b\d{1,2}\s+(animes?|filmes?|series?)\s+(para|pra)\s+(assistir|maratonar|ver)\b/,
    /\benvelheceram (mal|bem)\b/, /\bmerecem nota\b/, /\bnota maxima\b/,
    /\bpersonagens? que (podem|poderiam|conseguem) derrotar\b/,
    /\bexplicad[oa]:?\s+a trajetoria\b/, /\ba trajetoria de\b.*\bexplicad/,
    /\b\d{1,2}\b[^:]{0,60}\bmais (poderos\w+|inteligentes|fortes|rapidos|perigosos|assustadores|engracados|tristes|emocionantes|amados|queridos|populares|famosos|pirateados)\b/,
    /\b(melhores|piores) (animes?|filmes?|series?|episodios?)\b.*\b(de todos os tempos|da historia|do ano|para assistir)\b/,
    /\bvale a pena assistir\b/, /\bordem (correta )?para assistir\b/, /\bpor onde comecar a assistir\b/,
    /\branking\b.*\b(animes?|filmes?|series?|personagens?)\b/,
    /\bepisodios?\b.*\bmelhores que a maioria\b/,
    /^(os|as)\s+\d{1,2}\b.*\b(melhores|piores)\b/,
  ];
  return pats.some((r) => r.test(t));
}
const BOILERPLATE_RES = [
  /MeuPlayStation\s*\|\s*Tudo sobre PS5 e PS4 no Brasil/gi,
  /\b[^|\n]{2,40}\|\s*Tudo sobre[^.\n]{0,80}/gi,
  /O post .{0,160}?apareceu primeiro em [^.\n]+\.?/gi,
  /\bAdicion(?:ar|e)\s+\S+(?:\s+\S+)?\s+no Google(?:\s+Not[ií]cias)?\b/gi,
  /\bSiga(?:-nos| o| a)?\s+[^.!?]{0,40}?\bno Google(?:\s+Not[ií]cias)?\b/gi,
  /\bReceba as melhores ofertas.*?WhatsApp\s*Telegram\b/gi,
  /\bReceba[^.!?]{0,80}?no seu celular\b(?:\s*WhatsApp\s*Telegram)?/gi,
  /\bWhatsApp\s*Telegram\b/gi,
  /\b(?:Leia|Confira|Veja) tamb[eé]m\s*:[^\n]*/gi,
  /\bClique aqui[^.!?\n]*/gi,
  /\b(?:Saiba mais|Continue lendo|Mat[eé]ria relacionada|Publicidade)\s*:?\s*/gi, /\bAn[uú]ncio\s*:\s*/gi, /^\s*An[uú]ncio\s*$/gi,
  /\b(?:Inscreva-se|Assine|Compartilhe)(?:\s+no|\s+o|\s+a)?\s+[^.!?\n]{0,60}/gi,
  /\bEntre para o (?:grupo|canal)[^.!?\n]*/gi,
  /\bParticipe (?:nos coment[aá]rios|do grupo|do canal)[^\n]*/gi,
  /\bem Games, Informática e Tecnologia no seu celular\b/gi,
];
const BOILERPLATE_PARA_RES = [
  /nuuvem|gift\s*cards?/i,
  /^pr[eé]-venda\s*\|/i,
  /participe nos coment[aá]rios/i,
  /^(?:por|fonte|via|com informa[cç][oõ]es de)\s*:[^\n]{0,80}$/i,
  /^(?:leia|confira|veja) tamb[eé]m\b/i,
];
/* TRAVA ORTOGRÁFICA BLOQUEANTE (17/12/2026, Wagner: "temos que tomar muito cuidado"): ortografia, acentuação, concordância, grafia oficial de nomes/franquias e PT-PT→PT-BR são item BLOQUEANTE. Matéria própria: revisor separado + revisão dupla em número forte conferem isto antes de publicar; com erro, não publica. Agregada do robô: esta trava corrige o erro claro antes de entrar (título, resumo e corpo) e texto truncado/quebrado é cortado na última frase completa, nunca publicado quebrado. Sem falso positivo: "sequela" só vira "sequência" fora de contexto médico. */ function fixPtBrOrthography(s){if(!s)return s;let o=String(s);const q=[];o=o.replace(/“[^”]*”|«[^»]*»|"[^"]{2,}"/g,m=>{q.push(m);return '\uE000'+(q.length-1)+'\uE001';});const cap=(m,r)=>/^[A-ZÀ-ÖØ-Þ]/.test(m)?r.charAt(0).toUpperCase()+r.slice(1):r;const rep=(re,r)=>{o=o.replace(re,m=>cap(m,r));};rep(/\bDiz(?:-nos)?\s+o que vais\b/gi,'Conta o que você vai');rep(/\bDiz(?:-nos)?\s+o que queres\b/gi,'Conta o que você quer');rep(/\bconta-nos\b/gi,'conta pra gente');rep(/\bdiz-nos\b/gi,'conta pra gente');rep(/\bdiz-me\b/gi,'me conta');rep(/\bjunta-te\b/gi,'junte-se');rep(/\bprepara-te\b/gi,'prepare-se');rep(/\binscreve-te\b/gi,'inscreva-se');rep(/\bdiverte-te\b/gi,'divirta-se');rep(/\bse calhar\b/gi,'talvez');rep(/\bde momento\b/gi,'no momento');rep(/\bque fixe\b/gi,'que legal');o=o.replace(/(^|[ ])à partir(?![A-Za-zÀ-ÿ])/gi,(m,p)=>p+'a partir');rep(/\bhouveram\b/gi,'houve');o=o.replace(/\bpara mim (fazer|jogar|ver|ter|ser|estar|comprar|baixar|usar|assistir|ganhar)\b/gi,(m,v)=>'para eu '+v);rep(/\bvideo-games\b/gi,'videogames');rep(/\bvideo-game\b/gi,'videogame');rep(/\banti-virus\b/gi,'antivírus');rep(/\bauto-estima\b/gi,'autoestima');rep(/\bsub-estimar\b/gi,'subestimar');rep(/\bco-operar\b/gi,'cooperar');rep(/\bre-editar\b/gi,'reeditar');rep(/\bcontra-indicado\b/gi,'contraindicado');rep(/\ba consola\b/gi,'o console');rep(/\bda consola\b/gi,'do console');rep(/\bna consola\b/gi,'no console');rep(/\buma consola\b/gi,'um console');rep(/\bas consolas\b/gi,'os consoles');rep(/\bdas consolas\b/gi,'dos consoles');rep(/\bnas consolas\b/gi,'nos consoles');rep(/\bo ecrã(?![A-Za-zÀ-ÿ])/gi,'a tela');rep(/\bdo ecrã(?![A-Za-zÀ-ÿ])/gi,'da tela');rep(/\bno ecrã(?![A-Za-zÀ-ÿ])/gi,'na tela');rep(/\bum ecrã(?![A-Za-zÀ-ÿ])/gi,'uma tela');rep(/\bos ecrãs(?![A-Za-zÀ-ÿ])/gi,'as telas');rep(/\bdos ecrãs(?![A-Za-zÀ-ÿ])/gi,'das telas');rep(/\bnos ecrãs(?![A-Za-zÀ-ÿ])/gi,'nas telas');const tu={vais:'vai',queres:'quer',tens:'tem',sabes:'sabe',achas:'acha',jogas:'joga',preferes:'prefere',esperas:'espera',podes:'pode',deves:'deve',consegues:'consegue',precisas:'precisa',gostas:'gosta',conheces:'conhece',vês:'vê',lês:'lê',ouves:'ouve',falas:'fala',pensas:'pensa',lembras:'lembra',imaginas:'imagina',consideras:'considera',planeias:'planeja',estás:'está',és:'é',fazes:'faz',dizes:'diz',vens:'vem',pões:'põe',trazes:'traz',querias:'queria',podias:'podia',devias:'devia',sabias:'sabia',tinhas:'tinha',estavas:'estava',eras:'era',foste:'foi',fizeste:'fez',disseste:'disse',viste:'viu',jogaste:'jogou',compraste:'comprou',ganhaste:'ganhou',perdeste:'perdeu',conseguiste:'conseguiu',jogares:'jogar',quereres:'querer',teres:'ter',saberes:'saber',poderes:'poder'};o=o.replace(new RegExp('(^|[^A-Za-zÀ-ÿ])('+Object.keys(tu).join('|')+')(?![A-Za-zÀ-ÿ])','gi'),(m,p,w)=>p+cap(w,tu[w.toLowerCase()]||w));const mapa={teu:'seu',tua:'sua',teus:'seus',tuas:'suas',consola:'console',consolas:'consoles',ecrã:'tela',ecrãs:'telas',telemóvel:'celular',telemóveis:'celulares',autocarro:'ônibus',autocarros:'ônibus',comboio:'trem',comboios:'trens',video:'vídeo',videos:'vídeos',historia:'história',historias:'histórias',proximo:'próximo',proxima:'próxima',proximos:'próximos',proximas:'próximas',ultimo:'último',ultima:'última',ultimos:'últimos',ultimas:'últimas',capitulo:'capítulo',capitulos:'capítulos',musica:'música',musicas:'músicas',graficos:'gráficos',conteudo:'conteúdo',conteudos:'conteúdos',preco:'preço',precos:'preços',lancamento:'lançamento',lancamentos:'lançamentos',tambem:'também',atraves:'através',apos:'após',tres:'três',mes:'mês',mae:'mãe',irmao:'irmão',irmaos:'irmãos',acao:'ação',acoes:'ações',versao:'versão',versoes:'versões',edicao:'edição',edicoes:'edições',colecao:'coleção',expansao:'expansão',atualizacao:'atualização',informacao:'informação',confirmacao:'confirmação',divulgacao:'divulgação',apresentacao:'apresentação',competicao:'competição',selecao:'seleção',funcao:'função',opcao:'opção',opcoes:'opções',missao:'missão',missoes:'missões',regiao:'região',regioes:'regiões',campeao:'campeão',campeoes:'campeões',vilao:'vilão',viloes:'vilões',heroi:'herói',herois:'heróis',serie:'série',series:'séries',analises:'análises'};o=o.replace(new RegExp('(^|[^A-Za-zÀ-ÿ])('+Object.keys(mapa).join('|')+')(?![A-Za-zÀ-ÿ])(?![ ]+(Game|Games)(?![A-Za-zÀ-ÿ]))','gi'),(m,p,w)=>p+cap(w,mapa[w.toLowerCase()]||w));o=o.replace(/\bnao\b/g,'não').replace(/\bsao\b/g,'são');o=o.replace(/\bja\b(?!\s+Morant\b)/gi,m=>cap(m,'já'));o=o.replace(/[ 	]{2,}/g,' ').replace(/\s+([.,;:!?])/g,(m,p)=>p).replace(/\b(o|a|os|as|de|do|da|em|no|na|que) \1\b/gi,(m,w)=>w);o=o.replace(/\uE000(\d+)\uE001/g,(m,i)=>q[Number(i)]||m);return o;} (function(){const casos=[['Diz o que vais jogar neste fim de semana','Conta o que você vai jogar neste fim de semana'],['O que queres jogar? Tens tempo? Sabes o que achas?','O que quer jogar? Tem tempo? Sabe o que acha?'],['Se jogas e preferes esperar, esperas pouco','Se joga e prefere esperar, espera pouco'],['Ele disse “vais jogar” ontem','Ele disse “vais jogar” ontem'],['O Video Game Awards ja chegou','O Video Game Awards já chegou'],['Ja Morant nao joga','Ja Morant não joga'],['O proximo video da serie nao tem preco','O próximo vídeo da série não tem preço'],['A consola tem um ecrã e o telemóvel tambem','O console tem uma tela e o celular também'],['Conta-nos o teu jogo','Conta pra gente o seu jogo'],['GTA 6 ganha trailer e data de lançamento','GTA 6 ganha trailer e data de lançamento']];for(const [a,b] of casos){const r=fixPtBrOrthography(a);if(r!==b)throw new Error('Trava ortográfica PT-BR falhou: '+a+' -> '+r+' (esperado '+b+')');}const gen=[['Diz o que vais jogar neste fim de semana',true],['Conta o que você vai jogar neste fim de semana',true],['Enquete: qual é o seu jogo favorito?',true],['Elden Ring ganha atualização gratuita neste fim de semana',false],['O que você vai jogar com o novo DLC de Elden Ring, que chega na sexta?',false],['GTA 6: o que se sabe sobre a data de lançamento?',false]];for(const [t,e] of gen){const r=isGenericCommunity({title:t,source:'Eurogamer PT'});if(r!==e)throw new Error('Filtro de comunidade falhou: '+t);}console.log('Trava ortográfica PT-BR e filtro de comunidade: testes OK');})(); function applyTextRules(s){let o=fixPtBrOrthography(applyTextRulesBase(s));const R=[[/\bPragmata\b/g,'PRAGMATA'],[/\bYoutube\b/g,'YouTube'],[/\bYOUTUBE\b/g,'YouTube'],[/\bXBOX\b/g,'Xbox'],[/\bPlaystation\b/g,'PlayStation'],[/\bStranger than Heaven\b/g,'Stranger Than Heaven'],[/\becrãs(?![A-Za-zÀ-ÿ])/g,'Telas'],[/\becrã(?![A-Za-zÀ-ÿ])/g,'Tela'],[/\becrãs(?![A-Za-zÀ-ÿ])/g,'telas'],[/\becrã(?![A-Za-zÀ-ÿ])/g,'tela'],[/\bTelemóveis\b/g,'Celulares'],[/\bTelemóvel\b/g,'Celular'],[/\btelemóveis\b/g,'celulares'],[/\btelemóvel\b/g,'celular'],[/\bconsolas\b/gi,'consoles'],[/\bà consola\b/gi,'ao console'],[/\bna consola\b/gi,'no console'],[/\bda consola\b/gi,'do console'],[/\bA consola\b/g,'O console'],[/\ba consola\b/g,'o console'],[/\bde borla\b/gi,'de graça'],[/\b(demor\w+[^.!?]{0,40}?)\s+a\s+(sair|chegar)\b/gi,'$1 para $2'],[/\bpara a (PS[456])\b/g,'para o $1'],[/\bna (PS[456])\b/g,'no $1'],[/\bda (PS[456])\b/g,'do $1'],[/\bchegaráem\b/gi,'chegará em'],[/\baultrapassou\b/gi,'ultrapassou'],[/\bpodería\b/gi,'poderia'],[/\bsería\b/gi,'seria'],[/\btería\b/gi,'teria'],[/\bfaría\b/gi,'faria'],[/\bdevería\b/gi,'deveria'],[/\bdado os\b/gi,'dados os'],[/\bdado as\b/gi,'dadas as'],[/\bDisse-o numa\b/g,'Ele disse isso em uma'],[/\bdisse-o\b/gi,'disse isso']];for(const[r,v]of R)o=o.replace(r,v);if(!/\b(doença|acidente|lesão|paciente|saúde|cirurgia|covid|hospital|ferimento|trauma)\b/i.test(o)){o=o.replace(/\bSequelas\b/g,'Sequências').replace(/\bSequela\b/g,'Sequência').replace(/\bsequelas\b/g,'sequências').replace(/\bsequela\b/g,'sequência');}o=o.replace(/\s+Ler mais\.?$/i,'').replace(/\s*O post\b[^]*$/i,'').replace(/[ 	]+/g,' ').trim();return o;} function fixTruncatedExcerpt(s){let o=String(s||'').trim();const bad=/\b(o|a|os|as|um|uma|de|do|da|dos|das|em|no|na|nos|nas|que|e|com|para|por|seu|sua|seus|suas|ao|à|pelo|pela|já está|que tiver|bem menos que o|resto da|título de seu|história no|confirmou Kevin|Steven S|a Electronic|um remake na região)\.?$/i;if(bad.test(o)){const cut=o.replace(/\s+[^.!?]*\.?$/,'');if(cut.length>=40)o=/[.!?]$/.test(cut)?cut:cut+'.';}return o;} function cleanBoilerplate(text) { text = stripCssRules(decodeEntities(text || ""));
  if (!text) return '';
  const paras = String(text).split(/\n\s*\n/).map((p) => {
    let x = p;
    for (const re of BOILERPLATE_RES) x = x.replace(re, ' ');
    x = x.replace(/\s+/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim();
    return x;
  }).filter((p) => p && p.length > 2 && !looksLikeCode(p) && !BOILERPLATE_PARA_RES.some((re) => re.test(p)));
  return paras.join('\n\n');
}
function trimToSentence(text,max){const t=String(text||'').replace(/\s+/g,' ').trim();if(t.length<=max)return t;const cut=t.slice(0,max);const end=Math.max(cut.lastIndexOf('. '),cut.lastIndexOf('! '),cut.lastIndexOf('? '));if(end>max*0.45)return cut.slice(0,end+1);const sp=cut.lastIndexOf(' ');return (sp>0?cut.slice(0,sp):cut).replace(/[,;:]$/,'')+'.'}
function completeSentence(text){let t=String(text||'').trim().replace(/(\.\.\.|…)+$/,'').trim();if(!t)return '';if(/[.!?]$/.test(t))return t;const end=Math.max(t.lastIndexOf('. '),t.lastIndexOf('! '),t.lastIndexOf('? '));if(end>40)return t.slice(0,end+1);return t}
function titleBigrams(title){const w=normText(title).split(' ').filter(Boolean);const out=new Set();for(let i=0;i<w.length-1;i++)out.add(w[i]+' '+w[i+1]);return out}
function sharedBigrams(a,b){const A=titleBigrams(a.title||''),B=titleBigrams(b.title||'');let n=0;for(const x of A)if(B.has(x))n++;return n;}
function articleTime(a){const t=Date.parse(a.published_at||a.date||a.created_at||'');return Number.isNaN(t)?0:t;}
const TOPIC_STOP=new Set('a o e de do da dos das em no na nos nas por pelo pela pelos pelas para com sem que se ao aos as os um uma uns umas foi foram ser sao esta estao ja mais muito como sobre apos antes entre seu sua seus suas ele ela isso esse essa este aquele aquela tambem quando onde quem qual quais porque mas ou nem lhe lhes eu voce voces eles elas era eram tem tinha vai vao pode podem diz dizem segundo confira veja saiba tudo novo nova novos novas principal principais jogo jogos game games titulo franquia serie jogador jogadores fas publico empresa estudio desenvolvedora plataforma plataformas dia dias ano anos vez vezes coisa coisas forma parte'.split(' '));const TOPIC_FACTS=[['ban','vet proib ban barr imped bloque censur'],['delay','adi atras'],['cancel','cancel'],['release','lanc estrei disponivel data'],['price','preco custa custar desconto promoc'],['record','recorde record'],['trailer','trailer teaser gameplay'],['leak','vaz rumor'],['update','atualiz patch correcao'],['sales','vend milhoes copias'],['award','premio vencedor'],['free','gratis gratuito gratuita'],['announce','anunci revel confirm apresent mostr divulg']];const TOPIC_SYN={lives:'live',transmissao:'live',transmissoes:'live',transmitir:'live',stream:'live',streaming:'live',expansao:'dlc',playstation:'sony'};function topicTokens(title){let s=normText(title).replace(/grand theft auto/g,'gta').replace(/\bgta vi\b/g,'gta 6').replace(/transmiss\w+ ao vivo/g,'live').replace(/\bao vivo\b/g,'live');const out=new Set();for(let tok of s.split(' ').filter(Boolean)){if(TOPIC_SYN[tok])tok=TOPIC_SYN[tok];if(TOPIC_STOP.has(tok))continue;let fact=null;for(const [name,stems] of TOPIC_FACTS){if(stems.split(' ').some(st=>tok.startsWith(st))){fact='fact:'+name;break;}}if(fact){out.add(fact);continue;}if(tok.length>4&&tok.endsWith('s'))tok=tok.slice(0,-1);if(!TOPIC_STOP.has(tok))out.add(tok);}return out;}function sameTopicTitle(t1,t2){const A=topicTokens(t1),B=topicTokens(t2);if(!A.size||!B.size)return false;const shared=[...A].filter(x=>B.has(x));const jaccard=shared.length/new Set([...A,...B]).size;const strong=shared.filter(x=>!x.startsWith('fact:'));const specA=new Set([...A].filter(x=>x.startsWith('fact:')&&x!=='fact:announce'));const specB=new Set([...B].filter(x=>x.startsWith('fact:')&&x!=='fact:announce'));const sharedSpec=[...specA].filter(x=>specB.has(x));const conflict=[...specA].some(x=>!specB.has(x))&&[...specB].some(x=>!specA.has(x));if(conflict&&jaccard<0.8)return false;if(!sharedSpec.length&&(specA.size!==specB.size)&&jaccard<0.85)return false;if(shared.length>=3&&jaccard>=0.5)return true;if(strong.length>=3&&sharedSpec.length>=1)return true;const sameSpec=specA.size===specB.size&&sharedSpec.length===specA.size;if(strong.length>=3&&A.has('fact:announce')&&B.has('fact:announce')&&sameSpec&&jaccard>=0.3)return true;if(strong.length>=4&&jaccard>=0.34)return true;return false;}function sameAggregatedTopic(a,b){if(!a||!b||String(a.id)===String(b.id))return false;const ta=articleTime(a),tb=articleTime(b);if(ta&&tb&&Math.abs(ta-tb)>14*864e5)return false;if(sharedBigrams(a,b)>=3){const headA=[...titleBigrams(a.title||'')].slice(0,4),headB=new Set([...titleBigrams(b.title||'')].slice(0,4));if(headA.some(x=>headB.has(x)))return true;}return sameTopicTitle(a.title||'',b.title||'');}
function addAlsoIn(keep,dup){if(!keep||!dup||!dup.source)return;keep.also_in=Array.isArray(keep.also_in)?keep.also_in:[];const url=dup.url||dup.link||'';if(!(keep.source===dup.source&&String(keep.url||'')===String(url))&&!keep.also_in.some(x=>x.source===dup.source&&x.url===url))keep.also_in.push({source:dup.source,url});if(Array.isArray(dup.also_in))for(const x of dup.also_in)addAlsoIn(keep,x);}
function duplicatesExclusiveTopic(article,pool,manualById){if(!article||article.source==='VEXGAME NEWS'||manualById?.has(String(article.id)))return false;const mine=titleBigrams(article.title||'');if(mine.size<2)return false;const cutoff=Date.now()-7*864e5;return (pool||[]).some(ex=>{if(!ex||(ex.source!=='VEXGAME NEWS'&&!manualById?.has(String(ex.id)))||String(ex.id)===String(article.id))return false;if(sameAggregatedTopic(article,ex))return true;const t=articleTime(ex);if(t&&t<cutoff)return false;let shared=0;for(const bg of titleBigrams(ex.title||''))if(mine.has(bg))shared++;return shared>=2;});}
function cleanFullEntry(f) { if(f.caption)f.caption=applyTextRules(f.caption); if(f.summary)f.summary=applyTextRules(f.summary); if(f.body)f.body=applyTextRules(f.body); if(Array.isArray(f.key_points))f.key_points=f.key_points.map((k)=>applyTextRules(k));
  if (!f) return f;
  const before = JSON.stringify(f);
  f.summary = fixTruncatedExcerpt(completeSentence(cleanBoilerplate(applyTextRules(f.summary || ''))));
  const sumN = normText(f.summary);
  const seen = new Set();
  f.key_points = (Array.isArray(f.key_points) ? f.key_points : []).map((k) => completeSentence(cleanBoilerplate(k))).filter((k) => {
    const n = normText(k); if (/NOME DO JOGO|VALOR COM DESCONTO/i.test(k) || (k.match(/R\$/g)||[]).length>=3) return false; if (!k || looksLikeCode(k) || /^confira abaixo\b/i.test(k) || seen.has(n)) return false; seen.add(n);
    if (sumN && (sumN.includes(n) || n.includes(sumN))) return false;
    return true;
  });
  const seenP = new Set();
  const seenUrls = new Set(); const paras = applyTextRules(cleanBoilerplate(f.body || '')).split(/\n\s*\n/).filter((p) => { const t = p.trim(); if (/^https?:\/\/\S+$/.test(t)) return false; const urls = t.match(/https?:\/\/[^\s)]+/g) || []; if (urls.length && urls.every((u) => seenUrls.has(u)) && t.length < 220) return false; urls.forEach((u) => seenUrls.add(u));
    const n = normText(p); if (!n || seenP.has(n)) return false; seenP.add(n);
    if (sumN && (n === sumN || n.startsWith(sumN.slice(0, 120)) || sumN.startsWith(n.slice(0, 120)))) return false;
    return true;
  });
  // Frase órfã no fim ("Confira abaixo...") quando o conteúdo abaixo dela
  // era widget/código removido: não promete o que a página não mostra.
  while (paras.length > 1 && /^confira abaixo\b/i.test(paras[paras.length - 1].trim())) paras.pop();
  f.body = paras.join('\n\n');
  if (f.body.replace(/\s/g, '').length < 240) f.body = ''; // curto demais: só resumo + fonte
  f._cleanChanged = JSON.stringify(f) !== before;
  return f;
}
function parseOffers(paragraph) {
  const text = String(paragraph || '').replace(/^(?:JOGOS[^A-Z]*?(?:OFERTA|PROMO[CÇ][AÃ]O)[^A-Z]*?)?(?:NOME DO JOGO\s*VALOR COM DESCONTO\s*)?/i, '').trim();
  const re = /(.+?)\s*R\$\s*([0-9]{1,3}(?:\.[0-9]{3})*,[0-9]{2})/g;
  const rows = []; let m;
  while ((m = re.exec(text)) !== null) {
    let name = m[1].replace(/^.*(?:NOME DO JOGO|VALOR COM DESCONTO)\s*/i, '').replace(/\s+/g, ' ').trim();
    const um=name.match(/\((https?:\/\/[^)\s]+)\)/)||name.match(/(https?:\/\/\S+)/); const ourl=um?um[1]:''; if(ourl)name=name.replace(um[0],'').trim(); if (name && name.length > 1 && name.length < 120) rows.push([name, 'R$ ' + m[2], ourl]);
  }
  return rows.length >= 3 ? rows : null;
}
// REGRAS DE CONFIANCA (Wagner, 14/12/2026): titulo sem clickbait mentiroso, so afirma o que a materia prova; data e hora sempre visiveis; noticia que mudar ganha Atualizado em... no topo sem apagar o dito (updated_at); rumor marcado no titulo e selo, nunca como fato; capa sempre do tema, nunca generica nem de outro jogo. Ofertas em tabela Jogo | Preco com hiperlink no nome; afiliado Amazon/Mercado Livre so com links do Wagner, nunca inventar.
// REVISAO ORTOGRAFICA: toda materia passa por applyTextRules, sem travessao, fonte so com hiperlink no nome, divulgacao social so no rodape, ortografia automatizavel corrigida. Nas proprias, quem escreve/revisa confere a ortografia antes do manual-articles.json.
function applyTextRulesBase(t){if(!t)return t;let s=decodeEntities(String(t));s=s.split(/\n{2,}/).filter(p=>!((/whatsapp|telegram|instagram|tiktok|discord/i.test(p))&&(/siga|entre|participe|canal|grupo|receba|acompanhe|inscreva|assine|clique/i.test(p)))).join('\n\n');s=s.replace(/[^.!?\n]*(whatsapp|telegram|instagram|tiktok|discord)[^.!?\n]*(siga|entre|participe|canal|grupo|receba|acompanhe|inscreva|assine|clique)[^.!?\n]*[.!?]/gi,'');s=s.replace(/\s+—\s+/g,', ').replace(/—/g,', ');s=s.replace(/(desenvolvedora|empresa|estúdio|estudio|publicadora) u que/gi,'$1 afirmou que');s=s.replace(/\b(\w+) \1\b/gi,'$1');s=s.replace(/\s+([,.!?;:])/g,'$1').replace(/([.!?])([A-ZÁÉÍÓÚÂÊÔÃÕÇ])/g,'$1 $2').replace(/([,;:])([A-Za-zÁ-ú])/g,'$1 $2').replace(/ {2,}/g,' ').replace(/,,/g,',').replace(/,\./g,'.');return s.trim();}
const PROOF_DOMAINS=['steamdb.info','nbcuniversal.com','steamcharts.com','twitchtracker.com','escharts.com','boxofficemojo.com','the-numbers.com','digitalfoundry.net','speedrun.com','psnprofiles.com','trueachievements.com','truetrophies.com'];
function isProofUrl(u){try{const h=new URL(u).hostname;return PROOF_DOMAINS.some(d=>h===d||h.endsWith('.'+d));}catch(e){return false;}}
function linkifyUrls(escaped){let t=String(escaped).replace(/Fonte de origem:\s*([^(]+?)\s*\((https?:\/\/[^)\s]+)\)/g,(m,name,url)=>'Fonte de origem: <a class="body-link" href="'+url+'" target="_blank" rel="noopener">'+name.trim()+'</a>');t=t.replace(/(?<!href=")(https?:\/\/[^\s<]+)/g,(m)=>{let trail='';while(/[,.;:!?]$/.test(m)){trail=m.slice(-1)+trail;m=m.slice(0,-1);}if(m.endsWith(')')&&!m.includes('(')){trail=')'+trail;m=m.slice(0,-1);}if(isProofUrl(m))return '<a class="body-link" href="'+m+'" target="_blank" rel="noopener">'+m+'</a>'+trail;return trail;});t=t.replace(/(?<![\w.\/-])((?:steamdb\.info|nbcuniversal\.com|steamcharts\.com|twitchtracker\.com|escharts\.com|boxofficemojo\.com|the-numbers\.com|digitalfoundry\.net|speedrun\.com|psnprofiles\.com|trueachievements\.com|truetrophies\.com)(?:\/[^\s<)]*)?)/g,(m)=>'<a class="body-link" href="https://'+m+'" target="_blank" rel="noopener">'+m+'</a>');return t.replace(/\(\s*\)/g,'').replace(/ {2,}/g,' ');}
function bodyToHtml(body, escFn) {
  const esc = escFn || ((s) => String(s || ''));
  return String(body || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => {
    const rows = parseOffers(p);
    if (rows) return '<div class="offers-wrap"><table class="offers-table"><thead><tr><th>Jogo</th><th>Preço</th></tr></thead><tbody>' + rows.map((r) => '<tr><td>' + esc(r[0]) + '</td><td class="offers-price">' + esc(r[1]) + '</td></tr>').join('') + '</tbody></table></div>';
    if (p.startsWith('• ')) return '<p style="margin:4px 0 4px 14px">' + linkifyUrls(esc(p)) + '</p>'; return '<p>' + linkifyUrls(esc(p)).replace(/\n/g, '<br>') + '</p>';
  }).join('');
}
function originalSourceName(link) {
  try {
    const host = new URL(link).hostname.replace(/^www\./, '');
    const map = { 'eurogamer.net': 'Eurogamer', 'ign.com': 'IGN', 'kotaku.com': 'Kotaku', 'gamespot.com': 'GameSpot', 'pcgamer.com': 'PC Gamer', 'gamesradar.com': 'GamesRadar+', 'criticalhits.com.br': 'Critical Hits', 'adrenaline.com.br': 'Adrenaline', 'canaltech.com.br': 'Canaltech', 'gamevicio.com': 'GameVicio', 'theenemy.com.br': 'The Enemy', 'omelete.com.br': 'Omelete', 'jovemnerd.com.br': 'Jovem Nerd', 'polygon.com': 'Polygon', 'vg247.com': 'VG247', 'pushsquare.com': 'Push Square', 'nintendolife.com': 'Nintendo Life', 'purexbox.com': 'Pure Xbox', 'rockpapershotgun.com': 'Rock Paper Shotgun', 'eurogamer.pt': 'Eurogamer Portugal', 'videogameschronicle.com': 'VGC', 'gematsu.com': 'Gematsu' };
    if (map[host]) return map[host];
    const base = host.split('.')[0];
    return base.charAt(0).toUpperCase() + base.slice(1);
  } catch { return ''; }
}


const BODY_JUNK_PATTERNS = [
  /image credit/i,
  /^image:/i,
  /^graphic:/i,
  /affiliate commission/i,
  /when you purchase through links/i,
  /support independent journalism/i,
  /add to favorites/i,
  /jump links/i,
  /keep up to date with the most important stories/i,
  /weekly digests/i,
  /subscribe/i,
  /newsletter/i,
  /sign up/i,
  /\bcookie\b/i,
  /all rights reserved/i,
  /apareceu primeiro em/i,
  /^o post .* apareceu/i,
  /leia tamb[ée]m/i,
  /veja tamb[ée]m/i,
  /siga (o|a) .* (no|na) (instagram|twitter|x|facebook|youtube)/i,
  /compartilhe (esta|essa) (mat[ée]ria|not[íi]cia)/i,
  /^by\s+\S+.*published/i,
  /published\s+(on\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*/i,
  /alert\(|console\.error|a\]:text-inherit/i,
  /^read more/i,
  /^also read/i,
  /^related:/i,
  /^up next/i,
];

function isJunkParagraph(t) {
  if (!t || t.length < 50) return true;
  if (looksLikeCode(t)) return true; // CSS/JS da fonte nunca é parágrafo
  if (t.startsWith("{") || t.includes("=>")) return true;
  if ((t.match(/ : /g) || []).length >= 2) return true; // lista de links relacionados
  return BODY_JUNK_PATTERNS.some((re) => re.test(t));
}

function extractArticleBody(html) {
  // Escopo: <article> quando existe; senão <main>; senão a página toda.
  let scope = html;
  const article = html.match(/<article[\s\S]*?<\/article>/i);
  if (article) scope = article[0];
  else {
    const main = html.match(/<main[\s\S]*?<\/main>/i);
    if (main) scope = main[0];
  }
  // Tira blocos que nunca são texto da matéria (script, menu, rodapé,
  // figuras/legendas, formulários de newsletter, conteúdo relacionado).
  scope = scope.replace(/<(script|style|noscript|aside|nav|footer|header|figure|figcaption|form)[\s\S]*?<\/\1>/gi, " ");
  // Parágrafos + itens de lista + subtítulos, na ordem da página:
  // lista de jogos/preços é o coração de muita matéria e sumia antes.
  const paras = [...scope.matchAll(/<(p|li|h2|h3)[^>]*>([\s\S]*?)<\/\1>/gi)]
    .map((m) => { const t = stripHtml(m[2]); return m[1].toLowerCase() === "li" && t ? "• " + t : t; })
    .filter((t) => t);
  const kept = [];
  for (const t of paras) {
    if (t.startsWith("• ")) { if (t.length >= 4) kept.push(t); continue; }
    if (isJunkParagraph(t)) continue;
    // Depois de 3 parágrafos bons, um parágrafo sem ponto final costuma
    // ser o título de uma matéria relacionada — dali para frente não é
    // mais o texto desta matéria.
    if (kept.length >= 3 && !/[.!?…""'’]$/.test(t.trim())) break;
    kept.push(t);
    if (kept.join("\n\n").length >= BODY_MAX_CHARS) break;
  }
  let body = kept.join("\n\n");
  if (body.length > BODY_MAX_CHARS) {
    // Corta no fim de um parágrafo, sem deixar parágrafo pela metade.
    body = body.slice(0, BODY_MAX_CHARS);
    body = body.slice(0, body.lastIndexOf("\n\n"));
  }
  // Mínimo para valer como "texto completo": 3 parágrafos e 700 caracteres.
  if (kept.length < 3 || body.length < 700) return null;
  return body;
}

async function fetchArticleBody(link) {
  // Devolve { ok: true, body } ou { ok: false, reason }.
  // reason: "blocked" (403/429, tempo esgotado, página de desafio),
  // "notext" (abriu, mas não há texto de matéria extraível) ou "error".
  let res;
  try {
    res = await fetch(link, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(BODY_FETCH_TIMEOUT_MS),
    });
  } catch {
    return { ok: false, reason: "blocked" };
  }
  if (!res.ok) return { ok: false, reason: res.status === 403 || res.status === 429 ? "blocked" : "error" };
  let html;
  try {
    html = await res.text();
  } catch {
    return { ok: false, reason: "error" };
  }
  // Página de desafio anti-robô / paywall costuma ser bem curta.
  if (html.length < 5000) return { ok: false, reason: "blocked" };
  const body = extractArticleBody(html);
  if (!body) return { ok: false, reason: "notext" };
  return { ok: true, body };
}

const PT_STOPWORDS = new Set(
  "de que o a os as em para com não é um uma se por dos das como mais mas ao aos seu sua seus suas ele ela eles foi são está estão esse essa isso também muito quando onde entre sobre após antes durante sem até já ainda só era eram tem têm pode podem vai vão ser estar".split(" ")
);

function looksPortuguese(text) {
  const words = text.toLowerCase().match(/[a-zà-ú]+/g) || [];
  if (words.length < 20) return false;
  let hits = 0;
  for (const w of words) if (PT_STOPWORDS.has(w)) hits++;
  return hits >= 10 && hits / words.length >= 0.04;
}

function splitBodyChunks(body) {
  const paras = body.split("\n\n");
  const chunks = [];
  let cur = "";
  for (const p of paras) {
    const next = cur ? `${cur}\n\n${p}` : p;
    if (next.length > BODY_CHUNK_CHARS && cur) { chunks.push(cur); cur = p; }
    else cur = next;
  }
  if (cur) chunks.push(cur);
  return chunks;
}

// Traduz o corpo inteiro; devolve null se qualquer pedaço falhar ou se o
// resultado não parecer PT-BR. Tudo-ou-nada: nunca publica corpo parcial.
async function translateBodyToPt(bodyEn) {
  const chunks = splitBodyChunks(bodyEn);
  const out = [];
  for (const chunk of chunks) {
    const t = await translatePt(chunk);
    if (!t) return null;
    out.push(t);
  }
  const pt = out.join("\n\n");
  if (!looksPortuguese(pt)) return null;
  if (pt.toLowerCase() === bodyEn.toLowerCase()) return null;
  return pt;
}

// Pontos principais tirados do próprio corpo traduzido (primeira frase dos
// 3 primeiros parágrafos) — nada inventado, nada de outra fonte.
function buildKeyPoints(bodyPt) {
  const kps = [];
  for (const p of bodyPt.split("\n\n").slice(0, 3)) {
    if (looksLikeCode(p)) continue;
    const first = (p.split(/(?<=[.!?])\s/)[0] || p).trim();
    if (first.length > 30) kps.push(first.length > 180 ? `${first.slice(0, 177).trimEnd()}…` : first);
  }
  return kps;
}

// ------------------------------------------------------- corpo BR (sem traduzir)
// Matéria brasileira já está em português: o corpo vem direto, sem passar
// por Google/MyMemory. Primeiro tenta o HTML do RSS (Adrenaline e
// Canaltech já trazem o corpo quase completo; Flow Games traz o corpo
// inteiro no content:encoded). Se o RSS só tiver um teaser (Eurogamer PT,
// e às vezes a IGN Brasil), o corpo vem da página original — mesma
// extração, sem tradução, validado com looksPortuguese.
function bodyFromRssHtml(rawHtml) {
  if (!rawHtml) return null;
  const body = extractArticleBody(rawHtml);
  if (body && looksPortuguese(body)) return body;
  // Nem todo feed usa <p>: IGN Brasil e Adrenaline (description) trazem
  // o texto corrido, sem tags de parágrafo. Nesse caso, monta o corpo a
  // partir do texto puro, agrupando frases em parágrafos.
  const plain = stripHtml(rawHtml);
  if (plain.length < 700) return null;
  const sentences = plain.split(/(?<=[.!?…])\s+/).map((s) => s.trim()).filter((s) => s.length >= 25);
  const clean = sentences.filter((s) => !BODY_JUNK_PATTERNS.some((re) => re.test(s)));
  if (clean.length < 6) return null;
  const paras = [];
  let cur = "";
  for (const s of clean) {
    const next = cur ? `${cur} ${s}` : s;
    if (next.length > 600 && cur) { paras.push(cur); cur = s; }
    else cur = next;
  }
  if (cur) paras.push(cur);
  if (paras.length < 3) return null;
  let out = paras.join("\n\n");
  if (out.length > BODY_MAX_CHARS) out = out.slice(0, BODY_MAX_CHARS);
  if (!looksPortuguese(out)) return null;
  return out;
}

async function fetchBrBody(link) {
  // Como fetchArticleBody, mas sem traduzir: devolve o corpo em PT-BR
  // direto da página, ou { ok: false, reason } quando não dá.
  const fetched = await fetchArticleBody(link);
  if (!fetched.ok) return fetched;
  if (!looksPortuguese(fetched.body)) return { ok: false, reason: "notext" };
  return fetched;
}

// ------------------------------------------------------------------ sitemap
// Sitemap do site: home + uma URL por matéria (https://vexgamenews.com.br/noticia/<id>/).
// Regra: <lastmod> é a data (YYYY-MM-DD) do published_at de cada matéria;
// a home usa a data da matéria mais recente e changefreq daily, as notícias
// usam weekly. Gerado a partir da lista final de artigos, no mesmo ponto
// em que o script grava articles.js / articles.json / full-articles.js —
// ou seja, o sitemap só muda quando o conteúdo muda, e nunca sai vazio
// ou desatualizado em relação ao site. Sem dependências novas.
const SITE_URL = "https://vexgamenews.com.br";

function buildSitemap(articles) {
  const esc = (s) =>
    String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const day = (d) => {
    const dt = new Date(d);
    return Number.isNaN(dt.getTime()) ? null : dt.toISOString().slice(0, 10);
  };
  const valid = articles.filter((a) => a && a.id != null && day(a.published_at));
  const newest = valid.length
    ? valid.reduce((m, a) => (a.published_at > m ? a.published_at : m), valid[0].published_at)
    : new Date().toISOString();
  const lines = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
  lines.push("  <url>");
  lines.push(`    <loc>${SITE_URL}/</loc>`);
  lines.push(`    <lastmod>${day(newest)}</lastmod>`);
  lines.push("    <changefreq>daily</changefreq>");
  lines.push("    <priority>1.0</priority>");
  lines.push("  </url>");
  for (const a of valid) {
    lines.push("  <url>");
    lines.push(`    <loc>${esc(`${SITE_URL}/noticia/${a.id}/`)}</loc>`);
    lines.push(`    <lastmod>${day(a.published_at)}</lastmod>`);
    lines.push("    <changefreq>weekly</changefreq>");
    lines.push("    <priority>0.8</priority>");
    lines.push("  </url>");
  }
  lines.push("</urlset>");
  return lines.join("\n") + "\n";
}

// ------------------------------------------------------------------ feed RSS
// Feed RSS 2.0 do site (feed.xml na raiz), para o Google Notícias e
// leitores de RSS: um <item> por matéria da lista final, com título,
// resumo e imagem reais em PT-BR, link para a página de compartilhamento
// noticia/<id>/ e <pubDate> em RFC-822 a partir do published_at. A
// imagem vai em <media:content> (xmlns:media declarado no <rss>).
// Gerado a cada rodada, no mesmo ponto em que o script grava
// articles/sitemap — ou seja, o feed só muda quando o conteúdo muda.
// Sem dependências novas.
function buildRss(articles) {
  const esc = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  const rfc822 = (d) => {
    const dt = new Date(d);
    return Number.isNaN(dt.getTime()) ? null : dt.toUTCString();
  };
  const valid = articles.filter((a) => a && a.id != null && rfc822(a.published_at));
  const newest = valid.length
    ? valid.reduce((m, a) => (a.published_at > m ? a.published_at : m), valid[0].published_at)
    : new Date().toISOString();
  const lines = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">');
  lines.push("  <channel>");
  lines.push("    <title>VEXGAME NEWS</title>");
  lines.push(`    <link>${SITE_URL}/</link>`);
  lines.push("    <description>Notícias de games, atualizadas a cada 5 minutos — lançamentos, trailers, ofertas e reviews.</description>");
  lines.push("    <language>pt-BR</language>");
  lines.push(`    <lastBuildDate>${rfc822(newest)}</lastBuildDate>`);
  for (const a of valid) {
    const link = `${SITE_URL}/noticia/${a.id}/`;
    const desc = (a.excerpt || "").trim() || "Notícia de games no VEXGAME NEWS.";
    const image = shareOgImage(a) + (shareOgImage(a).includes("?") ? "&v=20261231" : "?v=20261231");
    lines.push("    <item>");
    lines.push(`      <title>${esc(a.title || "VEXGAME NEWS")}</title>`);
    lines.push(`      <link>${link}</link>`);
    lines.push(`      <description>${esc(desc)}</description>`);
    lines.push(`      <pubDate>${rfc822(a.published_at)}</pubDate>`);
    lines.push(`      <guid isPermaLink="true">${link}</guid>`);
    if (image) lines.push(`      <media:content url="${esc(image)}" medium="image" />`);
    lines.push("    </item>");
  }
  lines.push("  </channel>");
  lines.push("</rss>");
  return lines.join("\n") + "\n";
}

// ------------------------------------------------------------------ páginas de compartilhamento
// Uma página estática por matéria: noticia/<id>/index.html, com Open Graph
// + Twitter Card + redirecionamento para /?noticia=<id>.
// Regras:
//   - Só cria/atualiza as páginas das matérias da lista final (merged);
//     páginas antigas de matérias que saíram da lista NÃO são apagadas
//     (o link antigo continua funcionando com a imagem certa).
//   - A página só é reescrita quando o conteúdo muda (título, resumo ou
//     imagem) — o commit fica pequeno e o git não vê arquivo "novo" à toa.
//   - og:image é SEMPRE a imagem real da matéria: o campo image do
//     articles.json já vem com o tratamento weserv para Kotaku/GameSpot;
//     quando ele é um embed de vídeo (YouTube), usa a imagem real da
//     página original (SHARE_IMAGE_FIX) ou a miniatura do trailer.
//     Nunca usa imagem genérica.
// Sem dependências novas.
const SHARE_IMAGE_FIX = {
  1251: "https://flowgames.gg/wp-content/uploads/2026/12/flow-games-awards-2026.jpg",
  1269: "https://flowgames.gg/wp-content/uploads/2026/12/fallout-shelter-nova-serie-trailer.jpg",
};

function photonImage(u,w){try{const x=new URL(u);if(!/^https?:$/.test(x.protocol)||x.hostname.endsWith('.wp.com'))return '';return 'https://i0.wp.com/'+x.hostname+x.pathname+'?w='+(w||1200)}catch{return ''}} function shareOgImage(a) {
  // Capa hospedada no próprio site (og/<id>.jpg): Threads/Facebook/X
  // buscam direto do vexgamenews.com.br, sem proxy de terceiros.
  try { if ((existsSync(join(ROOT, "og", `${a.id}.jpg`)) && capaLocalValida(readFileSync(join(ROOT, "og", `${a.id}.jpg`))))) return `${SITE_URL}/og/${a.id}.jpg${a.id==11874?"?v=20270102capa":""}`; const p2 = join(ROOT, "og", `${a.id}.png`); if (existsSync(p2) && capaLocalValida(readFileSync(p2))) return `${SITE_URL}/og/${a.id}.png`; } catch {}

  if (SHARE_IMAGE_FIX[a.id]) return SHARE_IMAGE_FIX[a.id];
  const raw = String(a.image || "").trim();
  if (!raw || isBrandCover(raw) || isGenericPortalCover(raw)) return `${SITE_URL}/vex-og.jpg`;
  if (/\/embed\//.test(raw) || /\.mp4(\?|$)/i.test(raw)) {
    const emb = raw.match(/\/embed\/([A-Za-z0-9_-]{6,})/);
    if (emb) return `https://i.ytimg.com/vi/${emb[1]}/hqdefault.jpg`;
    return `${SITE_URL}/vex-og.jpg`;
  }
  // Prévia em TODAS as plataformas (pedido do Wagner em 13/12/2026):
  // Facebook/X/WhatsApp/Telegram exigem imagem acessível, em JPG e de
  // preferência 1200x630. Imagem externa crua falha: webp, tamanho
  // gigante, hotlink bloqueado ou 600x338 pequeno demais pro Facebook.
  // O weserv entrega sempre JPG 1200x630 leve (~110 KB) da capa real.
  try {
    const u = new URL(raw);
    if (/images\.weserv\.nl/.test(u.host)) return raw;
    return `https://images.weserv.nl/?url=${u.host}${u.pathname}&w=1200&h=630&fit=cover&output=jpg`;
  } catch { return raw; }
}

// X/Twitter: imagem DIRETA (sem proxy com query, que o card do X
// rejeita e mostra placeholder quebrado — visto em 13/12/2026).
function shareTwitterImage(a) {
  try { if ((existsSync(join(ROOT, "og", `${a.id}.jpg`)) && capaLocalValida(readFileSync(join(ROOT, "og", `${a.id}.jpg`))))) return `${SITE_URL}/og/${a.id}.jpg${a.id==11874?"?v=20270102capa":""}`; const p2 = join(ROOT, "og", `${a.id}.png`); if (existsSync(p2) && capaLocalValida(readFileSync(p2))) return `${SITE_URL}/og/${a.id}.png`; } catch {}
  if (SHARE_IMAGE_FIX[a.id]) return SHARE_IMAGE_FIX[a.id];
  const raw = String(a.image || "").trim();
  if (!raw || isBrandCover(raw) || isGenericPortalCover(raw)) return `${SITE_URL}/vex-og.jpg`;
  if (/\/embed\//.test(raw) || /\.mp4(\?|$)/i.test(raw)) {
    const emb = raw.match(/\/embed\/([A-Za-z0-9_-]{6,})/);
    if (emb) return `https://i.ytimg.com/vi/${emb[1]}/hqdefault.jpg`;
    return `${SITE_URL}/vex-og.jpg`;
  }
  if (/steamstatic\.com/.test(raw)) return raw.replace(/\.1920x1080\.jpg/, ".600x338.jpg").split("?")[0];
  if (/\.(webp|avif)(\?|$)/i.test(raw)) return shareOgImage(a);
  return raw.split("?")[0];
}

// JSON-LD (schema.org NewsArticle) da página de compartilhamento — é o
// que o Google Notícias usa para entender a matéria. Montado com
// JSON.stringify para escapar corretamente títulos com aspas, e com os
// "<" escapados (\u003c) para que nenhum trecho do título possa fechar
// o <script> antes da hora. Todos os valores vêm do artigo real
// (título, imagem, data e categoria em PT-BR); nada é inventado.
function buildJsonLd(a, image, pageUrl) {
  const ld = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: a.title || "VEXGAME NEWS", description: (a.excerpt || "").trim() || a.title || "VEXGAME NEWS", url: pageUrl,
    image: image,
    datePublished: a.published_at,
    dateModified: a.published_at,
    author: a.source === "VEXGAME NEWS"
      ? { "@type": "Organization", name: "Redação VEXGAME NEWS", url: `${SITE_URL}/sobre/` }
      : { "@type": "Organization", name: a.source || "VEXGAME NEWS" },
    publisher: {
      "@type": "Organization",
      name: "VEXGAME NEWS",
      logo: { "@type": "ImageObject", url: `${SITE_URL}/vex-og.jpg` },
    },
    articleSection: a.category || "Notícias",
    inLanguage: "pt-BR",
    mainEntityOfPage: pageUrl,
  };
  return JSON.stringify(ld).replace(/</g, "\\u003c");
}

/* 📚 LEIA TAMBÉM por tema — Etapa 3 (Wagner, 15/12/2026): segura a galera indicando primeiro matérias do mesmo jogo/franquia, depois da mesma categoria, sem repetir a matéria aberta nem duplicar o mesmo assunto. A MESMA lógica vive em index.html (leitor interno) e em scripts/update-news.mjs (página da matéria): mexeu numa, mexa na outra. Sem página por jogo (adiada). */
const REL_THEMES=[['gta','grand theft auto'],['the witcher','witcher','gwent'],['cyberpunk'],['red dead'],['minecraft'],['fortnite'],['roblox'],['pokemon','pikachu'],['super mario','mario kart','mario','luigi','bowser','yoshi','wario'],['zelda','hyrule'],['metroid'],['kirby'],['donkey kong'],['animal crossing'],['splatoon'],['pikmin'],['fire emblem'],['xenoblade'],['super smash'],['sonic'],['crash bandicoot'],['spyro'],['ratchet','clank'],['astro bot'],['halo','master chief'],['gears of war','gears tactics','gears'],['fable'],['elder scrolls','skyrim','oblivion','morrowind'],['fallout'],['starfield'],['doom'],['wolfenstein'],['half life'],['portal 2','portal 3'],['left 4 dead'],['team fortress'],['dead by daylight'],['diablo'],['overwatch'],['warcraft','world of warcraft'],['starcraft'],['hearthstone'],['age of empires','age of mythology'],['civilization'],['xcom'],['total war'],['warhammer'],['the sims','sims'],['cities skylines'],['football manager'],['fifa','ea sports fc','ea fc'],['nba 2k'],['madden'],['formula 1','f1'],['forza'],['gran turismo'],['need for speed','nfs'],['assetto corsa'],['assassins creed','assassin s creed'],['far cry'],['watch dogs'],['rainbow six'],['the division'],['ghost recon'],['splinter cell'],['prince of persia'],['just dance'],['rayman'],['call of duty','warzone'],['battlefield'],['sniper elite'],['helldivers'],['destiny'],['marathon'],['warframe'],['path of exile'],['lost ark'],['final fantasy'],['dragon quest'],['kingdom hearts'],['persona'],['shin megami tensei','shin megami'],['yakuza','like a dragon'],['monster hunter'],['devil may cry'],['bayonetta'],['nier'],['metal gear','solid snake'],['death stranding'],['tekken'],['street fighter'],['mortal kombat'],['guilty gear'],['fatal fury'],['king of fighters'],['soulcalibur'],['virtua fighter'],['resident evil'],['silent hill'],['dead space'],['alan wake'],['control'],['max payne'],['tomb raider'],['hitman'],['deus ex'],['bioshock'],['borderlands'],['elden ring'],['dark souls'],['bloodborne'],['sekiro'],['armored core'],['black myth','wukong'],['stellar blade'],['clair obscur','expedition 33'],['baldurs gate','baldur s gate'],['dragon age'],['mass effect'],['kingdom come','deliverance'],['dying light'],['dead island'],['days gone'],['just cause'],['saints row'],['sleeping dogs'],['god of war'],['the last of us'],['uncharted'],['ghost of tsushima','ghost of yotei'],['horizon zero dawn','horizon forbidden west'],['spider man','homem aranha','miles morales'],['batman','arkham'],['superman'],['mulher maravilha','wonder woman'],['vingadores','avengers'],['marvel'],['thor'],['loki'],['homem de ferro','iron man'],['capitao america'],['pantera negra'],['doutor estranho','doctor strange'],['guardioes da galaxia'],['deadpool'],['wolverine'],['x men'],['star wars'],['star trek'],['harry potter','hogwarts','animais fantasticos'],['senhor dos aneis','lord of the rings','hobbit','aneis de poder'],['game of thrones','casa do dragao','house of the dragon'],['stranger things'],['the boys'],['invencivel','invincible'],['demolidor','daredevil'],['dragon ball'],['naruto','boruto'],['one piece'],['demon slayer','kimetsu no yaiba'],['jujutsu kaisen'],['attack on titan','shingeki no kyojin'],['my hero academia','boku no hero'],['chainsaw man'],['spy x family'],['yu gi oh'],['digimon'],['cavaleiros do zodiaco','saint seiya'],['one punch man'],['bleach'],['hunter x hunter'],['fullmetal alchemist'],['death note'],['evangelion'],['gundam'],['solo leveling'],['frieren'],['genshin impact'],['honkai'],['zenless zone zero'],['wuthering waves'],['arknights'],['league of legends','arcane'],['dota'],['valorant'],['counter strike','cs2'],['apex legends'],['pubg'],['rocket league'],['fall guys'],['among us'],['escape from tarkov','tarkov'],['terraria'],['stardew valley'],['hades'],['hollow knight','silksong'],['dead cells'],['balatro'],['vampire survivors'],['slay the spire'],['cult of the lamb'],['palworld'],['valheim'],['project zomboid'],['five nights at freddy','fnaf'],['poppy playtime'],['avatar'],['duna','dune'],['jurassic'],['velozes e furiosos'],['john wick'],['missao impossivel'],['james bond','007'],['exterminador do futuro','terminator'],['predador','predator'],['caca fantasmas','ghostbusters'],['piratas do caribe'],['transformers'],['godzilla','king kong'],['planeta dos macacos'],['the outer worlds'],['avowed'],['sea of thieves'],['state of decay'],['perfect dark'],['infamous'],['killzone'],['twisted metal'],['granblue'],['black desert'],['guild wars'],['runescape'],['eve online'],['new world'],['throne and liberty'],['wwe 2k'],['ufc'],['top spin'],['the crew'],['mafia the old country','mafia trilogy'],['l a noire','la noire'],['bully'],['lies of p'],['metaphor refantazio','metaphor'],['ps plus','playstation plus'],['game pass'],['steam deck'],['rog ally'],['the game awards','game awards'],['summer game fest'],['gamescom'],['tokyo game show'],['brasil game show'],['oscar'],['emmy']];
const REL_STOP=new Set('jogo jogos game games trailer trailers gameplay lancamento lancamentos estreia estreias chega chegam ganha ganham anuncia anunciam anunciado anunciada revela revelam revelado revelada mostra mostram novo nova novos novas data datas video videos atualizacao atualizacoes update updates versao versoes edicao edicoes remake remaster filme filmes serie series temporada temporadas episodio episodios final finais parte partes capitulo capitulos dlc expansao expansoes conteudo conteudos modo modos online gratis gratuito gratuita preco precos desconto descontos promocao promocoes venda vendas vende vendem recorde recordes sucesso fas desenvolvedor desenvolvedora desenvolvedores estudio estudios empresa empresas sony microsoft nintendo playstation xbox steam ps5 ps4 ps3 switch console consoles plataforma plataformas disponivel disponiveis confirmado confirmada confirma confirmam oficial oficiais oficialmente primeiro primeira primeiros primeiras segundo segunda terceiro terceira grande grandes maior maiores melhor melhores pior contra sobre entre depois antes agora ainda tambem muito muita muitos muitas mais menos pode podem podera sera serao foi foram esta estao tem tera terao como quando onde quem qual quais isso esse essa este esta aquele aquela seu sua seus suas dele dela deles delas para com sem por pelo pela pelos pelas uma uns umas que nao sim ja so ao aos nas nos em de do da dos das meu minha nosso nossa voce voces eles elas ele ela the of and to in on for with announces announced reveals revealed release date new first look version edition season episode movie film chapter expansion free price sale available confirmed official developer studio play player jogador jogadores personagem personagens historia historias mundo mundos mapa mapas missao missoes campanha campanhas multiplayer beta teste testes demo acesso antecipado early pre plus extra premium deluxe ultimate standard gold projeto projekt rockstar ubisoft activision blizzard bethesda capcom square enix bandai namco sega konami electronic arts warner disney netflix amazon hbo apple google valve epic riot bungie fromsoftware remedy insomniac obsidian playground coalition guerrilla naughty santa aberto aberta battle royale pessoa tempo real acao aventura terror rpg fps mmo anuncio anuncios relacionamento diretor diretora diretores produtor produtora roteiro elenco ator atriz atores dublagem legenda portugues brasil brasileiro brasileira criador criadora chefe executivo presidente fundador fundadora entrevista detalhes detalhe informacoes informacao novidade novidades semana mes ano anos dia dias hoje ontem amanha proximo proxima proximos proximas ultimo ultima ultimos ultimas volta voltar retorna retornam chegada chegadas saida saidas entrada entradas valor valores milhao milhoes bilhao bilhoes copia copias unidade unidades rare turn'.split(' '));
function relNorm(s){return ' '+String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()+' ';}
function relThemesIn(text){const t=relNorm(text);const out=[];REL_THEMES.forEach(function(aliases,i){if(aliases.some(function(al){return t.indexOf(' '+al+' ')!==-1;}))out.push(i);});return out;}
function relTokens(title){const raw=String(title||'');const colon=raw.indexOf(':');const headRaw=(colon>0&&colon<45)?raw.slice(0,colon):'';function toks(s){return relNorm(s).trim().split(' ').filter(function(t){return t.length>=3&&!/^[0-9]+$/.test(t)&&!REL_STOP.has(t);});}const caps=new Set();raw.split(/[^A-Za-zÀ-ÖØ-öø-ÿ0-9]+/).filter(Boolean).forEach(function(w){if(/^[A-ZÀ-ÖØ-Þ]/.test(w))caps.add(relNorm(w).trim());});return {set:new Set(toks(raw)),head:new Set(toks(headRaw)),caps:caps};}
function relNearDup(a,b){let shared=0;a.set.forEach(function(t){if(b.set.has(t))shared++;});return shared>=4&&shared/Math.min(a.set.size,b.set.size)>=0.7;}
function pickRelated(current,list,limit){limit=limit||3;const titleThemes=relThemesIn(current.title);const curThemes=titleThemes.length?titleThemes:relThemesIn((current.excerpt||'')+' '+(current.link||''));const curTok=relTokens(current.title);const scored=[];(list||[]).forEach(function(c,idx){if(!c||c.id===current.id)return;if(current.link&&c.link===current.link)return;if(relNorm(c.title)===relNorm(current.title))return;const cThemes=relThemesIn(c.title);const themeHits=cThemes.filter(function(t){return curThemes.indexOf(t)!==-1;}).length;const tok=relTokens(c.title);const shared=[];tok.set.forEach(function(t){if(curTok.set.has(t))shared.push(t);});const headShared=shared.filter(function(t){return curTok.head.has(t)&&tok.head.has(t);});const capShared=shared.filter(function(t){return t.length>=6&&curTok.caps.has(t)&&tok.caps.has(t);});const generic=shared.length>=2||headShared.length>=1||capShared.length>=1;let excerptHit=false;if(!themeHits&&!cThemes.length&&curThemes.length){excerptHit=relThemesIn((c.excerpt||'')+' '+(c.link||'')).some(function(t){return curThemes.indexOf(t)!==-1;});}const sameCat=!!(current.category&&c.category===current.category);let tier=4;if(themeHits)tier=0;else if(generic)tier=1;else if(excerptHit)tier=2;else if(sameCat)tier=3;scored.push({c:c,idx:idx,tier:tier,themeHits:themeHits,shared:shared.length,head:headShared.length,sameCat:sameCat?1:0,tok:tok});});scored.sort(function(x,y){return x.tier-y.tier||y.themeHits-x.themeHits||y.head-x.head||y.shared-x.shared||y.sameCat-x.sameCat||x.idx-y.idx;});const picked=[];[0,1].forEach(function(pass){scored.forEach(function(s){if(picked.length>=limit)return;if(picked.some(function(p){return p.c.id===s.c.id||(p.c.link&&p.c.link===s.c.link)||relNorm(p.c.title)===relNorm(s.c.title);}))return;if(pass===0&&(relNearDup(curTok,s.tok)||picked.some(function(p){return relNearDup(p.tok,s.tok);})))return;picked.push(s);});});return picked.map(function(s){return s.c;});}
function buildSharePage(a, fullEntry, related) {
  const esc = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  const title = a.title || "VEXGAME NEWS";
  const desc = (a.excerpt || "").trim() || "Notícia de games no VEXGAME NEWS.";
  const image = shareOgImage(a) + (shareOgImage(a).includes("?") ? "&v=20261231" : "?v=20261231");
  const pageUrl = `${SITE_URL}/noticia/${a.id}/`;
  const target = `${SITE_URL}/?noticia=${a.id}`;
  const t = esc(title), d = esc(desc), img = esc(image), twImg = esc(shareTwitterImage(a) + (shareTwitterImage(a).includes("?") ? "&v=20261231" : "?v=20261231"));
  const rawImg = /^https?:[/][/]/i.test(String(a.image || "")) ? esc(String(a.image).replace(/'/g, "%27")) : ""; // fallback: se o proxy weserv falhar, a capa troca para a URL original
  const coverSrc = a.id==11874 ? img : (img ? "https://images.weserv.nl/?url=" + encodeURIComponent(String(image).replace(/^https?:\/\//, "")) + "&w=1200&h=675&fit=cover&output=webp&q=72" : ""); const photonImg=esc(photonImage(a.image,1200));const localImg=esc(SITE_URL+'/og/'+a.id+'.jpg');const coverOnError=img?` onerror="var s=this.dataset.s||'0';if(s==='0'){this.dataset.s='1';this.src='${localImg}'}else if(s==='1'&&'${photonImg}'){this.dataset.s='2';this.src='${photonImg}'}else if(s!=='3'){this.dataset.s='3';this.src='${rawImg}'}else{this.onerror=null;this.style.display='none'}"` : "";
  const f = fullEntry || {};
  const exclusive = a.source === "VEXGAME NEWS";
  const dateBrt = new Date(a.published_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const NL = String.fromCharCode(10);
  // Links clicaveis no corpo: o texto ja vem escapado por esc() (sem HTML arbitrario);
  // aqui so viram <a> URLs http(s) e enderecos legiveis tipo steamdb.info/... bem formados.
  const linkify = (s) => s.replace(/(https?:[/][/][^<>"' ]+|(?:[a-z0-9-]+[.])+(?:com[.]br|com|net|org|info|io|gg|br)(?:[/][^<>"' ]*)?)/gi, (m) => { let url = m, suffix = ""; const entities = ["&quot;", "&#39;", "&lt;", "&gt;"]; let changed = true; while (changed) { changed = false; for (const e of entities) { if (url.endsWith(e)) { suffix = e + suffix; url = url.slice(0, -e.length); changed = true; } } if (url && ".,;:!?".includes(url.slice(-1))) { suffix = url.slice(-1) + suffix; url = url.slice(0, -1); changed = true; } if (url.endsWith(")") && !url.includes("(")) { suffix = ")" + suffix; url = url.slice(0, -1); changed = true; } } if (!url) return m; const href = /^https?:/i.test(url) ? url : "https://" + url; return '<a href="' + href + '" target="_blank" rel="noopener">' + url + "</a>" + suffix; });
  const paras = (txt) => String(txt || "").split(NL + NL).map((p) => p.trim()).filter(Boolean).map((p) => "<p>" + esc(p).split(NL).map(linkify).join("<br>") + "</p>").join("");
  const summaryHtml = f.summary ? "<p class=\"summary\"><strong>Resumo:</strong> " + esc(f.summary) + "</p>" : "";
  const keyHtml = Array.isArray(f.key_points) && f.key_points.length ? "<section class=\"keypoints\"><h2>Pontos principais</h2><ul>" + f.key_points.map((k) => "<li>" + esc(k) + "</li>").join("") + "</ul></section>" : "";
  const bodyTxt = exclusive ? String(f.body || desc || '').split(NL + NL).filter((p) => !/^\s*Fonte de origem:/i.test(p)).join(NL + NL).trim() : (f.body || desc || ''); const bodyHtml = bodyToHtml(bodyTxt, esc);
  const opinionHtml = f.vex_opinion ? "<section class=\"opinion\"><h2>🎙️ O que o Vex acha?</h2>" + paras(f.vex_opinion) + "</section>" : "";
  const origName = exclusive ? (((String(f.body || '').match(/Fonte de origem:\s*([^(.]+)/i) || [])[1] || '').trim() || originalSourceName(a.link)) : ''; const sourceHtml = a.link ? (exclusive ? (origName ? '<p class="source">Fonte original: <a href="' + esc(a.link) + '" target="_blank" rel="noopener">' + esc(origName) + '</a></p>' : '') : '<p class="source">Fonte: <a href="' + esc(a.link) + '" target="_blank" rel="noopener">' + esc(a.source || 'fonte original') + '</a></p>') : '';
  const badgesHtml = (a.category ? "<span class=\"badge\">" + esc(a.category) + "</span>" : "") + (exclusive ? "<span class=\"badge exclusive\">⭐ Exclusiva VEXGAME NEWS</span>" : "");
  const reviewedSealCss = exclusive ? '.reviewed-seal{display:inline-flex;align-items:center;gap:6px;max-width:100%;margin:0 0 12px;padding:5px 10px;border:1px solid #2ee66b;border-radius:999px;background:rgba(46,230,107,.13);color:#b9ffd2;font-size:13px;font-weight:700;line-height:1.3}@media(max-width:560px){.reviewed-seal{width:auto;justify-content:flex-start;text-align:left;font-size:13px;padding:9px 10px;border-radius:14px}}' : '';
  const rumorHtml = /rumor/i.test(a.title||'') ? '<p style="display:inline-block;background:#3a2a00;color:#ffd60a;border:1px solid #ffd60a;border-radius:999px;padding:6px 12px;font-size:13px;font-weight:700;margin:0 0 12px">⚠️ Rumor, ainda não confirmado oficialmente</p>' : ''; const updatedHtml = a.updated_at ? '<p style="color:#ffd60a;font-size:14px;margin:0 0 12px">🕐 Atualizado em ' + new Date(a.updated_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}) + ' (Brasília)</p>' : ''; const reviewedSealHtml = exclusive ? '<p class="reviewed-seal">✅ Matéria revisada</p>' : '';
  const relatedHtml = Array.isArray(related) && related.length ? "<section class=\"related\"><h2>Leia também</h2>" + related.map((r) => "<a class=\"rel\" href=\"" + SITE_URL + "/noticia/" + r.id + "/\">" + esc(r.title) + "</a>").join("") + "</section>" : "";
  const videoId = a.video_id || a.video || youtubeVideoId(a.link) || extractVideoId(a.image) || extractVideoId(f.body || ""); const videoHtml = videoId ? '<div class="vex-video" style="position:relative;width:100%;aspect-ratio:16/9;background:#000;border-radius:12px;overflow:hidden;margin:18px 0"><iframe src="https://www.youtube-nocookie.com/embed/' + videoId + '" title="Vídeo da matéria" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe></div>' : ""; const shareUrl = encodeURIComponent(pageUrl);
  const shareTitle = encodeURIComponent(title);
  const alsoHtml=(a.also_in&&a.also_in.length)?'<p class="also-in">Também em: '+a.also_in.map(x=>'<a href="'+esc(x.url||'#')+'" target="_blank" rel="noopener">'+esc(x.source||x.name||'Fonte')+'</a>').join(' · ')+'</p>':'';
const shareIcons={wa:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',fb:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>',x:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.451-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117l11.966 15.644Z"/></svg>',th:'<svg viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="18" text-anchor="middle" font-size="17" font-weight="700" fill="currentColor">@</text></svg>',tg:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></svg>',ig:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.5" fill="currentColor"/></svg>',cp:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>'};
const shareCleanHtml='<section class="share-clean share-pill-wrap"><style>.share-clean .share-pill{display:flex;align-items:center;gap:8px;background:#17141f;border:1px solid #2b2438;border-radius:999px;padding:6px 6px 6px 16px;min-height:56px;box-sizing:border-box}.share-clean .share-pill-label{font-size:15px;font-weight:800;color:#fff;white-space:nowrap;margin-right:auto}.share-clean .share-pill-wa{display:inline-flex;align-items:center;gap:7px;background:#25d366;color:#06281a;font-weight:800;font-size:14px;text-decoration:none;border-radius:999px;padding:10px 16px;min-height:44px;box-sizing:border-box}.share-clean .share-pill-more{display:inline-flex;align-items:center;gap:6px;background:#241d33;color:#fff;border:1px solid #3a2f52;border-radius:999px;padding:10px 16px;min-height:44px;font:inherit;font-size:14px;font-weight:800;cursor:pointer}.share-clean .share-more{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.share-clean .share-more[hidden]{display:none}.share-clean .share-more .share-net{display:inline-flex;flex-direction:row;align-items:center;gap:7px;width:auto;height:auto;border-radius:999px;padding:9px 13px;min-height:40px;font:inherit;font-size:13px;font-weight:800;color:#fff;text-decoration:none;background:#241d33;border:1px solid #3a2f52;cursor:pointer;box-sizing:border-box}.share-clean svg{width:16px;height:16px;flex:0 0 auto}.share-clean .share-more .share-net span{width:auto;height:auto;min-width:0;border-radius:0;background:transparent;display:inline;padding:0;margin:0;font-size:13px}.share-clean .share-more .net-facebook{background:#1877f2;border-color:#1877f2}.share-clean .share-more .net-x{background:#000;border-color:#555}.share-clean .share-more .net-threads{background:#000;border-color:#555}.share-clean .share-more .net-telegram{background:#229ed9;border-color:#229ed9}.share-clean .share-more .net-instagram{background:linear-gradient(45deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888);border-color:#dc2743}.share-clean .share-more .net-copiar{background:#7b2ff7;border-color:#7b2ff7}@media(max-width:560px){.share-clean .share-pill{gap:6px;padding-left:12px}.share-clean .share-pill-label{font-size:13px}.share-clean .share-pill-wa{padding:10px 12px;font-size:13px}.share-clean .share-pill-more{padding:10px 12px;font-size:13px}}</style><div class="share-pill"><span class="share-pill-label">📣 Compartilhar</span><a class="share-pill-wa" href="https://wa.me/?text='+shareTitle+'%20'+shareUrl+'" target="_blank" rel="noopener">'+shareIcons.wa+'<span>WhatsApp</span></a><button class="share-pill-more" type="button" aria-expanded="false" onclick="var m=this.closest(\'.share-pill-wrap\').querySelector(\'.share-more\');m.hidden=!m.hidden;this.setAttribute(\'aria-expanded\',String(!m.hidden));this.textContent=m.hidden?\'Mais ▾\':\'Menos ▴\'">Mais ▾</button></div><div class="share-more" hidden>'+[['https://www.facebook.com/sharer/sharer.php?u='+shareUrl,'Facebook',shareIcons.fb],['https://twitter.com/intent/tweet?text='+shareTitle+'&url='+shareUrl,'X',shareIcons.x],['https://www.threads.net/intent/post?text='+shareTitle+'%20'+shareUrl,'Threads',shareIcons.th],['https://t.me/share/url?url='+shareUrl+'&text='+shareTitle,'Telegram',shareIcons.tg]].map(n=>'<a class="share-net net-'+n[1].toLowerCase()+'" href="'+n[0]+'" target="_blank" rel="noopener">'+n[2]+'<span>'+n[1]+'</span></a>').join('')+'<button class="share-net net-instagram" type="button" title="Copiar link para colar no Instagram" onclick="navigator.clipboard&&navigator.clipboard.writeText(location.href);this.querySelector(\'span\').textContent=\'Link copiado\'">'+shareIcons.ig+'<span>Instagram</span></button><button class="share-net net-copiar" type="button" onclick="navigator.clipboard&&navigator.clipboard.writeText(location.href);this.querySelector(\'span\').textContent=\'Link copiado\'">'+shareIcons.cp+'<span>Copiar link</span></button></div></section>';
return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="max-image-preview:large">
<title>${t}: VEXGAME NEWS</title>
<meta name="description" content="${d}">
<link rel="canonical" href="${pageUrl}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="VEXGAME NEWS">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${d}">
<meta property="og:image" content="${img}">
<meta property="og:image:secure_url" content="${img}">
<meta property="og:image:type" content="image/${image.includes(".png") ? "png" : "jpeg"}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${t}">
<meta property="article:published_time" content="${esc(a.published_at || "")}">
<meta property="article:section" content="${esc(a.category || "Notícias")}">
<meta property="og:url" content="${pageUrl}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${t}">
<meta name="twitter:description" content="${d}">
<meta name="twitter:image" content="${twImg}">
<meta name="twitter:image:alt" content="${t}">
<script type="application/ld+json">${buildJsonLd(a, image, pageUrl)}</script>
<style>*{box-sizing:border-box}body{margin:0;background:#0b0b14;color:#f2f2f5;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}.top{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 18px;border-bottom:1px solid #23233a;background:#0b0b14}.logo{color:#fff;text-decoration:none;font-weight:900;letter-spacing:.5px;font-size:20px}.logo span{color:#ffd21f}.home{display:inline-flex;align-items:center;min-height:48px;padding:0 18px;border:1px solid #33334d;border-radius:12px;color:#fff;text-decoration:none;font-weight:700}main{max-width:760px;margin:0 auto;padding:20px 18px 8px}.badges{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}.badge{background:#1c1c2e;border:1px solid #33334d;border-radius:999px;padding:6px 12px;font-size:13px;font-weight:700}.badge.exclusive{background:#ffd21f;color:#191900;border-color:#ffd21f}${reviewedSealCss}.offers-wrap{overflow-x:auto;margin:18px 0}.share-clean svg{width:24px;height:24px;display:block;flex:none}.share-clean svg path{fill:currentColor}.share-net{color:#e8ecf3}.share-wa{color:#fff}.share-clean{margin:22px 0}.share-clean h3{font-size:12px;letter-spacing:.14em;color:#9aa3b2;margin:0 0 10px}.share-main{display:flex;gap:10px;flex-wrap:wrap}.share-wa{flex:1 1 220px;min-height:54px;display:flex;align-items:center;justify-content:center;gap:10px;background:linear-gradient(135deg,#25d366,#128c7e);color:#fff;font-weight:800;border-radius:14px;text-decoration:none;box-shadow:0 8px 24px rgba(37,211,102,.35)}.share-copy{min-height:54px;padding:0 18px;border-radius:14px;border:1px solid #2a2f3a;background:#141821;color:#e8ecf3;font-weight:700;cursor:pointer}.share-nets{display:flex;gap:14px;flex-wrap:wrap;margin-top:16px}.share-net{display:flex;flex-direction:column;align-items:center;gap:6px;min-width:56px;min-height:56px;background:none;border:0;color:#c7cedb;text-decoration:none;cursor:pointer;font-size:12px}.share-net span{width:52px;height:52px;border-radius:50%;background:#141821;border:1px solid #2a2f3a;display:flex;align-items:center;justify-content:center}.share-net svg,.share-wa svg,.share-copy svg{width:24px;height:24px;fill:currentColor}.also-in{color:#9aa3b2;font-size:14px}.also-in a{color:#ffd60a}@media(max-width:560px){.share-net span{width:50px;height:50px}.share-copy{flex:1}}.social-footer{color:#b8b8c8;font-size:14px;text-align:center;margin:28px 0 12px}.body-link{color:#ffd60a;text-decoration:underline;text-underline-offset:2px;word-break:break-all}.body-link:hover{color:#ffe66d}
.offers-table{width:100%;border-collapse:collapse;font-size:15px}.offers-table th{text-align:left;padding:10px 12px;background:rgba(255,45,45,.14);border-bottom:2px solid rgba(255,45,45,.5)}.offers-table td{padding:9px 12px;border-bottom:1px solid rgba(255,255,255,.09)}.offers-table tr:nth-child(even) td{background:rgba(255,255,255,.03)}.offers-price{white-space:nowrap;font-weight:800;color:#7dffab;text-align:right}.offers-table th:last-child{text-align:right}@media(max-width:560px){.offers-table{font-size:13.5px}.offers-table td,.offers-table th{padding:8px}}h1{font-size:clamp(28px,6vw,42px);line-height:1.12;margin:0 0 12px}.byline{color:#b9b9c9;margin:0 0 16px}.cover{width:100%;height:auto;aspect-ratio:1200/630;object-fit:cover;border-radius:14px;display:block;margin-bottom:20px}.summary{font-size:18px;line-height:1.6;background:#141424;border-left:4px solid #ffd21f;padding:14px 16px;border-radius:0 12px 12px 0}.keypoints,.opinion{background:#141424;border-radius:14px;padding:16px 20px;margin:20px 0}.keypoints li{margin:8px 0;line-height:1.6}.body p,.opinion p{font-size:17.5px;line-height:1.78;margin:0 0 18px}.body a,.opinion a,.source a{color:#ffd21f;overflow-wrap:anywhere}.actions{display:flex;flex-wrap:wrap;gap:12px;margin:26px 0}.btn{display:inline-flex;align-items:center;min-height:48px;padding:0 22px;border-radius:12px;background:#1c1c2e;color:#fff;text-decoration:none;font-weight:800}.btn.share{background:#25d366;color:#06281a}.related{margin:30px 0 10px}.rel{display:flex;align-items:center;min-height:48px;padding:14px 16px;margin:10px 0;background:#141424;border:1px solid #23233a;border-radius:12px;color:#fff;text-decoration:none;font-weight:700;line-height:1.4}footer{text-align:center;color:#8a8aa0;padding:28px 18px 40px}</style>
<!-- pagina de materia completa: sem redirect --><script async src="https://www.googletagmanager.com/gtag/js?id=G-BV07VTCQ5S"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-BV07VTCQ5S');</script>

</head>
<body>
<header class="top"><a class="logo" href="${SITE_URL}/">VEXGAME <span>NEWS</span></a><a class="home" href="${SITE_URL}/">🏠 Início</a></header>
<main><article>
<div class="badges">${badgesHtml}</div>
<h1>${t}</h1>
<p class="byline">Por <strong>Redação VEXGAME NEWS</strong> • ${dateBrt} (Brasília)</p>${reviewedSealHtml}${rumorHtml}${updatedHtml}
<img class="cover" src="${coverSrc}" fetchpriority="high" decoding="async" alt="${t}" width="1200" height="630"${coverOnError}>
${summaryHtml}
${keyHtml}
<div class="body">${bodyHtml}</div>
${videoHtml}
${opinionHtml}
${sourceHtml}
<p class="social-footer">📲 Receba as notícias do VEXGAME NEWS e compartilhe no WhatsApp e no Telegram.</p>${alsoHtml}${shareCleanHtml}<div class="actions"><a class="btn" href="../../">← Voltar para a home</a></div>
${relatedHtml}
</article></main>
<footer>VEXGAME NEWS, notícias de games, apresentadas por Vex.</footer>
</body>
</html>
`;
}

function capaLocalValida(buf){try{if(buf.length>24&&buf[0]===0x89&&buf[1]===0x50)return buf.readUInt32BE(16)>=600&&buf.readUInt32BE(20)>=300;let i=2;while(i+9<buf.length){if(buf[i]!==0xff){i++;continue;}const m=buf[i+1],len=buf.readUInt16BE(i+2);if(m>=0xc0&&m<=0xcf&&m!==0xc4&&m!==0xc8&&m!==0xcc)return buf.length>3000&&buf[0]===0xff&&buf[1]===0xd8&&buf.readUInt16BE(i+7)>=600&&buf.readUInt16BE(i+5)>=300;if(len<2)return false;i+=2+len;}}catch{}return false;}
  async function ensureOgImages(articles) { // REGRA (16/12/2026): capa conferida APARECENDO antes de publicar = copia local og/<id>.jpg valida (JPEG decodificavel, >=600x300) que card/Destaque/leitor/pagina exibem; URL da origem respondendo (ou 403 mantido) nao basta. Baixa a capa convertida (JPG 1200x630) e guarda no repo em og/<id>.jpg
  // pras prévias de Threads/Facebook/X/WhatsApp nunca dependerem de proxy.
  let done = 0;
  for (const a of [...articles].sort((x, y) => Number(y.source === "VEXGAME NEWS") - Number(x.source === "VEXGAME NEWS"))) {
    if (done >= 25) break;
    if (manualCover(a)) continue; // og manual já válido no repo (11042): nada a gerar nem apagar
    if (isBrandCover(a.image)) continue; // capa da marca NUNCA vira og/<id>.jpg (bug 10423/10424: vex-og copiado e travado)
    if (isGenericPortalCover(a.image)) continue; // logo genérico de portal NUNCA vira og/<id>.jpg (bug 11042)
    const file = join(ROOT, "og", `${a.id}.jpg`);
    if ((existsSync(file) && capaLocalValida(readFileSync(file))) || (existsSync(file.replace(/\.jpg$/, ".png")) && capaLocalValida(readFileSync(file.replace(/\.jpg$/, ".png"))))) continue;
    const url = shareOgImage(a);
    if (!url || url.includes("/og/")) continue;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(10000) }).catch(() => null);
      if (!res || !res.ok) { // weserv pode bloquear o host (ex.: Nintendo Life, 14/12/2026): baixa a original e hospeda aqui
        const raw = String(a.image || "");
        if (!/^https?:[/][/]/i.test(raw)) continue;
        const orig = raw.includes("images.weserv.nl") ? "https://" + (new URL(raw).searchParams.get("url") || "") : raw; let r2 = await fetch(photonImage(orig, 1200) || orig, { signal: AbortSignal.timeout(10000) }).catch(() => null); if (!r2 || !r2.ok) r2 = await fetch(orig, { signal: AbortSignal.timeout(10000) }).catch(() => null);
        if (!r2 || !r2.ok) continue;
        const buf2 = Buffer.from(await r2.arrayBuffer());
        if (!capaLocalValida(buf2)) continue;
        mkdirSync(join(ROOT, "og"), { recursive: true });
        writeFileSync(buf2[0] === 0x89 ? file.replace(/\.jpg$/, ".png") : file, buf2); done++; continue;
      }
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (!capaLocalValida(buf)) continue;
      mkdirSync(join(ROOT, "og"), { recursive: true });
      writeFileSync(buf[0] === 0x89 ? file.replace(/\.jpg$/, ".png") : file, buf);
      done++;
    } catch {}
  }
  if (done) console.log(`  Capas de prévia hospedadas: ${done} novas em og/`);
}
function writeSharePages(articles, full) {
  let created = 0, updated = 0, unchanged = 0;
  for (const a of articles) {
    if (!a || a.id == null || !a.title) continue;
    const dir = join(ROOT, "noticia", String(a.id));
    const file = join(dir, "index.html");
    const related = pickRelated(a, articles, 3); const html = buildSharePage(a, (full || {})[String(a.id)], related);
    let prev = null;
    try {
      if (existsSync(file)) prev = readFileSync(file, "utf-8");
    } catch { prev = null; }
    if (prev === html) { unchanged++; continue; }
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, html);
    if (prev === null) created++;
    else updated++;
  }
  return { created, updated, unchanged };
}

// ------------------------------------------------------------------ main
// ------------------------------------------------- Discord: postagem
// Pontuação do Destaque do Dia (mesma regra do index.html, portada para
// cá): peso da fonte + 25 por texto completo + 10 por capa + até 24 por
// temas grandes no título/resumo − até 14,4 pela idade.
const DISCORD_MAJOR = { 'VEXGAME NEWS': 35, 'IGN': 30, 'GameSpot': 30, 'Polygon': 30, 'IGN Brasil': 30,
  'Eurogamer': 20, 'GamesRadar+': 20, 'PC Gamer': 20, 'Kotaku': 20,
  'Rock Paper Shotgun': 20, 'Adrenaline': 20, 'MeuPS': 20, 'PSX Brasil': 20,
  'GameVicio': 20, 'Critical Hits': 20 };
const DISCORD_TOPICS = ['gta','lançamento','lançamentos','trailer','anúncio','anuncia','revela','exclusivo','the game awards','game awards','vaza','vazamento','remake','grátis','gratuito','expansão','dlc','star wars'];
function discordScore(a, bodyLen){
  const text = (a.title + ' ' + a.excerpt).toLowerCase();
  const hits = DISCORD_TOPICS.filter(k => text.includes(k)).length;
  const ageH = Math.max(0, (Date.now() - new Date(a.published_at).getTime()) / 3600000);
  return (DISCORD_MAJOR[a.source] || 10) + (bodyLen > 700 ? 25 : 0) + (a.image && !isBrandCover(a.image) ? 10 : 0)
    + Math.min(hits * 8, 24) - Math.min(ageH * 0.3, 14.4);
}
// Texto limpo para o Discord: o resumo às vezes traz entidades HTML como
// texto ("&eacute;") — decodeEntities não cobre as nomeadas com acento,
// então elas são tratadas aqui. Nada é inventado: só limpeza de exibição.
const DISCORD_NAMED_ENTITIES = { '&aacute;':'á','&eacute;':'é','&iacute;':'í','&oacute;':'ó','&uacute;':'ú','&agrave;':'à','&egrave;':'è','&igrave;':'ì','&ograve;':'ò','&ugrave;':'ù','&acirc;':'â','&ecirc;':'ê','&icirc;':'î','&ocirc;':'ô','&ucirc;':'û','&atilde;':'ã','&otilde;':'õ','&ccedil;':'ç','&ordm;':'º','&ordf;':'ª','&laquo;':'«','&raquo;':'»','&hellip;':'…','&mdash;':'—','&ndash;':'–' };
function discordText(s){
  let out = decodeEntities(String(s || ""));
  for (const [ent, ch] of Object.entries(DISCORD_NAMED_ENTITIES)) out = out.split(ent).join(ch);
  return out.replace(/\s+/g, " ").trim();
}
async function postToDiscord(article, { exclusive = false } = {}){
  const url = `${DISCORD_SITE_URL}/noticia/${article.id}/`;
  const title = discordText(article.title);
  const desc = discordText(article.excerpt).slice(0, 300);
  const payload = {
    content: exclusive ? `⭐ **EXCLUSIVO VEXGAME NEWS**\n📰 **${title}**` : `📰 **${title}**`,
    embeds: [{
      title,
      description: desc,
      url,
      color: 16766730,
      // Matéria forçada (exclusiva) sempre vai com imagem no embed: a
      // capa real dela; sem capa real, a imagem oficial do portal.
      image: article.image && !isBrandCover(article.image)
        ? { url: article.image }
        : (exclusive ? { url: `${DISCORD_SITE_URL}/vex-og.jpg` } : undefined),
      footer: exclusive ? { text: "⭐ EXCLUSIVO VEXGAME NEWS" } : undefined,
    }],
  };
  const res = await fetch(DISCORD_WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Discord HTTP ${res.status}`);
}
// Regra exata de postagem (não posta tudo — senão inunda o canal):
//   1. só matérias com capa e texto completo (>700), publicadas há no
//      máximo 6 h (pode esperar a vez sem esfriar);
//   2. só as que estão entre as 5 maiores do dia pela pontuação do Destaque;
//   3. piso de 70 pontos (só as bombásticas); no máximo 1 por rodada;
//   4. no máximo 1 por hora — mas bombástica de verdade (80+ pts) fura
//      o intervalo e entra na hora;
//   5. cada matéria é postada no máximo 1 vez (discord-posted.json).
// Exceção pedida pelo Wagner (12/12/2026): matéria do
// manual-articles.json com "discord_force": true posta na próxima
// rodada furando intervalo, idade, top 5 e piso de pontos — uma vez
// só (marcada em discord-posted.json como as outras) e com selo
// ⭐ EXCLUSIVO VEXGAME NEWS. Na rodada em que ela posta, nenhuma outra
// notícia posta junto (a cadência continua valendo para o resto).
// Uma falha de rede/webhook nunca derruba a rodada: registra e segue
// (a forçada não é marcada e tenta de novo na rodada seguinte).
async function postTopNewsToDiscord(newArticles, merged, full, { onlyForced = false } = {}){
  if (!DISCORD_WEBHOOK_URL) { console.log("  Discord: sem webhook configurado (DISCORD_WEBHOOK_NEWS_URL) — nada postado."); return; }
  let posted = [];
  let lastPostedAt = 0;
  const postedPath = join(ROOT, DISCORD_POSTED_FILE);
  if (existsSync(postedPath)) {
    try {
      const state = JSON.parse(readFileSync(postedPath, "utf8"));
      posted = state.posted || [];
      // last_posted_at é o campo novo; "updated" é o reserva (o arquivo só
      // era gravado quando algo era postado, então vale como última postagem).
      lastPostedAt = new Date(state.last_posted_at || state.updated || 0).getTime() || 0;
    } catch { posted = []; }
  }
  const postedSet = new Set(posted.map(String));
  // Forçadas primeiro: discord_force fura intervalo/idade/pontos.
  const forced = merged.filter((a) => a.discord_force === true && !postedSet.has(String(a.id)));
  if (forced.length) {
    let sentForced = 0;
    for (const article of forced) {
      try {
        await postToDiscord(article, { exclusive: true });
        posted.push(article.id);
        sentForced++;
        console.log(`  Discord: EXCLUSIVA postada (discord_force, furando o intervalo): "${article.title.slice(0, 70)}..."`);
      } catch (e) {
        console.log(`  Discord: FALHOU ao postar a exclusiva "${article.title.slice(0, 60)}...": ${e.message} (fica para a próxima rodada)`);
      }
      await sleep(500);
    }
    if (sentForced > 0) {
      const kept = [...new Set(posted.map(String))].slice(-DISCORD_POSTED_KEEP);
      writeFileSync(postedPath, JSON.stringify({ updated: new Date().toISOString(), last_posted_at: new Date().toISOString(), posted: kept }, null, 2) + "\n");
      console.log(`  Discord: ${sentForced} exclusiva(s) enviada(s); estado gravado em ${DISCORD_POSTED_FILE} (${kept.length} ids guardados).`);
    }
    return; // nesta rodada só a exclusiva — cadência do resto intacta
  }
  if (onlyForced) return; // rodada sem mudança de conteúdo: só a forçada interessava
  /* RESUMOS DO DIA (Wagner, 13/12/2026): DOIS posts por dia, 12h e 18h
     (Brasília), com as notícias mais top — e SÓ se forem top de verdade
     (exclusiva nossa ou 80+ pts). Sem notícia nesse nível, silêncio.
     Assim não floda e a galera recebe no almoço e no fim do dia. */
  const { day, hour } = brtParts();
  const slot = (hour >= 12 && hour < 15) ? "12h" : (hour >= 18 && hour < 21) ? "18h" : "";
  const slotKey = slot ? day + "-" + slot : "";
  let digestSlots = [];
  try { const st = JSON.parse(readFileSync(postedPath, "utf8")); digestSlots = st.digest_slots || (st.digest_day ? [st.digest_day + "-18h"] : []); } catch { /* sem estado */ }
  if (!slot || digestSlots.includes(slotKey)) {
    console.log(`  Discord: resumos às 12h e 18h (agora ${hour}h em Brasília${slot && digestSlots.includes(slotKey) ? ", já postado neste horário" : ""}) — nada postado.`);
    return;
  }
  const pool = merged.filter((a) => a.image && !isBrandCover(a.image) && full[String(a.id)] && full[String(a.id)].body && full[String(a.id)].body.length > 700
    && (Date.now() - new Date(a.published_at).getTime()) <= 24 * 3600000
    && !postedSet.has(String(a.id)));
  let top = pool.map((a) => ({ article: a, score: discordScore(a, full[String(a.id)].body.length) }))
    .filter((d) => d.article.source === "VEXGAME NEWS" || d.score >= 65)
    .sort((x, y) => (Number(y.article.source === "VEXGAME NEWS") - Number(x.article.source === "VEXGAME NEWS")) || (y.score - x.score) || (new Date(y.article.published_at) - new Date(x.article.published_at)))
    .slice(0, 30);
  if (!top.length) {
    console.log("  Discord: nenhuma notícia top de verdade hoje (exclusiva forte ou outro portal 65+ pts) — resumo não postado.");
    return;
  }
  /* REGRA NOVA do resumo (Wagner, 16/12/2026): máximo 3 matérias por resumo, um post só, sem floodar. Composição: 1 exclusiva nossa forte/recente elegível + 2 matérias top de OUTROS portais (no máximo 1 por portal de origem). Sem exclusiva elegível, até 3 de outros portais (1 por portal). Se faltar matéria boa, não encher linguiça: entra só o que for top de verdade; sem nada top, silêncio. Régua 65 (era 80+, raríssima): na pontuação existente, portal de 20 pts + texto completo 25 + capa 10 = 55, então 65 exige 2 temas fortes (71 antes do desconto de idade); IGN Brasil (30 pts) exige 1 tema forte (73); portal fora da lista (10 pts) exige 3 temas fortes (69). Matéria fraca/sem tema forte (55-63) continua fora. Exclusiva nossa: 35+25+10=70, elegível se forte/recente (65+). Link continua sendo a nossa página da matéria, com a fonte de outro portal nomeada no post (via <portal>), nunca link externo. */
  const DIGEST_MIN_SCORE = 65;
  const ownTop = top.find((d) => d.article.source === "VEXGAME NEWS" && d.score >= DIGEST_MIN_SCORE);
  const otherTop = [];
  const seenPortals = new Set();
  for (const d of top) {
    if (d.article.source === "VEXGAME NEWS" || d.score < DIGEST_MIN_SCORE) continue;
    const portal = d.article.source || "outro portal";
    if (seenPortals.has(portal)) continue;
    seenPortals.add(portal);
    otherTop.push(d);
    if (otherTop.length >= (ownTop ? 2 : 3)) break;
  }
  top = [...(ownTop ? [ownTop] : []), ...otherTop].slice(0, 3);
  if (!top.length) {
    console.log("  Discord: nenhuma notícia top de verdade hoje (exclusiva forte ou outro portal 65+ pts) — resumo não postado.");
    return;
  }
  console.log("  Discord: resumo " + slot + " montado (" + top.length + "/3): " + top.map((d) => d.article.source + " " + d.score.toFixed(1) + " pts - " + d.article.title.slice(0, 60)).join(" | "));
  const lines = top.map((d, i) => `${i + 1}. [${discordText(d.article.title)}](${DISCORD_SITE_URL}/noticia/${d.article.id}/)${d.article.source === "VEXGAME NEWS" ? " ⭐" : " — via " + discordText(d.article.source || "outro portal")}`);
  const payload = {
    content: slot === "12h" ? "📰 **RESUMO DO ALMOÇO — as notícias mais top**" : "📰 **RESUMO DA NOITE — as notícias mais top**",
    embeds: [{
      title: "⭐ As mais top de hoje no VEXGAME NEWS",
      description: lines.join("\n\n").slice(0, 3500),
      url: DISCORD_SITE_URL,
      color: 16766730,
      image: top[0].article.image ? { url: top[0].article.image } : undefined,
      footer: { text: "VEXGAME NEWS • resumos às 12h e 18h" },
    }],
  };
  try {
    const res = await fetch(DISCORD_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`Discord HTTP ${res.status}`);
    for (const d of top) posted.push(d.article.id);
    const kept = [...new Set(posted.map(String))].slice(-DISCORD_POSTED_KEEP);
    digestSlots.push(slotKey);
    writeFileSync(postedPath, JSON.stringify({ updated: new Date().toISOString(), last_posted_at: new Date().toISOString(), digest_slots: digestSlots.slice(-14), posted: kept }, null, 2) + "\n");
    console.log(`  Discord: RESUMO ${slot} postado com ${top.length} notícia(s) top.`);
  } catch (e) {
    console.log(`  Discord: FALHOU ao postar o resumo (${e.message}) — tenta de novo na próxima rodada.`);
  }
}


// ------------------------------------------------- Push: só notícia TOP
// Regra (Wagner, 12/12/2026; ajustes 13 e 14/12/2026): notificação no celular
// SÓ do que é top — exclusiva VEXGAME NEWS ou bombástica de outro portal
// (70+ pts). A régua antiga de 80 era quase inalcançável fora da IGN
// (portal de 20 pts + texto + capa + 2 temas = 79), então quase nunca
// chegava alerta de outro portal. Com 70, IGN precisa de 1 tema forte e
// portal de 20 pts precisa de 2 — continua seletivo, sem floodar.
// Regra nova (Wagner, 14/12/2026): máximo 4 notificações por dia
// NO TOTAL, somando exclusiva/bombástica + promoção top + jogo grátis,
// só notícia top, sem floodar. Exclusiva nossa tem prioridade (idade
// máx. 18 h, intervalo mínimo de 3 h), sem furar o teto de 4/dia;
// bombástica 70+ mantém intervalo de 4 h e idade máx. 6 h.
// Janela respeitosa 08h–21h pra todo mundo (nada de madrugada nem noite tarde).
// No máximo 1 disparo por rodada do robô: se houver mais de uma
// exclusiva na fila, a mais nova sai primeiro e as outras nas rodadas
// seguintes, espaçadas — sem rajada. Cada matéria dispara no máximo
// 1 vez (push-posted.json).
// Segredos só via ambiente (GitHub Secrets): ONESIGNAL_APP_ID (público)
// e ONESIGNAL_REST_API_KEY (secreta — nunca no código nem no chat).
// Sem segredos, registra e segue: o site e o Discord não são afetados.
const PUSH_MAX_PER_DAY = 4; // teto TOTAL do dia (sent_at compartilhado): exclusiva não fura
const PUSH_MIN_INTERVAL_MIN = 240; // bombástica de outro portal: intervalo mínimo de 4 h
const PUSH_EXCLUSIVE_MIN_INTERVAL_MIN = 180; // exclusiva nossa: intervalo mínimo de 3 h (espalhar as 4 vagas pelo dia)
const PUSH_BOMB_SCORE = 70;
const PUSH_EXCLUSIVE_MAX_AGE_H = 18; // exclusiva da noite espera a janela das 8h
const PUSH_BOMB_MAX_AGE_H = 6;
const PUSH_WINDOW = { start: 8, end: 21 }; // horas em America/Sao_Paulo
const PUSH_POSTED_FILE = "push-posted.json";
function brtParts(date = new Date()){
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false }).formatToParts(date);
  const get = (t) => parts.find((x) => x.type === t).value;
  return { day: `${get("year")}-${get("month")}-${get("day")}`, hour: parseInt(get("hour"), 10) % 24 };
}
// Push só depois da página /noticia/<id>/ responder HTTP 200 ao vivo (deploy do Pages leva 1-3 min).
// Sem 200 dentro do prazo, NÃO envia e NÃO marca em push-posted.json: a próxima rodada tenta de novo.
async function waitForLivePage(url, articleId){
  const timeoutMs = Number(process.env.PUSH_LIVE_TIMEOUT_MS || 8*60*1000);
  const intervalMs = Number(process.env.PUSH_LIVE_INTERVAL_MS || 15000);
  const deadline = Date.now() + timeoutMs;
  let attempt = 0;
  while (true) {
    attempt++;
    try {
      const r = await fetch(url + "?push-check=" + Date.now(), { headers: { "cache-control": "no-cache" }, redirect: "follow" });
      const body = await r.text();
      console.log("[push] checagem ao vivo " + attempt + ": GET " + url + " -> HTTP " + r.status);
      if (r.status === 200 && body.includes("/noticia/" + articleId + "/")) return true;
    } catch (e) { console.log("[push] checagem ao vivo " + attempt + " falhou: " + (e && e.message)); }
    if (Date.now() + intervalMs > deadline) return false;
    await new Promise((res) => setTimeout(res, intervalMs));
  }
}
async function sendPushTopNews(merged, full){
  const cleanSecret = (v) => (v || "").replace(/[\s\u200b-\u200d\ufeff]+/g, "").replace(/^["']+|["']+$/g, "");
  const appId = cleanSecret(process.env.ONESIGNAL_APP_ID);
  const apiKey = cleanSecret(process.env.ONESIGNAL_REST_API_KEY);
  if (!appId || !apiKey) { console.log("  Push: OneSignal não configurado (segredos ausentes) — nada disparado."); return; }
  const { day, hour } = brtParts();
  if (hour < PUSH_WINDOW.start || hour >= PUSH_WINDOW.end) {
    console.log(`  Push: fora da janela 08h–21h (agora ${hour}h em Brasília) — nada disparado.`);
    return;
  }
  let state = { posted: [], sent_at: [] };
  const statePath = join(ROOT, PUSH_POSTED_FILE);
  if (existsSync(statePath)) {
    try { state = { ...state, ...JSON.parse(readFileSync(statePath, "utf8")) }; } catch { /* estado ilegível: começa limpo */ }
  }
  const sentToday = (state.sent_at || []).filter((iso) => brtParts(new Date(iso)).day === day);
  const lastSent = (state.sent_at || []).map((iso) => new Date(iso).getTime()).sort((a, b) => b - a)[0] || 0;
  const postedSet = new Set((state.posted || []).map(String));
  const forced = merged.find((a) => a.push_force && !postedSet.has(String(a.id)));
  const candidates = (forced ? [forced] : merged)
    .filter((a) => !postedSet.has(String(a.id))
      && full[String(a.id)] && full[String(a.id)].body && full[String(a.id)].body.length > 700)
    .map((a) => ({ article: a, exclusive: a.source === "VEXGAME NEWS",
      score: discordScore(a, full[String(a.id)].body.length),
      ageH: (Date.now() - new Date(a.published_at).getTime()) / 3600000 }))
    .filter((d) => (d.exclusive || forced)
      ? d.ageH <= PUSH_EXCLUSIVE_MAX_AGE_H
      : (d.score >= PUSH_BOMB_SCORE && d.ageH <= PUSH_BOMB_MAX_AGE_H))
    /* Exclusiva primeiro, a mais nova na frente (a da manhã não espera
       atrás da fila da noite); as demais saem nas rodadas seguintes,
       1 por rodada. Bombástica ordena por pontuação. */
    .sort((x, y) => (Number(y.exclusive) - Number(x.exclusive))
      || (x.exclusive && y.exclusive
        ? (new Date(y.article.published_at) - new Date(x.article.published_at)) || (y.score - x.score)
        : y.score - x.score));
  if (!candidates.length) { console.log("  Push: nenhuma notícia top nova — nada disparado."); return; }
  const { article, exclusive, score } = candidates[0];
  /* Teto de 4/dia vale pra todo mundo (só push_force manual fura):
     exclusiva espera 3 h desde o último disparo; bombástica, 4 h. */
  if (!forced) {
    if (sentToday.length >= PUSH_MAX_PER_DAY) {
      console.log(`  Push: teto TOTAL de ${PUSH_MAX_PER_DAY}/dia já atingido (exclusiva/bombástica esperam) — nada disparado.`);
      return;
    }
    const minIntervalMin = exclusive ? PUSH_EXCLUSIVE_MIN_INTERVAL_MIN : PUSH_MIN_INTERVAL_MIN;
    if (Date.now() - lastSent < minIntervalMin * 60000) {
      console.log("  Push: intervalo mínimo de " + (minIntervalMin / 60) + " h desde o último disparo (" + (exclusive ? "exclusiva" : "bombástica") + " espera) — nada disparado.");
      return;
    }
  }
  const url = `${DISCORD_SITE_URL}/noticia/${article.id}/`;
  if (!(await waitForLivePage(url, article.id))) { console.log("[push] página ainda não respondeu 200 ao vivo; push adiado para a próxima rodada (sem marcar como enviado): " + url); return; }
  const payload = {
    app_id: appId,
    /* Segmento real do app (conferido no painel em 12/12/2026): o grupo
       de inscritos se chama "Total Users"; "Subscribed Users" vem vazio. */
    included_segments: ["Total Users"],
    target_channel: "push",
    headings: { pt: exclusive ? "⭐ Exclusivo VEXGAME NEWS" : "🔥 Notícia bombástica", en: "VEXGAME NEWS" },
    contents: { pt: discordText(article.title).slice(0, 140), en: discordText(article.title).slice(0, 140) },
    url,
    chrome_web_icon: `${DISCORD_SITE_URL}/icon-192-v3.png`,
    /* Sem foto grande: o teste de 14/12/2026 (notificação das 12:29,
       Nioh 4, com imagem grande) não chegou no celular do Wagner
       (Poco/HyperOS), igual ao de 12/12. Voltou para só ícone, que
       chegava (08:20 e 10:21). Não reativar imagem grande sem novo
       teste aprovado por ele. */
    
      
      
  };
  try {
    const res = await fetch("https://api.onesignal.com/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Key ${apiKey}` },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`OneSignal HTTP ${res.status}`);
    /* HTTP 200 com errors/id vazio = ninguém recebeu (ex.: 0 inscritos):
       não marca como enviado, tenta de novo na próxima rodada. */
    if (!data.id || (Array.isArray(data.errors) && data.errors.length)) {
      throw new Error(`OneSignal sem destinatários (${JSON.stringify(data.errors || "sem id").slice(0, 120)})`);
    }
    state.posted = [...new Set([...(state.posted || []).map(String), String(article.id)])].slice(-500);
    state.sent_at = [...(state.sent_at || []), new Date().toISOString()].slice(-50);
    writeFileSync(statePath, JSON.stringify(state, null, 2) + "\n");
    console.log(`  Push: disparado (${exclusive ? "exclusiva" : score.toFixed(1) + " pts"}): "${article.title.slice(0, 70)}..."`);
  } catch (e) {
    console.log(`  Push: FALHOU (${e.message}) — tenta de novo na próxima rodada.`);
  }
}


/* ===== 📺 Vídeos do canal VEXGAME NEWS (aba Vídeos do Vex + home) =====
   Resolve o ID do canal a partir do handle, lê o RSS oficial do YouTube
   e grava vex-canal.js com os vídeos mais recentes. Se falhar, mantém
   o arquivo anterior. Pedido do Wagner em 12/12/2026. */
async function updateChannelVideos(handle, file, varName, label, limit = 15) {
  try {
    const page = await fetch(`https://www.youtube.com/${handle}`, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!page.ok) throw new Error(`canal HTTP ${page.status}`);
    const html = await page.text();
    const m = html.match(/"channelId":"(UC[A-Za-z0-9_-]{22})"/) || html.match(/channel\/(UC[A-Za-z0-9_-]{22})/);
    if (!m) throw new Error("ID do canal não encontrado na página");
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${m[1]}`, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`RSS HTTP ${res.status}`);
    const xml = (await res.text()).replace(/<!\[CDATA\[/g, "").replace(/\]\]>/g, "");
    const items = [];
    for (const b of xml.match(/<entry>[\s\S]*?<\/entry>/gi) || []) {
      const videoId = tag(b, "yt:videoId");
      const title = stripHtml(tag(b, "title"));
      const pub = new Date(tag(b, "published") || tag(b, "updated") || "");
      if (!videoId || !title || Number.isNaN(pub.getTime())) continue;
      items.push({ video_id: videoId, title, published_at: pub.toISOString() });
    }
    if (!items.length) throw new Error("RSS sem vídeos");
    items.sort((a, b) => new Date(b.published_at) - new Date(a.published_at));
    const list = items.slice(0, limit);
    /* Canal parceiro tem 114 vídeos e o RSS só traz 15: completa com a
       página /videos e /shorts do canal (30 por página), com título,
       views, duração e data aproximada pelo "há X". Pedido do Wagner
       em 13/12/2026: mostrar mais vídeos do Nostalgia. */
    if (limit > list.length) {
      const seen = new Set(list.map(v => v.video_id));
      for (const [suffix, isShort] of [["videos", false], ["shorts", true]]) {
        try {
          const pg = await fetch(`https://www.youtube.com/${handle}/${suffix}`, {
            headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36", "Accept-Language": "pt-BR" },
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
          });
          if (!pg.ok) continue;
          const html = await pg.text();
          const m = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
          if (!m) continue;
          const data = JSON.parse(m[1]);
          const lockups = [];
          (function walk(o) {
            if (!o || typeof o !== "object") return;
            if (o.lockupViewModel) lockups.push(o.lockupViewModel);
            for (const v of Object.values(o)) walk(v);
          })(data);
          for (const l of lockups) {
            if (list.length >= limit) break;
            const id = l.contentId;
            if (!id || seen.has(id)) continue;
            const meta = l.metadata?.lockupMetadataViewModel;
            const title = meta?.title?.content;
            if (!title) continue;
            const parts = meta?.metadata?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts || [];
            const views = parts.find(x => /visualiza/.test(x.accessibilityLabel || ""))?.accessibilityLabel;
            const ago = parts.map(x => x.text?.content || "").find(t => /^há /.test(t)) || "";
            const num = parseInt((ago.match(/\d+/) || ["30"])[0], 10);
            const days = /hora/.test(ago) ? 0 : /dia/.test(ago) ? num : /semana/.test(ago) ? num * 7 : /mês|meses/.test(ago) ? num * 30 : /ano/.test(ago) ? num * 365 : 30;
            const badge = JSON.stringify(l.contentImage || "").match(/"text":"([\d:]+)"/);
            list.push({ video_id: id, title, published_at: new Date(Date.now() - days * 864e5).toISOString(), shorts: isShort, ...(views ? { views } : {}), ...(badge ? { duration: badge[1] } : {}) });
            seen.add(id);
          }
        } catch { /* segue com o que tem */ }
      }
      list.sort((a, b) => new Date(b.published_at) - new Date(a.published_at));
    }
    /* Separa horizontal de vertical (Shorts) — pedido do Wagner em
       12/12/2026. O RSS não diz o formato: /shorts/<id> responde 200 se
       for Short e redireciona se for horizontal. Já conhecidos vêm do
       vex-canal.js anterior, sem reconsultar. */
    let known = {};
    try {
      const prev = readFileSync(join(ROOT, file), "utf8");
      for (const v of JSON.parse(prev.split(`window.${varName} = `)[1].replace(/;\s*$/, "")))
        if (typeof v.shorts === "boolean") known[v.video_id] = v.shorts;
    } catch { /* primeira vez */ }
    for (const v of list) {
      if (/#shorts/i.test(v.title)) { v.shorts = true; continue; }
      if (v.video_id in known) { v.shorts = known[v.video_id]; continue; }
      try {
        const r = await fetch(`https://www.youtube.com/shorts/${v.video_id}`, {
          method: "HEAD", redirect: "manual",
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36" },
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        });
        v.shorts = r.status === 200;
      } catch { v.shorts = false; }
    }
    /* Views e duração reais (modelo aprovado pelo Wagner em 13/12/2026):
       páginas /videos e /shorts do canal trazem badge de duração e
       "N visualizações" por vídeo. Falhou, segue sem os números. */
    for (const suffix of ["videos", "shorts"]) {
      try {
        const pg = await fetch(`https://www.youtube.com/${handle}/${suffix}`, {
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36", "Accept-Language": "pt-BR" },
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        });
        if (!pg.ok) continue;
        const pageHtml = await pg.text();
        for (const v of list) {
          const i = pageHtml.indexOf(`/vi/${v.video_id}/`);
          if (i < 0) continue;
          const seg = pageHtml.slice(i, i + 14000);
          const dur = seg.match(/thumbnailBadgeViewModel":\{"text":"([\d:]+)"/);
          if (dur && !v.duration) v.duration = dur[1];
          const views = seg.match(/"accessibilityLabel":"([^"]*visualiza[^"]*)"/);
          if (views && !v.views) v.views = views[1];
        }
      } catch { /* sem números nesta rodada */ }
    }
    if (!DRY_RUN) {
      writeFileSync(join(ROOT, file),
        `// Vídeos do canal ${label} no YouTube — atualizado automaticamente pelo robô de notícias.\n` +
        `window.${varName} = ${JSON.stringify(list)};\n`);
    }
    console.log(`  Canal ${label}: ${list.length} vídeos em ${file} (mais novo: "${list[0].title.slice(0, 60)}")`);
  } catch (e) {
    console.log(`  Canal ${label}: FALHOU (${e.message}) — mantém ${file} anterior.`);
  }
}

async function main() {
  console.log(`== VEXGAME NEWS — atualização automática (${new Date().toISOString()}) ==`);

  // 1. Notícias que já estão no site (para não retraduzir nem duplicar).
  let existing = [];
  let existingFull = {};
  const articlesJsonPath = join(existingDir, "articles.json");
  const fullPath = join(existingDir, "full-articles.js");
  if (existsSync(articlesJsonPath)) {
    try {
      existing = JSON.parse(readFileSync(articlesJsonPath, "utf8"));
    } catch { existing = []; }
  }
  if (existsSync(fullPath)) {
    const m = readFileSync(fullPath, "utf8").match(/window\.VEX_FULL\s*=\s*(\{[\s\S]*\});?\s*$/);
    if (m) { try { existingFull = JSON.parse(m[1]); } catch { existingFull = {}; } }
  }
  // Vídeos atuais da aba "Gameplay & Trailers" (videos.js, formato VEX_VIDEOS).
  let existingVideos = [];
  const videosPath = join(existingDir, "videos.js");
  if (existsSync(videosPath)) {
    const m = readFileSync(videosPath, "utf8").match(/window\.VEX_VIDEOS\s*=\s*(\[[\s\S]*\]);?\s*$/);
    if (m) { try { existingVideos = JSON.parse(m[1]); } catch { existingVideos = []; } }
  }
  // Matérias próprias do VEXGAME NEWS (manual-articles.json na raiz):
  // escritas pela Muse em PT-BR a partir de portais gringos, com resumo
  // próprio e fonte de origem creditada no texto e no link. Entram na
  // lista final com texto completo e nunca são retraduzidas.
  let manualArticles = [];
  const manualPath = join(ROOT, "manual-articles.json");
  if (existsSync(manualPath)) {
    try {
      const rawManual = readFileSync(manualPath, "utf8"); let parsed; try { parsed = JSON.parse(rawManual); } catch (e1) { let out = "", inS = false, esc = false; for (const ch of rawManual) { if (inS && !esc && ch === "\n") { out += "\\n"; continue; } if (inS && !esc && ch === "\r") continue; if (inS && !esc && ch === "\t") { out += "\\t"; continue; } out += ch; if (esc) esc = false; else if (ch === "\\") esc = inS; else if (ch === '"') inS = !inS; } let fixed = out.trim(); if (fixed.startsWith("{")) fixed = "[" + fixed; fixed = fixed.replace(/}\s*\n\s*\{/g, "},\n{"); if (!fixed.endsWith("]")) fixed += "]"; parsed = JSON.parse(fixed); console.warn("[manual] manual-articles.json reparado e regravado: " + e1.message); writeFileSync(manualPath, JSON.stringify(parsed, null, 2) + "\n"); }
      if (Array.isArray(parsed)) manualArticles = parsed.filter((a) => a && a.id && a.title);
    } catch (e) { console.error("[manual] manual-articles.json ilegível, matérias manuais fora desta rodada: " + e.message); manualArticles = []; }
  }
  const manualById = new Map(manualArticles.map((a) => [String(a.id), a]));
  // Na lista de artigos vão só os campos do card; corpo/resumo/pontos
  // vivem no full-articles.js (montado a partir do manualById).
  manualArticles = manualArticles.map(({ body, summary, key_points, vex_opinion, gallery, ...card }) => card);
  const seenLinks = new Set(existing.map((a) => normalizeLink(a.link)));
  // Link agrupado em also_in tambem ja foi visto: sem isto a fonte agrupada
  // volta pelo feed com id novo (ANANTA GameVicio: agrupada na 11897 e
  // reentrou como 11913 em 02/01/2027).
  for (const a of existing) for (const x of a.also_in || []) if (x?.url) seenLinks.add(normalizeLink(x.url));
  for (const a of manualArticles) seenLinks.add(normalizeLink(a.link));
  let maxId = existing.reduce((m, a) => Math.max(m, a.id || 0), 0);
  maxId = manualArticles.reduce((m, a) => Math.max(m, a.id || 0), maxId);
  // Foto do conteúdo ANTES do reparo/backfill: sem ela, a comparação de
  // "sem mudanças" no final compararia a lista já alterada com ela mesma
  // e as capas corrigidas nunca seriam gravadas.
  const existingBefore = JSON.stringify(existing);
  console.log(`Existentes no site: ${existing.length} matérias (maior id: ${maxId})`);
  // Anti-spam cassino/apostas: tira da publicação o que já entrou (home,
  // letreiro, página gerada, og e texto completo). A foto existingBefore
  // acima garante que a remoção seja gravada nesta rodada.
  const spamExisting = existing.filter((a) => isGamblingSpam(a));
  const blockedRemoved = existing.filter((a) => isBlockedAggregated(a) && !manualById.has(String(a.id)));
  const genericRemoved = existing.filter((a) => isGenericListicle(a) && !manualById.has(String(a.id)));
    const topicDupRemoved = existing.filter((a) => !genericRemoved.includes(a) && duplicatesExclusiveTopic(a, existing, manualById));
    if (topicDupRemoved.length) console.log('Duplicada de exclusiva recente removida: ' + topicDupRemoved.map((a) => a.id + ' ' + a.title).join(' | '));
  { const score=(x)=>{const f=existingFull[x.id]||{};return (manualById.has(String(x.id))?1e9:0)+ String(f.body||'').length+String(x.excerpt||'').length;}; const sorted=[...existing].sort((x,y)=>score(y)-score(x)); const removedIds=new Set(); for(const keep of sorted){ if(removedIds.has(keep.id)||isBlockedAggregated(keep))continue; for(const dup of existing){ if(String(dup.id)===String(keep.id)||removedIds.has(dup.id)||manualById.has(String(dup.id)))continue; if(sameAggregatedTopic(keep,dup)){addAlsoIn(keep,dup);removedIds.add(dup.id);} } } if(removedIds.size){ existing=existing.filter(x=>!removedIds.has(x.id)); for(const id of removedIds){ delete existingFull[id]; if(!DRY_RUN){ try{rmSync(join(ROOT,'noticia',String(id)),{recursive:true,force:true});}catch{} try{rmSync(join(ROOT,'og',id+'.jpg'),{force:true});}catch{} } } console.log('Tema repetido agrupado: '+removedIds.size+' duplicadas removidas: '+[...removedIds].join(',')); } }
    existing = existing.filter((a) => !topicDupRemoved.includes(a)); for (const a of topicDupRemoved) { delete existingFull[String(a.id)]; if (!DRY_RUN) rmSync(join(ROOT, 'noticia', String(a.id)), { recursive: true, force: true }); }
  if (genericRemoved.length) console.log(`Listas genericas removidas (Filmes/Series/Animes): ${genericRemoved.length} - ` + genericRemoved.map((a) => a.title).join(' | '));
  existing = existing.filter((a) => !genericRemoved.includes(a)); for (const a of genericRemoved) { delete existingFull[String(a.id)]; if (!DRY_RUN) rmSync(join(ROOT, 'noticia', String(a.id)), { recursive: true, force: true }); }
  if (blockedRemoved.length) {
    existing = existing.filter((a) => !blockedRemoved.includes(a));
    for (const a of blockedRemoved) {
      delete existingFull[String(a.id)];
      if (!DRY_RUN) {
        rmSync(join(ROOT, "noticia", String(a.id)), { recursive: true, force: true });
        rmSync(join(ROOT, "og", a.id + ".jpg"), { force: true });
        const redir = BLOCKED_AGGREGATED.find((b) => Number(b.id) === Number(a.id))?.redirectTo;
        if (redir) {
          const dir = join(ROOT, "noticia", String(a.id));
          mkdirSync(dir, { recursive: true });
          writeFileSync(join(dir, "index.html"), "<!DOCTYPE html><html><head><title>" + String(a.title || "").replace(/</g, "&lt;") + "</title></head><body><script>location.replace('https://vexgamenews.com.br/noticia/" + redir + "/');</script></body></html>\n");
        }
      }
    }
    console.log("  Materia agregada bloqueada removida: " + blockedRemoved.map((a) => a.id).join(", "));
  }
  if (spamExisting.length) {
    existing = existing.filter((a) => !isGamblingSpam(a));
    for (const a of spamExisting) {
      delete existingFull[String(a.id)];
      if (!DRY_RUN) {
        rmSync(join(ROOT, "noticia", String(a.id)), { recursive: true, force: true });
        rmSync(join(ROOT, "og", `${a.id}.jpg`), { force: true });
      }
    }
    console.log(`  Anti-spam cassino/apostas: ${spamExisting.length} item(ns) já publicado(s) removido(s): ${spamExisting.map((a) => a.id).join(", ")}`);
  }

  // 2. Baixar os feeds — só brasileiros (gringos removidos em 09/12/2026).
  const stats = {};
  let fresh = [];
  const allFeeds = BR_FEEDS.map((f) => ({ ...f, br: true }));
  for (const feed of allFeeds) {
    try {
      const res = await fetch(feed.url, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; VEXGAME-NEWS/1.0; +https://fluxosonorooficial.github.io/VEXE-NEWS/)" },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const xml = await res.text();
      if (!/<item>/i.test(xml)) throw new Error("resposta não é RSS (possível bloqueio anti-robô)");
      const items = parseFeed(xml, feed.source, { br: feed.br, filter: feed.filter });
      stats[feed.source] = { ok: true, items: items.length, br: feed.br };
      fresh.push(...items);
      console.log(`  ${feed.source}${feed.br ? " (BR)" : ""}: ${items.length} itens`);
    } catch (e) {
      stats[feed.source] = { ok: false, error: String(e.message || e), br: feed.br };
      console.log(`  ${feed.source}${feed.br ? " (BR)" : ""}: FALHOU — ${e.message}`);
    }
  }
  // 2b. Caça — Google Notícias PT-BR (6 buscas, best-effort com skip seguro).
  // Item sem link real resolvido fica fora da rodada (nunca com link do Google).
  const gnItems = await fetchGoogleNewsSearches(existing, fresh, stats);
  fresh.push(...gnItems);
  // 2c. Caça — Reddit BR (1x por hora, não a cada 5 min).
  // O Reddit limita robô sem login (429) — buscar 10 subreddits a cada 5 min
  // é pedir bloqueio. Na janela de 1x/hora são ~10 req/hora. Se o Reddit
  // responder 429/404, o feed só é pulado nesta rodada (mesmo padrão dos
  // outros feeds: log FALHOU e segue — o site não depende do Reddit).
  if (new Date().getMinutes() < REDDIT_WINDOW_MINUTES) {
    for (const feed of REDDIT_BR_FEEDS) {
      try {
        const res = await fetch(`https://www.reddit.com/r/${feed.subreddit}/.rss`, {
          headers: {
            "User-Agent": REDDIT_UA,
            Accept: "application/atom+xml,application/xml;q=0.9,*/*;q=0.8",
          },
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const xml = await res.text();
        if (!/<entry>/i.test(xml)) throw new Error("resposta não é Atom (possível bloqueio anti-robô)");
        const items = parseRedditFeed(xml, feed);
        stats[feed.source] = { ok: true, items: items.length, br: true, reddit: true };
        fresh.push(...items);
        console.log(`  ${feed.source} (Reddit BR): ${items.length} itens após o filtro`);
      } catch (e) {
        stats[feed.source] = { ok: false, error: String(e.message || e), br: true, reddit: true };
        console.log(`  ${feed.source} (Reddit BR): FALHOU — ${e.message}`);
      }
      await sleep(REDDIT_DELAY_MS);
    }
  } else {
    console.log(`  Reddit BR: fora da janela horária (só roda quando o minuto < ${REDDIT_WINDOW_MINUTES})`);
  }
  // 2d. Caça — YouTube BR (Opção A: gera videos.js, zero mudança no index.html).
  const { built: newVideos, ytStats } = await collectYoutubeVideos(existingVideos);
  Object.assign(stats, ytStats);
  if (fresh.length === 0 && newVideos.length === 0) {
    console.log("ERRO: nenhum feed respondeu. Nada foi alterado.");
    process.exit(1);
  }

  // 3. Deduplicar por link e separar as novas.
  const byLink = new Map();
  for (const item of fresh) if (!byLink.has(item.link)) byLink.set(item.link, item);
  const news = [...byLink.values()]
    .filter((i) => !seenLinks.has(i.link))
    .sort((a, b) => new Date(b.published_at) - new Date(a.published_at));
  console.log(`Itens únicos nos feeds: ${byLink.size} | novos (ainda não no site): ${news.length}`);

  // 3b. Mapa link -> capa do RSS (já normalizada, com proxy quando preciso).
  // Serve para as matérias novas e para o backfill das antigas sem capa.
  const rssImageByLink = new Map();
  for (const item of byLink.values()) {
    const img = normalizeImageUrl(item.image, item.link);
    if (img) rssImageByLink.set(item.link, img);
  }
  // Mapa link -> HTML cru do RSS. Nas fontes BR, o corpo em português
  // pode vir daqui sem abrir a página original (Adrenaline, Canaltech
  // e Flow Games já trazem o texto no feed).
  const rssBodyByLink = new Map();
  for (const item of byLink.values()) {
    if (item.source_br && item.rawHtml) rssBodyByLink.set(item.link, item.rawHtml);
  }
  const imageBudget = { startedAt: Date.now(), spent: 0 };
  function imageBudgetLeft() {
    return Date.now() - imageBudget.startedAt < IMAGE_FETCH_BUDGET_MS;
  }
  const imgStats = { newDirect: 0, newWeserv: 0, newOg: 0, newMissing: 0, newBrand: 0, backfilled: 0, backfillWeserv: 0, backfillFailed: 0, repaired: 0 };
  async function resolveImage(item) {
    const key = normalizeLink(item.link);
    const brand = () => brandCoverUrl(item.title, categorize(item.title, item.excerpt || "", item.source, item.link), item.source);
    // 1º: imagem do RSS (media/enclosure/img do corpo/miniatura YouTube).
    const rssImg = rssImageByLink.get(key) || normalizeImageUrl(item.image, item.link);
    // Miniatura de vídeo embutido no corpo NÃO é a capa da matéria
    // (11139: sorteio Feliz 2027 com capa "Order Automatica" do vídeo):
    // segura como último recurso e tenta página/WP/Microlink antes.
    const rssIsYtThumb = rssImg && rssImg.includes("i.ytimg.com/vi/");
    if (rssImg && !rssIsYtThumb) {
      const v = await verifyCoverCandidate(rssImg);
      if (v) return { img: v, viaOg: false, via: "rss" };
    }
    // 2º–4º: página, API WordPress e Microlink (nesta ordem, com orçamento).
    const layers = [
      ["pagina", () => fetchPageImageCandidates(item.link)],
      ["wordpress", () => fetchWpImageCandidates(item.link)],
      ["microlink", () => fetchMicrolinkImageCandidates(item.link)],
    ];
    for (const [via, fn] of layers) {
      if (!imageBudgetLeft()) break;
      const img = await pickCoverCandidate(await fn(), item.link);
      if (img) return { img, viaOg: via === "pagina", via };
    }
    if (rssIsYtThumb) {
      const v = await verifyCoverCandidate(rssImg);
      if (v) return { img: v, viaOg: false, via: "rss-video" };
    }
    // 5º: capa da marca — nenhuma matéria entra sem capa; o backfill
    // continua tentando a capa real nas próximas rodadas.
    return { img: brand(), viaOg: false, via: "marca" };
  }
  function tallyNewImage(img, viaOg) {
    if (!img) { imgStats.newMissing++; return; }
    if (isBrandCover(img)) { imgStats.newBrand++; return; }
    if (viaOg) imgStats.newOg++;
    if (img.includes("images.weserv.nl")) imgStats.newWeserv++;
    else imgStats.newDirect++;
  }

  // 4. Matérias novas — SÓ BR (v6: sem fonte gringa, sem tradução de novas).
  // Sub-tetos: a caça (Google/Reddit) não pode expulsar os feeds diretos
  // do limite de 12/rodada; o Reddit tem teto próprio de 4 e o Google de 6.
  const brNews = news.filter((i) => i.source_br).sort((a, b) => new Date(b.published_at) - new Date(a.published_at));
  const gnNews = brNews.filter((i) => i.google_news);
  const redditNews = brNews.filter((i) => i.source && i.source.startsWith("Reddit"));
  const directBrNews = brNews.filter((i) => !i.google_news && !(i.source && i.source.startsWith("Reddit")));
  // Etapa 2: seleção das novas agregadas com teto por fonte (ver constantes).
  // Vale para todos os canais agregados (feed direto, Google Notícias e Reddit),
  // contando pela fonte da matéria. Matéria própria/manual não passa por aqui
  // (toAddOwn/manual seguem sem teto) e nada já publicado é removido.
  const brCandidates = [...directBrNews, ...gnNews.slice(0, GN_MAX_NEW_PER_RUN), ...redditNews.slice(0, REDDIT_BR_MAX_NEW_PER_RUN)]
    .sort((a, b) => new Date(b.published_at) - new Date(a.published_at));
  const aggregatedExisting = existing.filter((a) => !manualById.has(a.id) && a.source !== "VEXGAME NEWS");
  const existingBySource = {};
  for (const a of aggregatedExisting) {
    const src = a.source || "sem fonte";
    existingBySource[src] = (existingBySource[src] || 0) + 1;
  }
  const sourceAllowance = (source) => {
    const share = aggregatedExisting.length ? (existingBySource[source] || 0) / aggregatedExisting.length : 0;
    return share >= SOURCE_SHARE_CAP ? MAX_BR_NEW_PER_SOURCE_OVER_CAP_PER_RUN : MAX_BR_NEW_PER_SOURCE_PER_RUN;
  };
  const acceptedBySource = {};
  const heldBySource = {};
  const toAddBr = [];
  for (const item of brCandidates) {
    const source = item.source || "sem fonte";
    if ((acceptedBySource[source] || 0) >= sourceAllowance(source)) {
      heldBySource[source] = (heldBySource[source] || 0) + 1;
      continue;
    }
    if (toAddBr.length >= MAX_BR_NEW_PER_RUN) continue;
    acceptedBySource[source] = (acceptedBySource[source] || 0) + 1;
    toAddBr.push(item);
  }
  const fmtBySource = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]).map(([src, n]) => `${src} ${n}`).join(" | ") || "nenhuma";
  console.log(`  Teto por fonte: base agregada ${aggregatedExisting.length} (${fmtBySource(existingBySource)}); teto ${(SOURCE_SHARE_CAP * 100).toFixed(0)}% -> máx. ${MAX_BR_NEW_PER_SOURCE_PER_RUN}/rodada por fonte, ${MAX_BR_NEW_PER_SOURCE_OVER_CAP_PER_RUN} se já acima do teto.`);
  console.log(`  Novas agregadas aceitas por fonte: ${fmtBySource(acceptedBySource)}; seguradas pelo teto nesta rodada: ${fmtBySource(heldBySource)}.`);
  const translated = [];
  let brCount = 0, gnCount = 0, redditCount = 0;
  // 4a. Brasileiras: título e resumo já estão em português — entram como
  // estão, com source_br=true. Sem chamada de tradução, sem cota gasta.
  // Rumor de fórum nunca vira fato: item com rumor:true sai com "Rumor: ".
  for (const item of toAddBr) {
    const titleFinal = item.rumor ? `Rumor: ${item.title}` : item.title;
    const origin = item.google_news ? "Google Notícias" : item.source && item.source.startsWith("Reddit") ? "Reddit BR" : "BR";
    console.log(`  BR (sem tradução, ${origin}): "${titleFinal.slice(0, 70)}..."`);
    const { img: coverImg, viaOg, via: coverVia } = await resolveImage(item);
    tallyNewImage(coverImg, viaOg);
    brCount++;
    if (item.google_news) gnCount++;
    if (item.source && item.source.startsWith("Reddit")) redditCount++;
    translated.push({
      id: ++maxId,
      title: titleFinal,
      excerpt: item.excerpt || GENERIC_SUMMARY,
      source: item.source,
      source_br: true,
      category: categorize(titleFinal, item.excerpt, item.source, item.link),
      published_at: item.published_at,
      link: item.link,
      image: coverImg || null,
      has_body: false,
      video_id: item.video_id || youtubeVideoId(item.link) || extractVideoId(item.image) || undefined, has_summary: true,
    });
    console.log(`    -> OK (BR): "${titleFinal.slice(0, 70)}..." | capa: ${coverVia}`);
  }
  if (brNews.length > MAX_BR_NEW_PER_RUN) {
    console.log(`  (${brNews.length - MAX_BR_NEW_PER_RUN} matérias BR novas ficaram para a próxima rodada — limite de ${MAX_BR_NEW_PER_RUN}/rodada)`);
  }
  if (gnNews.length > GN_MAX_NEW_PER_RUN) {
    console.log(`  (${gnNews.length - GN_MAX_NEW_PER_RUN} itens do Google Notícias ficaram para a próxima rodada — sub-teto de ${GN_MAX_NEW_PER_RUN}/rodada)`);
  }
  if (redditNews.length > REDDIT_BR_MAX_NEW_PER_RUN) {
    console.log(`  (${redditNews.length - REDDIT_BR_MAX_NEW_PER_RUN} itens do Reddit BR ficaram para a próxima rodada — sub-teto de ${REDDIT_BR_MAX_NEW_PER_RUN}/rodada)`);
  }
  // Ordem final das novas: mais recentes primeiro (o merge depois ordena
  // por data mesmo; o texto completo usa a fila BR-primeiro/mas novas
  // primeiro, definida na seção 4c).
  translated.sort((a, b) => new Date(b.published_at) - new Date(a.published_at));

  // 4b. Reparar e preencher capas das matérias que já estavam no site.
  // Reparar (sem buscar nada, só reescrever a URL): capa direta de Kotaku
  // ou GameSpot vira weserv — é o caso do herói "Stranger Than Heaven"
  // (id 1222), que tinha a URL direta e aparecia em branco no navegador.
  // Embed de vídeo vira a capa do vídeo; capa que não é imagem (ex.:
  // URL de página HTML) é limpa para o backfill tentar RSS/og:image
  // nesta mesma rodada — nunca fica URL quebrada guardada.
  for (const a of existing) {
    const mc = manualCover(a);
    if (mc) { if (a.image !== mc) { a.image = mc; imgStats.repaired++; } continue; } // capa manual: não invalida, não apaga og (regressão 11042)
    if (!a.image || isBrandCover(a.image)) continue;
    const fixed = normalizeImageUrl(a.image, a.link);
    if (!fixed) {
      console.log(`  Capa inválida removida: "${a.title.slice(0, 60)}..." (${a.source}) — era ${String(a.image).slice(0, 70)}`);
      a.image = null;
      try { rmSync(join(ROOT, "og", `${a.id}.jpg`), { force: true }); rmSync(join(ROOT, "og", `${a.id}.png`), { force: true }); } catch {} // og inválido/genérico fora: card não trava no logo antigo, ensureOgImages regenera da capa real
      imgStats.repaired++;
      continue;
    }
    const verified = await verifyYoutubeThumb(fixed);
    if (verified !== a.image) { a.image = verified; imgStats.repaired++; }
  }
  // Backfill (até MAX_IMAGE_BACKFILL_PER_RUN por rodada): matérias antigas
  // sem capa tentam primeiro a imagem do RSS desta rodada e, se não houver,
  // a og:image da página. Sem capa encontrada, fica o gradiente.
  const imageless = existing.filter((a) => !a.image || isBrandCover(a.image));
  const toBackfill = imageless.slice(0, MAX_IMAGE_BACKFILL_PER_RUN);
  for (const a of toBackfill) {
    if (manualCover(a)) continue; // capa manual hospedada: backfill não troca nem apaga og (11042)
    const { img, viaOg, via } = await resolveImage(a);
    if (img && !isBrandCover(img)) {
      a.image = img;
      try { rmSync(join(ROOT, "og", `${a.id}.jpg`), { force: true }); rmSync(join(ROOT, "og", `${a.id}.png`), { force: true }); } catch {} // og da marca fora: ensureOgImages regenera da capa real
      imgStats.backfilled++;
      if (viaOg) imgStats.newOg++;
      if (img.includes("images.weserv.nl")) imgStats.backfillWeserv++;
      console.log(`  Backfill capa: "${a.title.slice(0, 60)}..." -> ${via}`);
    } else {
      a.image = img; // capa da marca até a real aparecer numa próxima rodada
      imgStats.backfillFailed++;
      console.log(`  Backfill capa: "${a.title.slice(0, 60)}..." -> capa da marca (segue tentando)`);
    }
    await sleep(200);
  }
  if (imageless.length > toBackfill.length) {
    console.log(`  (${imageless.length - toBackfill.length} matérias antigas sem capa ficaram para a próxima rodada — limite de ${MAX_IMAGE_BACKFILL_PER_RUN}/rodada)`);
  }
  console.log(`  Capas: novas diretas ${imgStats.newDirect} | novas via weserv ${imgStats.newWeserv} | via og:image ${imgStats.newOg} | novas capa da marca ${imgStats.newBrand} | backfill ok ${imgStats.backfilled} (weserv ${imgStats.backfillWeserv}) | backfill capa da marca ${imgStats.backfillFailed} | reparadas ${imgStats.repaired}`);

  // 4c. Texto completo em PT-BR — matérias novas e backfill gradual.
  // Limite duro v5: 12 novas + 6 antigas por rodada (era 8+4). O corpo é
  // longo e a tradução gratuita tem cota, mas 2+2 não dava conta quando
  // o agendamento falha e entram ~19 novas de uma vez — o total com
  // texto caía de 62 para 41 e depois para 25 em poucas rodadas. O teto
  // de tempo (BODY_BUDGET_MS, 120s) continua valendo: se estourar, o
  // resto fica para a próxima rodada.
  const bodyStats = { newOk: 0, newBlocked: 0, newNoText: 0, newTransFail: 0, backfillOk: 0, backfillBlocked: 0, backfillNoText: 0, backfillTransFail: 0, skippedRetry: 0 };
  const bodyBudgetStart = Date.now();
  const bodyBudgetLeft = () => Date.now() - bodyBudgetStart < BODY_BUDGET_MS;
  const bodyResults = new Map(); // id -> { body, key_points } ou { retryAfter }
  const retryAfterIso = (hours) => new Date(Date.now() + hours * 3600 * 1000).toISOString();
  function retryBlocked(id) {
    const entry = existingFull[String(id)];
    if (!entry || !entry.body_retry_after) return false;
    if (new Date(entry.body_retry_after).getTime() > Date.now()) { bodyStats.skippedRetry++; return true; }
    return false;
  }
  const BR_SOURCE_NAMES = new Set(["IGN Brasil", "Adrenaline", "Eurogamer PT", "Canaltech", "Flow Games", "EiNerd", "MeuPS", "PSX Brasil", "GameVicio", "Critical Hits"]);
  const isBrArticle = (a) => a.source_br === true || BR_SOURCE_NAMES.has(a.source);
  async function tryFullBody(article, isNew) {
    const label = isNew ? "novo" : "backfill";
    const isBr = isBrArticle(article);
    // v5: o corpo BR vindo do RSS é quase de graça (sem abrir página, sem
    // traduzir) — tenta ele ANTES de checar o orçamento de tempo, para
    // que uma BR nunca perca a vez por falta de orçamento gasto com
    // traduções de corpos gringos.
    if (isBr) {
      const rssHtml = rssBodyByLink.get(normalizeLink(article.link)) || article.rawHtml || null;
      const rssBody = bodyFromRssHtml(rssHtml);
      if (rssBody) {
        console.log(`  Texto completo (${label}): "${article.title.slice(0, 60)}..." (${article.source} — BR)`);
        bodyResults.set(article.id, { body: rssBody, key_points: buildKeyPoints(rssBody) });
        if (isNew) bodyStats.newOk++; else bodyStats.backfillOk++;
        console.log(`    -> OK: texto completo em PT-BR direto do RSS (${rssBody.length} caracteres, sem tradução)`);
        return;
      }
    }
    if (!bodyBudgetLeft()) { console.log(`  Texto completo (${label}): "${article.title.slice(0, 50)}..." -> sem orçamento de tempo nesta rodada`); return; }
    console.log(`  Texto completo (${label}): "${article.title.slice(0, 60)}..." (${article.source}${isBr ? " — BR" : ""})`);
    // BR: corpo já em português — o RSS já foi tentado acima; resta a
    // página original, sem traduzir. O corpo BR conta no limite de 12+6
    // corpos por rodada, mas NÃO no limite de tradução (não há tradução
    // nenhuma aqui).
    if (isBr) {
      const fetched = await fetchBrBody(article.link);
      if (!fetched.ok) {
        const hours = fetched.reason === "blocked" || fetched.reason === "notext" ? BODY_RETRY_BLOCKED_HOURS : BODY_RETRY_TRANSLATE_HOURS;
        bodyResults.set(article.id, { retryAfter: retryAfterIso(hours) });
        if (isNew) { if (fetched.reason === "blocked") bodyStats.newBlocked++; else if (fetched.reason === "notext") bodyStats.newNoText++; else bodyStats.newTransFail++; }
        else { if (fetched.reason === "blocked") bodyStats.backfillBlocked++; else if (fetched.reason === "notext") bodyStats.backfillNoText++; else bodyStats.backfillTransFail++; }
        console.log(`    -> corpo não buscável (${fetched.reason}); fica só com o resumo, nova tentativa em ${hours}h`);
        return;
      }
      bodyResults.set(article.id, { body: fetched.body, key_points: buildKeyPoints(fetched.body) });
      if (isNew) bodyStats.newOk++; else bodyStats.backfillOk++;
      console.log(`    -> OK: texto completo em PT-BR da página original (${fetched.body.length} caracteres, sem tradução)`);
      return;
    }
    const fetched = await fetchArticleBody(article.link);
    if (!fetched.ok) {
      const hours = fetched.reason === "blocked" || fetched.reason === "notext" ? BODY_RETRY_BLOCKED_HOURS : BODY_RETRY_TRANSLATE_HOURS;
      bodyResults.set(article.id, { retryAfter: retryAfterIso(hours) });
      if (isNew) { if (fetched.reason === "blocked") bodyStats.newBlocked++; else if (fetched.reason === "notext") bodyStats.newNoText++; else bodyStats.newTransFail++; }
      else { if (fetched.reason === "blocked") bodyStats.backfillBlocked++; else if (fetched.reason === "notext") bodyStats.backfillNoText++; else bodyStats.backfillTransFail++; }
      console.log(`    -> corpo não buscável (${fetched.reason}); fica só com o resumo, nova tentativa em ${hours}h`);
      return;
    }
    if (!bodyBudgetLeft()) { console.log("    -> sem orçamento de tempo para traduzir o corpo nesta rodada"); return; }
    const bodyPt = await translateBodyToPt(fetched.body);
    if (!bodyPt) {
      bodyResults.set(article.id, { retryAfter: retryAfterIso(BODY_RETRY_TRANSLATE_HOURS) });
      if (isNew) bodyStats.newTransFail++; else bodyStats.backfillTransFail++;
      console.log("    -> tradução do corpo falhou; fica só com o resumo, nova tentativa em 6h");
      return;
    }
    bodyResults.set(article.id, { body: bodyPt, key_points: buildKeyPoints(bodyPt) });
    if (isNew) bodyStats.newOk++; else bodyStats.backfillOk++;
    console.log(`    -> OK: texto completo em PT-BR (${bodyPt.length} caracteres)`);
  }
  // v5 — ordem da fila de texto completo: BR primeiro (o corpo vem do
  // RSS, sem tradução e sem gastar cota), depois as gringas; dentro de
  // cada grupo, as mais novas primeiro. Assim, numa rodada com muitas
  // notícias novas acumuladas, as BR — que são as mais baratas de
  // completar — não ficam esperando atrás das gringas.
  function sortBodyQueue(list) {
    return [...list].sort((a, b) => {
      const aBr = isBrArticle(a) ? 0 : 1;
      const bBr = isBrArticle(b) ? 0 : 1;
      if (aBr !== bBr) return aBr - bBr;
      return new Date(b.published_at) - new Date(a.published_at);
    });
  }
  // Novas: até 12 nesta rodada, BR primeiro, mais novas primeiro.
  const newBodyQueue = sortBodyQueue(translated).slice(0, MAX_FULL_NEW_PER_RUN);
  console.log(`  Fila de texto completo (novas): ${newBodyQueue.length} na vez — BR ${newBodyQueue.filter((a) => isBrArticle(a)).length} | gringas ${newBodyQueue.filter((a) => !isBrArticle(a)).length}`);
  for (const item of newBodyQueue) await tryFullBody(item, true);
  // Backfill: matérias que ficaram sem texto completo, pulando as que
  // estão no período de espera (bloqueio ou falha de tradução recente).
  // Mesma ordem da fila: BR primeiro, mais novas primeiro.
  const backfillCandidates = sortBodyQueue(
    [...existing]
      .filter((a) => { const b = existingFull[String(a.id)] && existingFull[String(a.id)].body;
        if (!b) return true;
        // Corpo antigo com lixo de rodapé ou chamando lista que não veio:
        // busca de novo com a extração nova (listas incluídas).
        return /apareceu primeiro em/i.test(b) || (/confira:|veja a lista|listamos/i.test(b) && !b.includes("•")); })
      .filter((a) => !translated.some((t) => t.id === a.id))
      .filter((a) => !retryBlocked(a.id))
  ).slice(0, MAX_FULL_BACKFILL_PER_RUN);
  for (const a of backfillCandidates) await tryFullBody(a, false);
  console.log(`  Texto completo: novos ok ${bodyStats.newOk} | novos bloqueados ${bodyStats.newBlocked} | novos sem texto ${bodyStats.newNoText} | novos sem tradução ${bodyStats.newTransFail} | backfill ok ${bodyStats.backfillOk} | backfill bloqueados ${bodyStats.backfillBlocked} | backfill sem texto ${bodyStats.backfillNoText} | backfill sem tradução ${bodyStats.backfillTransFail} | adiados (aguardando retry) ${bodyStats.skippedRetry}`);

  // 5. Montar a lista final: novas BR + antigas. A retenção de 200
  // (MAX_ARTICLES) vale só para as outras fontes: matéria própria
  // (manual-articles.json / source "VEXGAME NEWS") NUNCA sai da lista
  // (aprovado pelo Wagner em 12/12/2026) — entra além das 200, ordenada
  // pela data normalmente. Total = 200 + próprias. As próprias antigas
  // que já tinham sido empurradas para fora voltam do manual-articles.json.
  const isOwnArticle = (a) => manualById.has(String(a.id)) || a.source === "VEXGAME NEWS";
  if (spamDropped) console.log(`  Anti-spam cassino/apostas: ${spamDropped} item(ns) de feed descartado(s) na entrada.`);
  const spamNew = translated.filter((a) => isGamblingSpam(a));
  if (spamNew.length) console.log(`  Anti-spam cassino/apostas: ${spamNew.length} item(ns) novo(s) descartado(s) antes de publicar.`);
  const translatedClean = translated.filter((a) => !isBlockedAggregated(a) && !isGamblingSpam(a) && (!isGenericListicle(a) || String(a.link || "").includes("jump-festa-2027")) && (String(a.link || "").includes("jump-festa-2027") || !duplicatesExclusiveTopic(a, [...existing, ...manualArticles], manualById)));
  const byIdFinal = new Map();
  for (const a of [...translatedClean, ...manualArticles, ...existing.filter((x) => !manualById.has(String(x.id)))]) {
    if (!byIdFinal.has(String(a.id))) byIdFinal.set(String(a.id), a); // sem duplicar id
  }
  const allFinal = [...byIdFinal.values()];
  const ownFinal = allFinal.filter(isOwnArticle);
  const othersFinal = allFinal.filter((a) => !isOwnArticle(a))
    .sort((a, b) => new Date(b.published_at) - new Date(a.published_at))
    .slice(0, MAX_ARTICLES);
  const merged = [...othersFinal, ...ownFinal].map((a) => (String(a.id) === "6041" || String(a.link || "").includes("jump-festa-2027")) ? { ...a, image: "https://www.jumpfesta.com/assets/images/hero_2027_pc.png" } : a)
    .sort((a, b) => new Date(b.published_at) - new Date(a.published_at));
  console.log(`  Retenção: ${othersFinal.length} de outras fontes (teto ${MAX_ARTICLES}) + ${ownFinal.length} próprias fixas = ${merged.length} no total`);
  // Categorias recalculadas para a lista inteira (novas, próprias e as
  // que já estavam no site com "Notícias"/"Xbox" antigos) — assim a
  // organização Games/Filmes/Séries/Animes vale retroativamente.
  const catCount = {};
  for (const a of merged) {
    const manualCategory = manualById.get(String(a.id))?.category;
    a.category = ["Filmes", "Séries", "Animes", "Livros"].includes(manualCategory) 
        ? manualCategory
      : categorize(a.title, a.excerpt, a.source, a.link);
    catCount[a.category] = (catCount[a.category] || 0) + 1;
  }
  console.log("  Categorias: " + Object.entries(catCount).sort((x, y) => y[1] - x[1]).map(([c, n]) => `${c} ${n}`).join(" | "));
  // Garantia final: NENHUMA matéria da lista fica sem capa (manual, legada
  // ou além do limite de backfill ganha a capa da marca nesta rodada).
  for (const a of merged) if (!a.image) a.image = brandCoverUrl(a.title, a.category, a.source);
  const keptIds = new Set(merged.map((a) => String(a.id)));
  const full = {};
  for (const a of merged) {
    const id = String(a.id);
    const br = bodyResults.get(a.id);
    const prev = existingFull[id];
    const manual = manualById.get(id);
    if (manual && manual.body) {
      full[id] = { body: manual.body, summary: manual.summary || a.excerpt, key_points: manual.key_points || [], vex_opinion: manual.vex_opinion || "", gallery: Array.isArray(manual.gallery) ? manual.gallery : [] };
    } else if (br && br.body) {
      // Texto completo conseguido nesta rodada (novo ou backfill).
      full[id] = { body: br.body, summary: (prev && prev.summary) || a.excerpt, key_points: br.key_points };
    } else if (prev) {
      full[id] = { ...prev };
      if (full[id].body) full[id].body = full[id].body.split("\n\n").filter((par) => !BODY_JUNK_PATTERNS.some((re) => re.test(par))).join("\n\n");
      if (br && br.retryAfter) full[id].body_retry_after = br.retryAfter;
    } else if (translated.some((t) => t.id === a.id) || (br && br.retryAfter)) {
      full[id] = { summary: a.excerpt, key_points: [] };
      if (br && br.retryAfter) full[id].body_retry_after = br.retryAfter;
    }
  }
  // Remover entradas de matérias que saíram da lista.
  for (const k of Object.keys(full)) if (!keptIds.has(k)) delete full[k];
  // O selo "Matéria completa" do leitor depende de FULL[id].body, não do
  // has_body antigo — sincroniza o campo com a realidade (antes, 60
  // matérias diziam has_body:true sem ter corpo em full-articles.js).
  for (const a of merged) a.has_body = Boolean(full[String(a.id)] && full[String(a.id)].body);
  // Marcador leve da aba 🖼️ Galerias: o card diz se a matéria tem galeria
  // sem carregar as imagens (elas seguem só no full-articles.js).
  for (const a of merged) a.has_gallery = Boolean(full[String(a.id)] && Array.isArray(full[String(a.id)].gallery) && full[String(a.id)].gallery.length);

  // discord_force é instrução interna do robô (manual-articles.json):
  // não vai para os arquivos públicos do site. A lista com a flag
  // (merged) segue para a postagem no Discord no fim da rodada.
  const mergedPublic = merged.map(({ discord_force, push_force, ...a }) => a);
  let cleanedCount = 0;
  for (const a of mergedPublic) { const e0 = a.excerpt; if (a.title) a.title = applyTextRules(a.title); a.excerpt = fixTruncatedExcerpt(cleanBoilerplate(applyTextRules(a.excerpt || ''))); if (a.excerpt !== e0) cleanedCount++; }
  for (const id of Object.keys(full)) { cleanFullEntry(full[id]); if (full[id]._cleanChanged) cleanedCount++; delete full[id]._cleanChanged; }
  if (cleanedCount) console.log(`Limpeza boilerplate/dedupe: ${cleanedCount} materia(s) limpas.`);
  
  const stamp = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const articlesJs =
    `// ${merged.length} notícias em PT-BR — atualizado automaticamente em ${stamp} (Brasília) pelo GitHub Actions.\n` +
    `window.VEX_ARTICLES = ${JSON.stringify(mergedPublic)};\n`;
  const fullJs =
    `// Matérias completas em PT-BR — atualizado automaticamente em ${stamp} (Brasília).\n` +
    `// Matérias com "body" abrem com o texto completo em português; as demais trazem o resumo em PT-BR e o link da fonte original. O texto completo chega aos poucos (12 novas + 6 antigas por rodada, BR primeiro). Fontes BR (IGN Brasil, Adrenaline, Eurogamer PT, Canaltech, Flow Games, EiNerd, MeuPS, PSX Brasil, GameVicio e Critical Hits) já publicam em português: entram com texto completo sem tradução.\n` +
    `window.VEX_FULL = ${JSON.stringify(full, null, 0)};\n`;

  const brTotal = merged.filter((a) => isBrArticle(a)).length;
  console.log("== RESUMO ==");
  const directOk = Object.values(stats).filter((s) => s.ok && s.br && !s.google && !s.reddit && !s.youtube).length;
  const gnOk = Object.values(stats).filter((s) => s.ok && s.google).length;
  const redditOk = Object.values(stats).filter((s) => s.ok && s.reddit).length;
  const ytOk = Object.values(stats).filter((s) => s.ok && s.youtube).length;
  console.log(`  feeds ok: BR diretos ${directOk}/${BR_FEEDS.length} | Google Notícias ${gnOk}/${GOOGLE_NEWS_SEARCHES.length} | Reddit BR ${redditOk}/${REDDIT_BR_FEEDS.length} | YouTube BR ${ytOk}/${YT_BR_FEEDS.length}`);
  console.log(`  novas encontradas: ${news.length} (BR diretos ${directBrNews.length} | Google ${gnNews.length} | Reddit ${redditNews.length}) | BR adicionadas: ${brCount} (Google ${gnCount} | Reddit ${redditCount})`);
  console.log(`  vídeos novos: ${newVideos.length} (YouTube BR, teto ${MAX_YT_NEW_PER_RUN}/rodada)`);
  console.log(`  capas: novas com capa real ${imgStats.newDirect + imgStats.newWeserv} (diretas ${imgStats.newDirect}, weserv ${imgStats.newWeserv}, via página ${imgStats.newOg}) | novas com capa da marca ${imgStats.newBrand} | backfill ${imgStats.backfilled} | reparadas ${imgStats.repaired}`);
  console.log(`  texto completo: novos ${bodyStats.newOk} | backfill ${bodyStats.backfillOk} | bloqueados/sem texto ${bodyStats.newBlocked + bodyStats.backfillBlocked + bodyStats.newNoText + bodyStats.backfillNoText} | sem tradução ${bodyStats.newTransFail + bodyStats.backfillTransFail} | adiados ${bodyStats.skippedRetry}`);
  console.log(`  total no site após esta rodada: ${merged.length} (BR ${brTotal} | legado gringo ${merged.length - brTotal}, sem fonte nova) (com texto completo: ${merged.filter((a) => a.has_body).length})`);
  // Matérias que ficaram sem capa (ficam com o gradiente no card, nunca
  // com URL quebrada): lista explícita no log para acompanhar.
  const noCover = merged.filter((a) => !a.image);
  const brandCover = merged.filter((a) => isBrandCover(a.image));
  console.log(`  sem capa no site: ${noCover.length} | com capa da marca (tentando a real): ${brandCover.length}${brandCover.length ? " — " + brandCover.map((a) => `${a.id} (${a.source})`).join(", ") : ""}`);
  console.log(`  exemplo: ${translated[0] ? `"${translated[0].title}"` : "(nenhuma matéria nova traduzida)"}`);

  // Vídeos (YouTube BR, Opção A): o videos.js só é reescrito quando há
  // vídeo novo; sem vídeo novo, nada muda. Gravado antes do teste de
  // "sem mudanças", para uma rodada só de vídeos não ser descartada.
  const mergedVideos = [...newVideos, ...existingVideos]
    .sort((a, b) => new Date(b.published_at) - new Date(a.published_at))
    .slice(0, MAX_VIDEOS);
  const cleanVideos = mergedVideos.map(({ _image, ...v }) => v);
  if (newVideos.length > 0) {
    if (DRY_RUN) {
      console.log(`  videos.js: ${newVideos.length} vídeos novos (dry-run, não gravado) — total seria ${cleanVideos.length}`);
    } else {
      const videosJs =
        `// Trailers e gameplays — atualizado automaticamente em ${stamp} (Brasília) pelo GitHub Actions.\n` +
        `// Fonte: canais brasileiros no YouTube: PlayStation Brasil, Xbox Brasil, GameBlast, Nintendo Blast, IGN Brasil, Combo Infinito, PSX Brasil, Flow Games Trailers e Omelete Z.\n` +
        `// video_id permite o player embutido (youtube-nocookie) e a capa via i.ytimg.com.\n` +
        `window.VEX_VIDEOS = ${JSON.stringify(cleanVideos)};\n`;
      writeFileSync(join(ROOT, "videos.js"), videosJs);
      console.log(`  Arquivo gravado: videos.js (${cleanVideos.length} vídeos, ${newVideos.length} novos)`);
    }
  }
  await updateChannelVideos("@VEXGAMENEWS", "vex-canal.js", "VEX_CANAL_VIDEOS", "VEXGAME NEWS");
  await updateChannelVideos("@nostalgiaremasterbr", "nostalgia-canal.js", "NOSTALGIA_VIDEOS", "Nostalgia Remaster BR", 30);
  if (DRY_RUN) { console.log("  --dry-run: nada foi gravado."); return; }
  // Sem matéria nova traduzida, o conteúdo é idêntico ao anterior:
  // não gravar nada evita 1 commit vazio a cada 5 minutos.
  const sameArticles = JSON.stringify(mergedPublic) === existingBefore;
  const sameFull = JSON.stringify(full) === JSON.stringify(existingFull);
  if (sameArticles && sameFull) {
    console.log("  Sem mudanças no conteúdo — nada gravado, nenhum commit.");
    // Mesmo sem mudança no site, uma exclusiva com discord_force ainda
    // não postada (ex.: webhook falhou na rodada anterior) posta agora.
    if (merged.some((a) => a.discord_force === true)) {
      await postTopNewsToDiscord(translated, merged, full, { onlyForced: true });
    }
    await ensureOgImages(mergedPublic);
    writeSharePages(mergedPublic, full);
    console.log("[push] adiado: envio só após commit/deploy, no passo --push-only (espera HTTP 200).");
    return;
  }
  writeFileSync(join(ROOT, "articles.js"), articlesJs);
  writeFileSync(join(ROOT, "articles.json"), JSON.stringify(mergedPublic, null, 2));
  writeFileSync(join(ROOT, "full-articles.js"), fullJs);
  // Sitemap gerado da lista final de artigos, no mesmo ponto em que o
  // conteúdo muda: ele acompanha exatamente o que foi publicado.
  writeFileSync(join(ROOT, "sitemap.xml"), buildSitemap(mergedPublic));
  // Feed RSS gerado da mesma lista final, no mesmo ponto: um item por
  // matéria, com link, resumo, data e imagem em PT-BR.
  writeFileSync(join(ROOT, "feed.xml"), buildRss(mergedPublic));
  // Páginas de compartilhamento: uma por matéria da lista final, com
  // og:image real — sem elas, Discord/WhatsApp abrem 404 e a prévia
  // sai sem imagem. Só reescreve o que mudou.
  await ensureOgImages(mergedPublic);
  const share = writeSharePages(mergedPublic, full);
  console.log("  Arquivos gravados: articles.js, articles.json, full-articles.js, sitemap.xml, feed.xml");
  console.log(`  Páginas de compartilhamento: ${share.created} novas, ${share.updated} atualizadas, ${share.unchanged} sem mudança (lista: ${merged.length})`);

  // 6. Discord — postar as maiores notícias novas no canal de notícias.
  // Só roda depois que os arquivos do site foram gravados; nunca posta
  // em --dry-run (o retorno do dry-run fica antes daqui) e nunca falha
  // a rodada por causa do Discord (erros são registrados e ignorados).
  await postTopNewsToDiscord(translated, merged, full);
  console.log("[push] adiado: envio só após commit/deploy, no passo --push-only (espera HTTP 200).");
}

if (process.argv.includes("--share-pages-only")) {
  // Regenera somente noticia/*/index.html a partir de articles.json + full-articles.js
  // ja publicados. Nao busca fontes, nao envia push e nao posta no Discord.
  const articles = JSON.parse(readFileSync("articles.json", "utf8"));
  const fullSrc = readFileSync("full-articles.js", "utf8");
  const fullJson = fullSrc.slice(fullSrc.indexOf("{"), fullSrc.lastIndexOf("}") + 1);
  const full = JSON.parse(fullJson);
  const r = writeSharePages(articles, full);
  console.log("share-pages-only:", r);
} else {
  if (process.argv.includes("--fix-videos")) { (async () => { const articles = JSON.parse(readFileSync("articles.json", "utf8")); const fullSrc = readFileSync("full-articles.js", "utf8"); const full = JSON.parse(fullSrc.slice(fullSrc.indexOf("{"), fullSrc.lastIndexOf("}") + 1)); let found = 0; let fetched = 0; const likely = (a) => /trailer|teaser|gameplay|video|assista/i.test((a.title || "") + " " + (a.excerpt || "") + " " + (a.category || "")) || String(a.title || "").toLowerCase().includes("vídeo"); for (const a of articles) { if (a.video_id) continue; let id = youtubeVideoId(a.link) || extractVideoId(a.image) || extractVideoId((full[a.id] || {}).body || ""); let how = id ? "dados" : ""; if (!id && a.link && (likely(a) || String(a.id) === "5241")) { fetched++; try { const r = await fetch(a.link, { headers: { "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36" }, signal: AbortSignal.timeout(12000) }); const html = await r.text(); id = extractVideoId(html); how = "fonte HTTP " + r.status; if (String(a.id) === "5241") console.log("[video] 5241 fonte: status=" + r.status + " bytes=" + html.length + " id=" + (id || "nenhum") + " ogvideo=" + ((html.match(/og:video[^>]{0,200}/i) || [""])[0].slice(0, 200))); } catch (e) { console.log("[video] " + a.id + " erro fonte: " + (e && e.message)); } } if (id) { a.video_id = id; found++; console.log("[video] " + a.id + " -> " + id + " (" + how + ") " + a.title); } } console.log("[video] varredura: " + articles.length + " matérias, " + fetched + " fontes buscadas, " + found + " vídeos novos"); writeFileSync("articles.json", JSON.stringify(articles, null, 2) + String.fromCharCode(10)); try { const src = readFileSync("articles.js", "utf8"); const eq = src.indexOf("="); if (eq > 0) writeFileSync("articles.js", src.slice(0, eq + 1) + JSON.stringify(articles) + ";" + String.fromCharCode(10)); } catch {} writeSharePages(articles, full); })().catch((e) => { console.error("[video] erro:", e); process.exit(1); }); } else if (process.argv.includes("--push-only")) {
  // Roda DEPOIS do commit/push no workflow: a página já está no ar (ou a espera por HTTP 200 segura o envio).
  const articles = JSON.parse(readFileSync("articles.json", "utf8"));
  const fullSrc = readFileSync("full-articles.js", "utf8");
  const full = JSON.parse(fullSrc.slice(fullSrc.indexOf("{"), fullSrc.lastIndexOf("}") + 1));
  try { const manual = JSON.parse(readFileSync("manual-articles.json", "utf8")); const list = Array.isArray(manual) ? manual : (manual.articles || []); const byId = new Map(list.map((a) => [a.id, a])); for (const a of articles) { const m = byId.get(a.id); if (m && m.push_force) a.push_force = true; } } catch {}
  if (process.env.PUSH_DRY_RUN) { const latest = articles.slice().sort((a, b) => Number(b.id) - Number(a.id))[0]; const u = DISCORD_SITE_URL + "/noticia/" + latest.id + "/"; console.log("[push] dry-run (sem enviar nada): esperando 200 ao vivo de " + u); waitForLivePage(u, latest.id).then((ok) => { console.log("[push] dry-run resultado: " + (ok ? "HTTP 200 confirmado — o push só seria enviado agora" : "sem 200 — o push NÃO seria enviado")); if (!ok) process.exit(1); }); } else sendPushTopNews(articles, full).catch((e) => { console.error("[push] erro:", e); process.exit(1); });
} else main().catch((e) => { console.error("ERRO FATAL:", e); process.exit(1); });
}
