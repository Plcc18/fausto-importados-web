# Campanhas Sazonais: contrato da API

> **Status:** aprovado (T03, 26/11/2026). Documento único para `fausto-importados-api` e `fausto-importados-web`.
> Decisões de produto em `campanhas-sazonais-tasks.md` (T02). Mudou aqui, muda nos dois repositórios.

## 1. Convenções gerais

Seguem o que a API já faz hoje.

| Tema | Regra |
|---|---|
| Nomes | JSON em `camelCase`. Valores de enum em MAIÚSCULAS (como `category` dos produtos). |
| IDs | UUID em texto. |
| Datas | ISO-8601 com fuso, sempre em UTC na resposta: `"2026-11-28T03:00:00Z"`. O banco guarda `TIMESTAMPTZ`. O painel mostra e recebe datas no horário de `America/Fortaleza` (UTC−03:00, sem horário de verão) e converte. |
| Textos | Texto puro. A API rejeita `<` e `>` em qualquer campo de texto (sem HTML). Nos textos de `content`, rejeita também quebras de linha e caracteres de controle. Tamanhos contados em caracteres, depois de remover espaços das pontas (um emoji conta como um). |
| Normalização | A API grava sem espaços nas pontas; texto vazio vira `null` e lista ausente em `content` vira `[]`. Propriedades fora do contrato são ignoradas. |
| Ausência | Campo opcional sem valor vem como `null` (não é omitido), para o front tratar um caso só. |
| Paginação | `PagedModel` do Spring, igual a `/api/admin/audit`: `{ "content": [...], "page": { "size", "number", "totalElements", "totalPages" } }`. `page` começa em 0; `size` padrão 20, máximo 100. |
| Edição concorrente | Toda escrita sobre uma campanha existente envia a `version` lida. Diferente da atual → `409 version_conflict`; ausente → `428 version_required`. |
| Repetição | `POST` que cria algo (criar, duplicar) exige `Idempotency-Key`. Mesma chave → mesma resposta, sem criar de novo. No front: `src/lib/idempotency.ts`. |
| 2FA | Ações marcadas com 🔐 exigem o header `X-Reauth` (prova de `POST /auth/reauth`, vale 5 min). Sem ele → `403 reauth_required`. No front: `sensitiveFetch`. |
| Acesso | Tudo em `/api/admin/**` é só `ADMIN`. `/api/campaigns/active` é público. |

### Formato de erro

O mesmo de hoje (`GlobalExceptionHandler`), com um campo novo, `fields`, só nos erros de validação:

```json
{
  "timestamp": "2026-11-27T14:03:11Z",
  "code": "validation_failed",
  "error": "Há campos inválidos.",
  "message": "Há campos inválidos.",
  "fields": [
    { "field": "theme.dark.primary", "message": "Use uma cor no formato #RRGGBB." },
    { "field": "collections[0].slug", "message": "Já existe outra coleção com este identificador." }
  ]
}
```

`field` usa o caminho do JSON (com `[índice]` em listas), para o painel mostrar a mensagem junto do campo certo (T31). As regras de campo vêm todas juntas; já um valor com tipo errado ou fora de um enum interrompe a leitura, e `fields` traz só o primeiro.

| `code` | Status | Quando |
|---|---|---|
| `validation_failed` | 400 | Algum campo inválido (ver `fields`). |
| `invalid_data` | 400 | O corpo não é um JSON válido. |
| `price_changed` | 409 | Só em `POST /api/orders`: o total que o cliente viu não é o calculado agora (ver §7.6). |
| `not_found` | 404 | Campanha inexistente (ou arquivada, nas rotas que não as aceitam). |
| `version_required` | 428 | Faltou `version`. |
| `version_conflict` | 409 | Outra pessoa alterou a campanha. O painel recarrega; nunca sobrescreve. |
| `invalid_transition` | 409 | Ação não permitida no estado atual (ex.: publicar uma arquivada). |
| `campaign_conflict` | 409 | Período sobreposto com outra campanha publicada de mesma prioridade. Traz `conflictingCampaign: { id, name, startsAt, endsAt }`. |
| `publish_requirements` | 422 | Faltam campos obrigatórios para publicar (ver §6). Usa `fields`. |
| `reauth_required` | 403 | Ação 🔐 sem `X-Reauth` válido. |
| `idempotency_key_required` | 400 | `POST` de criação sem `Idempotency-Key`. |
| `idempotency_key_reused` | 422 | Mesma `Idempotency-Key` com outro corpo. O front gera uma chave nova por ação (`createIdempotencyKeys`). |

## 2. Enums

**`CampaignType`**: `BLACK_FRIDAY`, `CHRISTMAS` (Natal), `EASTER` (Páscoa), `VALENTINES_DAY` (Namorados), `MOTHERS_DAY`, `FATHERS_DAY`, `CONSUMER_DAY` (Dia do Consumidor), `STORE_ANNIVERSARY`, `CUSTOM`.

**`CampaignStatus`**: o que o admin decidiu; é o único estado gravado no banco.
`DRAFT` · `PUBLISHED` · `DISABLED` · `ARCHIVED`

**`CampaignPhase`**: calculada pela API a cada leitura, só para `PUBLISHED` (nas demais vem `null`):
`SCHEDULED` (antes do início) · `ACTIVE` (dentro do período) · `EXPIRED` (depois do fim)

O início é inclusivo e o fim é exclusivo: ativa quando `startsAt <= agora < endsAt`.

**`DecorationType`**: catálogo fechado (T25), sem CSS ou script livre:
`SNOW`, `SPARKLES`, `HEARTS`, `RIBBONS`, `CONFETTI`, `STARS`

**`ButtonStyle`**: `PRIMARY`, `SECONDARY`

## 3. Tipos básicos

### `Color`
Texto `#RRGGBB` (6 dígitos hexadecimais, sem transparência). Regex: `^#[0-9A-Fa-f]{6}$`.

### `Link`
Texto de até 300 caracteres, de um destes tipos:
- caminho interno: começa com `/` e não com `//` (ex.: `/?colecao=ofertas`, `/#colecao`);
- endereço externo: começa com `https://`.

Qualquer outra coisa é rejeitada (`javascript:`, `data:`, `http://`, `//site.com`, espaços, quebras de linha). Também são rejeitados `\`, `<`, `>`, caracteres invisíveis e endereço `https://` sem servidor ou com `usuario@`.

### `Image`
```json
{ "url": "https://res.cloudinary.com/<cloud>/image/upload/v1/campaigns/banner.webp", "alt": "Frascos com laço vermelho", "width": 1920, "height": 640 }
```
| Campo | Regra |
|---|---|
| `url` | Obrigatório, até 500 caracteres. Só arquivos enviados ao Cloudinary do projeto: `https://res.cloudinary.com/<CLOUDINARY_NAME>/image/upload/` (`/image/fetch/` é recusado, assim como `..` no caminho). |
| `alt` | Obrigatório, 1 a 150 caracteres. |
| `width`, `height` | Inteiros > 0, ou `null`. Usados para reservar espaço e não deslocar o layout (T23). O upload de banners (T15) passa a devolvê-los. |

## 4. Objetos da campanha

### 4.1 `theme`
```json
{
  "dark": {
    "background": "#0B0B0F",
    "foreground": "#F5F1E8",
    "primary": "#C1121F",
    "primaryForeground": "#FFFFFF",
    "accent": "#1F1F27",
    "surface": null,
    "mutedForeground": null,
    "border": null,
    "badge": "#C1121F",
    "badgeForeground": "#FFFFFF",
    "gold": null
  },
  "light": null
}
```
- `dark` é obrigatório; `light` é opcional (`null` → a loja usa o tema claro padrão no modo claro). Decisão T02.
- Em cada paleta, **obrigatórios**: `background`, `foreground`, `primary`, `primaryForeground`, `accent`. **Opcionais** (`null` → valor padrão da loja): `surface`, `mutedForeground`, `border`, `badge`, `badgeForeground`, `gold`.
- `gold`: `null` mantém o dourado da marca; se informado, `{ "hi", "mid", "lo", "deep" }`, todos `Color`.

Correspondência com as CSS Variables de `src/index.css` (aplicadas pelo módulo da T18):

| Campo | Variáveis |
|---|---|
| `background` | `--background` |
| `foreground` | `--foreground`, `--card-foreground`, `--popover-foreground` |
| `surface` | `--card`, `--popover` |
| `primary` / `primaryForeground` | `--primary` / `--primary-foreground`, `--ring` |
| `accent` | `--accent`, `--secondary`, `--muted` |
| `mutedForeground` | `--muted-foreground` |
| `border` | `--border`, `--input` |
| `badge` / `badgeForeground` | `--campaign-badge` / `--campaign-badge-foreground` (tokens novos, T19) |
| `gold.*` | `--gold-hi`, `--gold-mid`, `--gold-lo`, `--gold-deep` |

### 4.2 `content`
```json
{
  "topBar": { "text": "Black Friday: até 40% em perfumes selecionados", "link": "/?colecao=ofertas" },
  "hero": {
    "title": "Black Friday Fausto",
    "subtitle": "Os importados mais desejados com condições especiais.",
    "imageDesktop": { "url": "...", "alt": "...", "width": 1920, "height": 640 },
    "imageMobile": null,
    "buttons": [
      { "label": "Ver ofertas", "link": "/?colecao=ofertas", "style": "PRIMARY" }
    ]
  },
  "promoImages": [
    { "image": { "url": "...", "alt": "...", "width": 800, "height": 800 }, "link": "/?colecao=mais-vendidos" }
  ],
  "decorations": ["SPARKLES"]
}
```
| Campo | Regra |
|---|---|
| `topBar` | `null` → mantém a faixa atual da loja. `text`: 1 a 120. `link`: `Link` ou `null`. |
| `hero` | `null` → mantém o hero atual. `title`: 1 a 80 (vira o único `h1`). `subtitle`: até 160 ou `null`. `imageDesktop`: `Image` obrigatória. `imageMobile`: `Image` ou `null` (usa a desktop). `buttons`: 0 a 2. |
| `buttons[]` | `label`: 1 a 30. `link`: `Link`. `style`: `ButtonStyle`. |
| `promoImages` | 0 a 6 itens. `link`: `Link` ou `null`. |
| `decorations` | 0 a 3 valores de `DecorationType`, sem repetição. |

### 4.3 `collections`
```json
[
  {
    "id": "8c1d…",
    "title": "Ofertas Black Friday",
    "slug": "ofertas",
    "position": 0,
    "discount": { "type": "PERCENT", "value": 20 },
    "products": [
      { "productId": "3f2a…", "position": 0, "discount": null },
      { "productId": "9b7e…", "position": 1, "discount": { "type": "FIXED", "value": 15.5 } }
    ]
  }
]
```
| Campo | Regra |
|---|---|
| lista | 0 a 8 coleções. No `PUT`, lista ausente ou vazia remove todas (a edição substitui o documento inteiro). |
| `id` | Gerado pela API. Ao salvar, coleção sem `id` é nova; coleção existente que não vier na lista é removida. Um `id` só vale para coleção da própria campanha, uma vez; na criação, nenhum. |
| `title` | 1 a 60. |
| `slug` | Identificador do link `/?colecao=<slug>`. 1 a 40, regex `^[a-z0-9]+(-[a-z0-9]+)*$`, único dentro da campanha. Pode ser trocado entre coleções na mesma edição. |
| `position` | Ordem de exibição, 0 em diante. A API ordena pelo valor enviado (ausente vale o índice na lista; empate mantém a ordem da lista) e renumera em sequência ao salvar. Vale para coleções e para produtos. |
| `products` | 0 a 60 itens. `productId` precisa existir e não pode repetir na mesma coleção (pode estar em mais de uma). Produto desativado é aceito, mas a resposta pública o omite. A coleção pública pode ficar sem produtos. |
| `discount` | Na coleção e em cada produto dela: `Discount` (§4.5) ou `null`. Ausente = `null`. |

Produtos aparecem só como ID: a loja cruza com o catálogo que já carregou (T24), sem requisição por produto.

### 4.4 Dados gerais
| Campo | Regra |
|---|---|
| `name` | 3 a 80. Interno (painel); não vai para a resposta pública. |
| `description` | Até 500 ou `null`. Interno. Aceita várias linhas. |
| `type` | `CampaignType`. |
| `priority` | Inteiro de 0 a 100. Padrão 0. Maior vence (T02). |
| `startsAt`, `endsAt` | Datas (§1), entre os anos 2000 e 2100. `endsAt` > `startsAt`; duração máxima de 120 dias. Podem ser `null` em rascunho. |

### 4.5 `Discount` (T42)
```json
{ "type": "PERCENT", "value": 20 }
```
- `type`: `PERCENT` (`value` inteiro de 1 a 90) ou `FIXED` (`value` em reais, **quanto sai do preço**, com até 2 casas, maior que zero e menor que o preço).
- Parte do `price` cadastrado, não do `originalPrice`. Nunca altera nenhum dos dois.
- Numa coleção, o desconto próprio do produto **substitui** o da coleção. Um `FIXED` na coleção precisa ser menor que o preço de cada produto dela sem desconto próprio.
- **Sem acúmulo:** produto em mais de uma coleção fica com o menor preço entre elas.
- Arredondado para centavos, com meio centavo para cima.
- Se o preço cadastrado mudar depois e o desconto não couber mais (preço zero, negativo ou igual), ele é ignorado e vale o preço normal.
- Erros em `fields`: `collections[i].discount.type`, `collections[i].discount.value` e os mesmos em `collections[i].products[j].discount`.
- Só vale enquanto a campanha é a que está no ar (§7.1). `duplicate` copia os descontos.

## 5. Representações

### 5.1 `CampaignInput`: corpo de criar e editar
```json
{
  "name": "Black Friday 2026",
  "description": null,
  "type": "BLACK_FRIDAY",
  "priority": 10,
  "startsAt": "2026-11-27T03:00:00Z",
  "endsAt": "2026-12-01T03:00:00Z",
  "theme": { "dark": { … }, "light": null },
  "content": { … },
  "collections": [ … ],
  "version": 3
}
```
- A edição substitui o documento inteiro (campos, tema, conteúdo e coleções) numa única operação. Assim uma `version` protege tudo e não existe meio-salvamento.
- `version` não vai na criação.
- Rascunho aceita campos incompletos (§6), mas os que vierem precisam ser válidos.

### 5.2 `CampaignDetail`: resposta do painel
Tudo de `CampaignInput`, mais:
```json
{
  "id": "5e0c…",
  "status": "PUBLISHED",
  "phase": "SCHEDULED",
  "version": 4,
  "createdAt": "…", "updatedAt": "…",
  "createdBy": "admin@fausto.com", "updatedBy": "admin@fausto.com",
  "publishedAt": "…"
}
```

### 5.3 `CampaignSummary`: item da listagem
```json
{
  "id": "5e0c…", "name": "Black Friday 2026", "type": "BLACK_FRIDAY",
  "status": "PUBLISHED", "phase": "ACTIVE", "priority": 10,
  "startsAt": "…", "endsAt": "…", "updatedAt": "…", "updatedBy": "admin@fausto.com",
  "collectionCount": 2, "version": 4
}
```

### 5.4 `PublicCampaign`: o que a loja recebe
Só o necessário para exibir. Nunca leva `name`, `description`, `priority`, autores nem rascunhos.
```json
{
  "id": "5e0c…",
  "type": "BLACK_FRIDAY",
  "startsAt": "…",
  "endsAt": "…",
  "updatedAt": "…",
  "theme": { … },
  "content": { … },
  "collections": [
    { "title": "Ofertas Black Friday", "slug": "ofertas", "position": 0, "productIds": ["3f2a…", "9b7e…"] }
  ],
  "prices": [ { "productId": "3f2a…", "price": 79.9 } ]
}
```
`productIds` já vem na ordem certa e sem produtos desativados; pode vir vazio.

`prices` traz o preço promocional já calculado, só dos produtos ativos que ficam mais baratos (`[]` se nenhum). Pode mudar sem o `updatedAt` mudar, porque depende do preço cadastrado. O front mostra o `price` cadastrado como preço riscado e nunca guarda o promocional no catálogo em cache nem no carrinho.

Em `/api/campaigns/active`, `type`, `startsAt`, `endsAt` e `theme` sempre vêm preenchidos. Na prévia de um rascunho, os quatro podem ser `null`. `content` pode ser `null` nos dois casos, e `theme.light` também.

## 6. Requisitos para publicar

`publish`, `activate-now` e `reactivate` exigem (senão `422 publish_requirements`):
- `name`, `type`, `startsAt`, `endsAt`;
- `theme.dark` com os campos obrigatórios;
- `endsAt` no futuro;
- se houver `hero`, a `imageDesktop`.

Em `theme` e `content`, só o que está nesta lista pode faltar num rascunho. Os demais campos obrigatórios valem sempre que o objeto que os contém vier: por exemplo, `hero.title`, `topBar.text`, os quatro tons de `gold` e os cinco campos obrigatórios de `theme.light`.

## 7. Endpoints

### 7.1 Público

#### `GET /api/campaigns/active`
Sem autenticação. Responde sempre `200`:
```json
{
  "serverTime": "2026-11-27T14:00:00Z",
  "nextChangeAt": "2026-12-01T03:00:00Z",
  "campaign": { …PublicCampaign… }
}
```
- Qual aparece: entre as publicadas no período (`ACTIVE`), a de maior `priority`. Um empate (que a T08 impede) é resolvido sempre da mesma forma: início mais recente, depois a criada por último, depois o menor `id`.
- `campaign: null` → nenhuma ativa; a loja usa o tema padrão.
- `serverTime`: hora do servidor quando a resposta saiu. Para comparar com o relógio local (T17), ver "Relógio" abaixo.
- `nextChangeAt`: próximo instante em que a resposta muda sozinha (fim da ativa ou início da próxima agendada que passaria a vencer); `null` se nada estiver previsto. O front agenda a nova consulta para esse instante.
- Cabeçalhos: `Cache-Control: public, max-age=N`, com `N` = 60, ou menos quando `nextChangeAt` está a menos de 60 s. `ETag` fraco, que ignora `serverTime`; `If-None-Match` igual → `304`.
- Relógio: numa resposta que o navegador reaproveita (inclusive depois de um `304`) o corpo é o antigo, com o `serverTime` antigo. O front busca com `cache: "no-cache"` (sempre revalida) e usa o cabeçalho `Date`, exposto no CORS, como hora do servidor.
- Prazo: uma alteração pelo painel (campanha, ou produto editado, desativado ou reativado) vale no servidor na hora e chega a quem guardou a resposta em até 60 s. Uma alteração que não passe por esta instância da API chega em até 2 min.
- Limite: 120 requisições por minuto por IP (`429` com `Retry-After`), separado do limite geral da API.

### 7.2 Painel (`/api/admin/campaigns`, só `ADMIN`)

| Método e rota | O que faz | Corpo | Resposta | 🔐 |
|---|---|---|---|---|
| `GET /api/admin/campaigns` | Lista com filtros | — | `PagedModel<CampaignSummary>` | |
| `GET /api/admin/campaigns/{id}` | Detalhe | — | `CampaignDetail` | |
| `POST /api/admin/campaigns` | Cria rascunho (`Idempotency-Key`) | `CampaignInput` | `201 CampaignDetail` | |
| `PUT /api/admin/campaigns/{id}` | Edita | `CampaignInput` | `CampaignDetail` | 🔐 se `PUBLISHED` |
| `POST /api/admin/campaigns/{id}/publish` | Rascunho → publicada | `{ "version" }` | `CampaignDetail` | 🔐 |
| `POST /api/admin/campaigns/{id}/activate-now` | Publica (se rascunho) e antecipa `startsAt` para agora | `{ "version" }` | `CampaignDetail` | 🔐 |
| `POST /api/admin/campaigns/{id}/disable` | Tira do ar | `{ "version" }` | `CampaignDetail` | |
| `POST /api/admin/campaigns/{id}/reactivate` | Desativada → publicada | `{ "version" }` | `CampaignDetail` | 🔐 |
| `POST /api/admin/campaigns/{id}/duplicate` | Cópia como rascunho, sem datas (`Idempotency-Key`) | — | `201 CampaignDetail` | |
| `POST /api/admin/campaigns/{id}/archive` | Arquiva | `{ "version" }` | `CampaignDetail` | 🔐 |
| `DELETE /api/admin/campaigns/{id}?version=N` | Exclui | — | `204` | 🔐 |
| `GET /api/admin/campaigns/{id}/preview` | Prévia, qualquer status (T33) | — | mesmo formato de `/api/campaigns/active`, com `campaign` preenchida e `nextChangeAt` sempre `null` | |
| `GET /api/admin/campaigns/{id}/history` | Histórico (T34) | — | `PagedModel` no formato de `/api/admin/audit` | |

Filtros da listagem: `status`, `phase`, `type` (cada um aceita vários, separados por vírgula), `from` e `to` (campanhas cujo período cruza o intervalo), `q` (busca no nome), `page`, `size`. Ordem: `startsAt` decrescente, rascunhos sem data primeiro (empate: a criada por último primeiro).

- Filtros combinam entre si (todos precisam valer). `phase` só encontra publicadas. `from` e `to` são datas com fuso (§1), `to` exclusivo; campanha sem datas fica de fora quando algum dos dois é usado. `q` ignora maiúsculas, e `%` e `_` são texto comum.
- Valor inválido em `status`, `phase`, `type`, `from` ou `to` → `400 validation_failed`, com o nome do parâmetro em `fields`. `size` fora de 1 a 100 é ajustado para o limite.

### 7.3 Transições permitidas

| De ↓ / ação → | `publish` | `activate-now` | `disable` | `reactivate` | `archive` | `DELETE` | `PUT` |
|---|---|---|---|---|---|---|---|
| `DRAFT` | ✅ | ✅ | — | — | ✅ | ✅ | ✅ |
| `PUBLISHED` · `SCHEDULED` | — | ✅ | ✅ | — | — | ✅ | ✅ 🔐 |
| `PUBLISHED` · `ACTIVE` | — | — | ✅ | — | — | — | ✅ 🔐 |
| `PUBLISHED` · `EXPIRED` | — | — | — | — | ✅ | ✅ | — |
| `DISABLED` | — | — | — | ✅ | ✅ | ✅ | ✅ |
| `ARCHIVED` | — | — | — | — | — | ✅ | — |

- Fora da tabela → `409 invalid_transition`.
- Nas ações, a `version` vai no corpo (`{ "version": 3 }`) e, no `DELETE`, na URL. Ela é conferida antes do estado.
- `activate-now` muda `startsAt` para agora só se ele estiver vazio ou no futuro (um início que já passou é mantido). Como isso pode alongar a campanha, o limite de 120 dias é conferido de novo (`422 publish_requirements`, campo `endsAt`).
- `publishedAt` é a última vez que a campanha passou a `PUBLISHED` (`publish`, `activate-now` de rascunho ou `reactivate`). `activate-now` de uma agendada não o altera.
- `duplicate` vale para qualquer estado, inclusive arquivada. A cópia mantém nome, descrição, tipo, prioridade, `theme`, `content` e coleções com produtos (com ids novos); não leva datas nem `publishedAt`.
- `DELETE` vale para qualquer campanha que não esteja no ar (`PUBLISHED` · `ACTIVE`), que precisa ser desativada antes. Apaga a campanha e as coleções, não os produtos, e exige 2FA. O histórico não se perde: fica na auditoria (§7.5) e continua legível pelo `id` depois da exclusão.
- Campanha expirada não é editada; para repetir no ano seguinte, duplique.
- `PUT` nunca muda o `status`. Em campanha `PUBLISHED`, a edição precisa continuar atendendo a §6, inclusive `endsAt` no futuro (`422 publish_requirements`); para encerrar antes da hora, use `disable`. A `version` é conferida antes do estado e do 2FA.
- Conflito de período (`409 campaign_conflict`) é verificado em `publish`, `activate-now`, `reactivate` e no `PUT` de campanha publicada.
- Há conflito quando os períodos de duas campanhas publicadas de mesma prioridade se cruzam. Encostar não conflita (o fim de uma pode ser o início da outra). Publicadas já expiradas também contam: para usar o período, arquive a antiga ou mude as datas ou a prioridade. `conflictingCampaign` traz a de início mais antigo entre as que conflitam, e `message` já a cita com as datas no horário de Fortaleza.

### 7.4 Upload de banners (T15)
`POST /api/upload?folder=campaigns` (multipart, campo `file`), só `ADMIN`. JPEG, PNG ou WebP, até 5 MB (5.242.880 bytes); SVG é recusado. O tipo é conferido pelo conteúdo do arquivo, não pelo nome. Resposta: `{ "url", "width", "height" }`, que serve direto como `Image` (falta o `alt`).

| `code` | Status | Quando |
|---|---|---|
| `validation_failed` | 400 | `fields.file`: arquivo ausente, vazio, de outro tipo ou imagem corrompida. `fields.folder`: pasta diferente de `campaigns`. |
| `file_too_large` | 413 | Acima de 5 MB. Para arquivos muito grandes (cerca de 20 MB) a conexão pode cair antes da resposta: o painel também deve conferir o tamanho antes de enviar. |
| `upload_failed` | 502 | O Cloudinary não recebeu a imagem; dá para tentar de novo. |

O upload de produtos continua igual (sem `folder`, campo `image`, resposta `{ "url" }`), exceto pelo limite: era de 1 MB e passou a 5 MB, porque o limite de multipart é um só.

### 7.5 Histórico (T14, T34)
`GET /api/admin/campaigns/{id}/history?page=0&size=20` (máximo 100), do mais recente ao mais antigo. Cada item é como em `/api/admin/audit`: `id`, `occurredAt`, `actorId`, `actorEmail`, `action`, `entityType` (`CAMPAIGN`), `entityId`, `outcome`, `ip`, `userAgent` e `details`.

- `action`: `CAMPAIGN_CREATED`, `CAMPAIGN_UPDATED`, `CAMPAIGN_PUBLISHED`, `CAMPAIGN_ACTIVATED`, `CAMPAIGN_DISABLED`, `CAMPAIGN_REACTIVATED`, `CAMPAIGN_ARCHIVED`, `CAMPAIGN_DUPLICATED` ou `CAMPAIGN_DELETED`. Só operações concluídas entram.
- `details` é um **texto** com JSON:

```json
{
  "name": "Black Friday 2026", "status": "PUBLISHED", "version": 4,
  "changes": {
    "status": { "from": "DRAFT", "to": "PUBLISHED" },
    "theme.dark.primary": { "from": "#000000", "to": "#C1121F" },
    "content.hero.buttons[0].label": { "from": null, "to": "Ver ofertas" },
    "collections": {
      "added":   [ { "slug": "kits", "title": "Kits", "products": 3 } ],
      "removed": [ { "slug": "sobra", "title": "Sobra", "products": 1 } ],
      "changed": [ {
        "slug": "ofertas",
        "changes": { "title": { "from": "Ofertas", "to": "Ofertas Black Friday" },
          "discount": { "from": null, "to": { "type": "PERCENT", "value": 20 } } },
        "productDiscounts": { "count": 1, "items": [ { "id": "3f2a…", "from": null, "to": { "type": "FIXED", "value": 15.5 } } ] },
        "productsAdded": { "count": 25, "ids": [ "3f2a…" ] },
        "productsRemoved": { "count": 1, "ids": [ "9b7e…" ] },
        "productsReordered": true
      } ]
    }
  }
}
```
- `changes` usa o caminho do campo no JSON da campanha e traz só o que mudou; `null` = sem valor. Criação e cópia partem do vazio; exclusão termina no vazio. `sourceId` aparece em `CAMPAIGN_DUPLICATED`.
- Em `collections`, cada chave só aparece se houver algo. `ids` e `items` citam até 20 produtos; `count` é o total. `added` e `removed` também levam `discount` e `productDiscounts`, quando houver.
- Textos com mais de 500 caracteres são cortados. Se o registro passar do limite, os maiores valores viram `"[omitted]"` e vem `"truncated": true`.
- Um rascunho excluído continua com histórico. `404 not_found` só quando não há campanha nem registro.
- Os registros seguem a retenção da auditoria (`security.audit.retention`, padrão 1 ano).

### 7.6 Pedido (T42)
`POST /api/orders` continua público e ignora nomes, preços e `total` enviados. O preço de cada item é o cadastrado ou, se menor, o promocional da campanha no ar naquele instante, lida do banco. O item com desconto é gravado com `onSale: true`.

- `expectedTotal` (opcional): o total que a pessoa está vendo. Diferente do calculado → `409 price_changed` e nada é gravado. O front mantém o carrinho, não abre o WhatsApp, busca os preços de novo e pede nova confirmação.
- Ausente (site antigo): não há conferência; o pedido é gravado com o total calculado.

## 8. Impacto no front
- `/api/admin/campaigns` entra em `ADMIN_ONLY_MARKERS` (`src/build.test.ts`): nenhuma dessas chamadas pode ir no bundle público, nem a da prévia.
- Os tipos TypeScript (T16) nascem deste documento; a resposta de `/api/campaigns/active` é validada antes do uso e, se vier malformada, a loja fica no tema padrão.

## 9. Decisões e observações
- **Limites** (tamanhos de texto, 8 coleções, 60 produtos por coleção, 120 dias, 5 MB): aprovados como estão.
- **Desconto:** nas versões anteriores à T42, qualquer `discount` era recusado com `400 discount_not_supported`. Esse código não existe mais.
- **Para a T09:** o `PUT` exige 🔐 só quando a campanha está `PUBLISHED`. Como `@RequiresReauth` é fixo por rota, a API precisa fazer essa verificação dentro do serviço.
