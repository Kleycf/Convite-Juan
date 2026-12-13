# Convite digital – Chá de Bebê do Juan

Convite em vídeo (9:16, para celular) com uma página interativa de confirmação de presença. O convidado assiste ao vídeo e depois preenche os dados no cartão "Confirme sua presença". A página então mostra o tamanho de fralda que ele deve levar e abre o WhatsApp com a mensagem de confirmação pronta.

## Dados do evento

| Campo | Valor |
|---|---|
| Bebê | Juan |
| Data | 10 de janeiro de 2027 (domingo) |
| Horário | a partir das 15h |
| Local | Av. Moinho Fabrini, nº 339 – Condomínio Gran Village, Salão de Festas – São Bernardo do Campo/SP |
| WhatsApp para confirmações | (11) 98543-8890 → `5511985438890` |
| Presente sugerido | 1 pacote de fraldas (o tamanho é definido pela página) |
| Convidados previstos | ~70 |

## Arquivos

```
.
├── PROJETO.md              ← este arquivo
├── referencia/
│   ├── original.mp4        ← vídeo original (snapgram), usado como base
│   └── convite_juan.mp4    ← vídeo final já editado (720×1280, 30 fps, ~40 s)
├── site/                  ← pasta publicada na Vercel (Root Directory)
│   ├── index.html          ← página do convite (HTML/CSS/JS puro, sem build)
│   ├── convite.mp4         ← versão leve do vídeo final (CRF 25, ~5 MB) usada pela página
│   ├── poster.jpg          ← quadro de 0,5 s (capa antes do play)
│   ├── poster_end.jpg      ← quadro de 38,5 s (fundo do cartão de confirmação)
│   ├── og.jpg              ← miniatura do link no WhatsApp (Open Graph)
│   ├── convite.ics         ← evento para "Adicionar à agenda" (iPhone/Outlook)
│   ├── admin.html          ← área da organização: números, CSV da portaria, apagar dados
│   ├── api/                ← funções da Vercel (rsvp.js, export.js, _lib.js)
│   ├── package.json        ← dependência @upstash/redis das funções
│   └── vercel.json         ← cabeçalhos de cache/no-store
├── scripts/
│   ├── clean.py            ← gera o "clean plate" do cartão (remove o texto antigo)
│   └── render.py           ← escreve o texto novo animado e renderiza o vídeo final
└── fonts/
    ├── Pacifico-Regular.ttf
    └── Quicksand.ttf       ← fonte variável (eixo wght)
```

> As pastas `referencia/`, `site/` e `fonts/` são uma sugestão de organização. Se você deixar o vídeo em outro lugar, ajuste os caminhos nos scripts (`in.mp4`, `convite_juan.mp4`, `FD`).

## Linha do tempo do vídeo (original, 720×1280, 30 fps, ~40 s)

| Tempo | Cena |
|---|---|
| 0–19 s | Envelope abrindo, ursinho no avião, nuvens (sem alterações) |
| 19,25–20,2 s | Transição: fundo de bokeh → cartão com moldura e ursinho |
| 20,0–22,9 s | Texto do cartão "sendo escrito", linha por linha |
| 20,2–26,85 s | Cartão parado (estático, ótimo para trocar o texto) |
| 26,85–27,4 s | Texto "apagando" de cima para baixo |
| 27,4–27,8 s | Cartão some em crossfade para o bokeh |
| ~28–40 s | Balão de ar quente e cartão final "Baby / Esperamos você!" (sem alterações) |

O texto original dizia "Chá de Bebê do Bernardo, 20 de agosto, 14h, Rua das Flores nº 80, 1 pacote de fraldas M + mimo".

## Como o vídeo foi editado

Pipeline em Python com OpenCV, Pillow, NumPy e ffmpeg.

1. **`clean.py` – clean plate**
   - Pega o quadro de 25 s (`F25.png`), em que o cartão está parado e com o texto completo.
   - Detecta o texto pela diferença em relação a um `medianBlur(61)`, com limiar 28, dentro da área interna do cartão (`roi`, aprox. x 120–600, y 330–975). Os sapatinhos do centro e os cantos de cima ficam de fora da máscara.
   - Remove o texto com `cv2.inpaint` (TELEA) e suaviza com um blur gaussiano. Saídas: `C.png` (cartão limpo) e `mask.png`.

2. **`render.py` – texto novo e render**
   - A lista `lines` traz texto, fonte, cor e posição (x, y centrais) de cada linha. Cores: marrom `(152,101,65)`, azul do nome `(130,175,210)` e caramelo dos números `(206,162,117)`.
   - Tratamento por trecho de tempo:
     - **19,25–20,2 s:** crossfade de um quadro estático de bokeh (19,25 s) para `C.png`. O peso `b` é estimado por mínimos quadrados nas laterais do quadro (`est_b`).
     - **20,2–26,85 s:** o interior do cartão (retângulo com borda suavizada) é trocado por `C.png`.
     - **26,85–27,8 s:** crossfade de `C.png` para o bokeh de 27,8 s, também com peso estimado.
   - Animação do texto: cada linha aparece com uma revelação da esquerda para a direita (20,0–22,9 s, em ordem) e some em sequência de cima para baixo (a partir de 26,85 s). A opacidade do texto acompanha a visibilidade do cartão.
   - Os quadros vão para o ffmpeg por pipe (`libx264`, `veryfast`, CRF 18). O áudio original é copiado.
   - A versão para a web é gerada com: `ffmpeg -i convite_juan.mp4 -c:v libx264 -preset veryfast -crf 25 -c:a aac -b:a 96k -movflags +faststart site/convite.mp4`

Para rodar (na pasta que tem `in.mp4` = vídeo original):

```bash
pip install opencv-python pillow numpy
python clean.py     # gera F25.png, mask.png, C.png
python render.py    # gera convite_juan.mp4
```

## Página (`site/index.html`)

HTML único, sem framework. As fontes Pacifico e Quicksand vêm do Google Fonts.

**Fluxo**
1. Tela de capa: "Você recebeu um convite especial" e o botão **Abrir convite**. O play precisa de um toque para o som funcionar no celular. Se o navegador bloquear o áudio, o vídeo toca mudo.
2. O vídeo toca, com o botão **Pular vídeo** no canto.
3. Quando o vídeo termina (ou o convidado pula), aparece o cartão **Confirme sua presença** sobre o último quadro:
   - **Seu nome** + **RG** (obrigatórios).
   - **Parceiro(a) (opcional)**: Nome + RG. Se um dos dois for preenchido, o outro passa a ser obrigatório.
   - Botão **Ver meu tamanho de fralda**.
4. A página grava a confirmação em `/api/rsvp` e recebe o tamanho. Resultado: o tamanho em destaque (M ou G), o botão **Confirmar presença no WhatsApp** (link `https://wa.me/5511985438890?text=...`) e os botões **Adicionar à agenda** (Google Agenda, ou `convite.ics` para iPhone/Outlook, 15h–19h: o fim é estimado) e **Como chegar** (Google Maps).
5. Links extras: **Ver o vídeo de novo** e **Não poderei ir**, que abre o WhatsApp com uma mensagem de ausência.

**Mensagem enviada no WhatsApp**
```
Olá! Confirmo presença no Chá de Bebê do Juan (10 de janeiro de 2027, a partir das 15h).
Nome: Maria Silva – RG: 12.345.678-9
Parceiro(a): José Silva – RG: 98.765.432-1     ← só aparece se foi preenchido
Vou levar 1 pacote de fraldas tamanho M.
```

**Configuração** (objeto `CFG` no início do `<script>`):
```js
const CFG = {
  bebe: 'Juan',
  data: '10 de janeiro de 2027',
  hora: 'a partir das 15h',
  local: 'Av. Moinho Fabrini, nº 339 – Condomínio Gran Village, Salão de Festas – São Bernardo do Campo/SP',
  whatsapp: '5511985438890',
  // Proporção para ~70 convidados: M 60% (42), G 40% (28)
  tamanhos: [['M', 42], ['G', 28]]
};
```

### Distribuição dos tamanhos de fralda

- **Com o servidor (padrão):** `api/rsvp.js` conta as confirmações no Redis e entrega o tamanho com a maior fração ainda livre, `(cota − confirmados) / cota`, com cotas `QUOTAS = { M: 42, G: 28 }` em `api/_lib.js`. A divisão fica exata (70 confirmações = 42 M + 28 G) e continua na proporção se vierem mais pessoas. Quem confirma de novo com o mesmo nome mantém o tamanho e só atualiza os dados. A escolha roda num script Lua, de forma atômica.
- **Sem servidor (plano B):** se `/api/rsvp` falhar ou demorar mais de 8 s (ou na cópia do artifact do Claude, que não tem API), a página usa o cálculo antigo por hash, descrito abaixo. `CFG.tamanhos` e `QUOTAS` precisam ter os mesmos números.
- Hoje são só **M (60%)** e **G (40%)**. Uma versão anterior usava RN 7% / P 29% / M 40% / G 24%, com base na pesquisa (o bebê usa RN por pouco tempo, M e G por meses).
- Como funciona: o nome do convidado é normalizado (sem acentos, minúsculo, espaços simples) e passa por um hash (FNV-1a + finalizador do murmur3). Depois o tamanho é escolhido por faixas de peso, `hash % total`.
- Assim, **o mesmo nome sempre recebe o mesmo tamanho**: recarregar a página não troca o tamanho.
- No plano B a divisão é estatística, não exata. Com 70 nomes de teste deu M 41 / G 29.

## Publicação atual

- Hoje a página está publicada como artifact do Claude: https://claude.ai/artifact/YDxcDHQUpnu13uL4sshyuX (pública, "Qualquer pessoa com o link").
- Arquivos publicados: `index.html`, `convite.mp4`, `poster.jpg`, `poster_end.jpg`.
- Envio aos convidados: o vídeo `convite_juan.mp4` + texto + link, por lista de transmissão ou grupo do WhatsApp.
- **Em andamento: migrar a hospedagem para a Vercel** (`https://cha-do-principe-juan.vercel.app`; se esse nome não estiver livre, troque as URLs do Open Graph no `index.html` e no `convite.ics`) (seção abaixo). Quando o link da Vercel estiver no ar, ele passa a ser o link enviado aos convidados.

## Hospedagem na Vercel

O site é **estático** (HTML + vídeo + imagens): não precisa de framework, build nem servidor. A Vercel serve a pasta `site/` como está.

### Estrutura do que vai para o ar

```
site/
├── index.html
├── convite.mp4        (~5 MB)
├── poster.jpg
├── poster_end.jpg
├── og.jpg             ← NOVO: imagem de pré-visualização do link no WhatsApp (1200×630)
└── vercel.json        ← NOVO (opcional): cache dos arquivos de mídia
```

Os caminhos do `index.html` já são relativos (`convite.mp4`, `poster.jpg`...), então funcionam sem ajuste.

### Opção A – Pelo GitHub (recomendada: cada `git push` atualiza o site)

1. Crie um repositório (ex.: `convite-cha-juan`) e suba o projeto.
2. Em vercel.com → **Add New… → Project** → importe o repositório.
3. Configurações do projeto:
   - **Framework Preset:** `Other`
   - **Root Directory:** `site`
   - **Build Command:** vazio · **Output Directory:** vazio (ou `.`)
4. **Deploy.** A Vercel gera um endereço `https://<nome-do-projeto>.vercel.app`.
5. Se quiser um nome melhor, troque em **Settings → Domains** (ex.: `cha-do-principe-juan.vercel.app`, se estiver livre) ou ligue um domínio próprio.

### Opção B – Pela linha de comando

```bash
npm i -g vercel
cd site
vercel          # primeiro deploy (cria o projeto e um link de preview)
vercel --prod   # publica na URL de produção
```

### `vercel.json` (opcional)

Cache longo para o vídeo e as imagens, e cache curto para o HTML (assim as correções no texto aparecem logo):

```json
{
  "headers": [
    {
      "source": "/(.*)\\.(mp4|jpg)",
      "headers": [{ "key": "Cache-Control", "value": "public, max-age=604800" }]
    },
    {
      "source": "/",
      "headers": [{ "key": "Cache-Control", "value": "public, max-age=0, must-revalidate" }]
    }
  ]
}
```

> Se trocar o vídeo depois, mude o nome do arquivo (ex.: `convite-v2.mp4`) e atualize o `src` no `index.html`, para ninguém ficar com a versão antiga no cache.

### Pré-visualização bonita no WhatsApp (Open Graph)

Sem estas tags, o WhatsApp mostra o link "pelado". Adicione no `<head>` do `index.html`, logo depois do `<title>`, trocando `SEU-DOMINIO` pela URL final da Vercel. **A imagem precisa de URL absoluta.**

```html
<meta name="description" content="Domingo, 10 de janeiro de 2027, a partir das 15h. Toque para ver o convite e confirmar presença.">
<meta property="og:type" content="website">
<meta property="og:title" content="Chá de Bebê do Juan">
<meta property="og:description" content="10 de janeiro de 2027, a partir das 15h · Condomínio Gran Village, SBC/SP. Toque para ver o convite e confirmar presença.">
<meta property="og:image" content="https://SEU-DOMINIO.vercel.app/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:url" content="https://SEU-DOMINIO.vercel.app/">
<meta property="og:locale" content="pt_BR">
```

O `og.jpg` já foi gerado (1200×630, ~50 KB) com o cartão do Juan sobre um fundo desfocado. Para refazer:

```bash
# quadro de 24 s (cartão completo), centralizado e ajustado para 1200x630 com fundo desfocado
ffmpeg -ss 24 -i referencia/convite_juan.mp4 -frames:v 1 -filter_complex \
 "[0]scale=1200:-1,crop=1200:630,boxblur=20[bg];[0]scale=-1:630[fg];[bg][fg]overlay=(W-w)/2:0" \
 -q:v 4 site/og.jpg
```

> O WhatsApp guarda a pré-visualização em cache. Teste o link com um contato antes de mandar para todos. Se a imagem não aparecer, confira a URL absoluta do `og:image`.

### Checklist depois do deploy

- [ ] Abrir o link no celular (Android e iPhone): o vídeo toca com som depois do toque em "Abrir convite".
- [ ] "Pular vídeo" leva ao cartão de confirmação.
- [ ] Preencher nome + RG → o tamanho aparece (M ou G) → o botão abre o WhatsApp com a mensagem certa para `5511985438890`.
- [ ] Testar com parceiro(a) preenchido e em branco.
- [ ] "Não poderei ir" abre o WhatsApp com a mensagem de ausência.
- [ ] Colar o link numa conversa do WhatsApp e conferir a miniatura (Open Graph).
- [ ] Atualizar a mensagem-convite com o novo link:

```
Você está convidado(a) para o Chá de Bebê do Juan! 💙
📅 10 de janeiro de 2027, a partir das 15h
📍 Av. Moinho Fabrini, nº 339 – Condomínio Gran Village, Salão de Festas – SBC/SP
Toque no link para ver o convite, descobrir o seu tamanho de fralda e confirmar presença: https://cha-do-principe-juan.vercel.app
```

### Observações

- O plano gratuito (Hobby) da Vercel atende bem um convite pessoal com ~70 convidados.
- Se alguém já recebeu o link do artifact do Claude, ele continua funcionando. Só lembre que as correções feitas na Vercel não aparecem lá, e vice-versa: escolha um link oficial e use só ele.
- Mantenha a página sem guardar RG em lugar nenhum (como está hoje). Se no futuro entrar um backend na Vercel (ex.: Vercel Functions + banco), proteja esses dados e apague depois do evento.

## Backend de confirmações (Vercel Functions + Upstash Redis)

- `POST /api/rsvp` `{nome, rg, nome2, rg2}` → `{tam}`. Grava no Redis o hash `rsvp:<nome normalizado>` (nome, rg, nome2, rg2, tam, criado, atualizado), o conjunto `rsvps` e os contadores `counts`.
- `GET /api/export` → CSV (UTF-8 com BOM, separador `;`, abre direto no Excel). `?resumo=1` → totais. `DELETE` → apaga tudo. Todas exigem `Authorization: Bearer <ADMIN_PASSWORD>`.
- `admin.html` (`/admin`): pede a senha, mostra os totais (confirmações, pessoas, pacotes M/G por cota), baixa o CSV da portaria e tem o botão **Apagar todos os dados**.
- "Não poderei ir" continua só no WhatsApp (não é gravado).

**Configurar na Vercel**
1. Project → **Storage** → **Create Database** → Marketplace **Upstash** → **Redis** (plano grátis) → conectar ao projeto. Isso cria `KV_REST_API_URL` e `KV_REST_API_TOKEN`.
2. Project → **Settings → Environment Variables** → `ADMIN_PASSWORD` com uma senha forte (não há limite de tentativas).
3. Fazer um novo deploy (as variáveis só valem para deploys feitos depois).

**Testar localmente** (precisa do Node.js 18+): `cd site && npx vercel link && npx vercel env pull .env.local && npx vercel dev` → http://localhost:3000 e http://localhost:3000/admin.

**Privacidade:** os RGs ficam no Redis só até o evento. Depois do chá, baixe o CSV (se precisar) e use **Apagar todos os dados** no `/admin`. Apague também as confirmações de teste antes de mandar o link aos convidados.

## Ideias para melhorar (no Claude Code)

Já feito: Vercel + Open Graph, contagem exata com backend, lista da portaria (CSV), "Adicionar à agenda", "Como chegar" e máscara de RG.


- **Distribuição exata de tamanhos:** um backend simples (Vercel Functions + Supabase/Vercel KV, ou uma planilha via Apps Script) que conte as confirmações e entregue o tamanho que está faltando. Também pode guardar a lista de convidados e RGs para a portaria.
- **Lista para a portaria:** exportar as confirmações (nome, RG, parceiro) em CSV/planilha.
- **Link por convidado:** `#maria-silva` para preencher o nome e fixar o tamanho.
- **Botão "Adicionar à agenda"** (arquivo .ics ou link do Google Agenda) e **"Como chegar"** (link do Google Maps).
- Máscara de formatação no campo RG.
- **Privacidade:** a página atual não guarda RG em lugar nenhum, porque os dados só vão na mensagem do WhatsApp. Se for adicionar um backend, proteger esses dados (acesso restrito, apagar depois do evento).
