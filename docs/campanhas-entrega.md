# Campanhas sazonais: entrega

Visão técnica do que foi construído. Para usar o painel, veja o [guia](campanhas-guia.md); para publicar, o [roteiro](campanhas-publicacao.md); para o formato exato de cada campo, o [contrato](campanhas-contrato.md).

## Como funciona

```
Painel (/admin/campanhas) ──► /api/admin/campaigns ──► PostgreSQL
                                                          │
Loja ◄── cache local ◄── GET /api/campaigns/active ◄── cache da API
 │
 └──► POST /api/orders (expectedTotal) ──► recalcula tudo pelo banco
```

- **Situação sem agendador:** o banco guarda só o que o admin decidiu (rascunho, publicada, desativada, arquivada). Agendada, no ar e encerrada saem das datas, na hora da consulta.
- **A loja nunca depende da campanha:** se a busca falhar, vale o cache ainda válido ou o tema padrão. O catálogo não espera por ela.
- **Troca na hora certa:** a API informa `nextChangeAt` e a loja agenda a nova consulta para esse instante. Uma campanha em cache sai do ar no fim dela, mesmo sem internet.
- **Produtos por ID:** a campanha traz só os IDs; a loja cruza com o catálogo que já carregou.

## Preço promocional

1. O preço cadastrado (`price`, `originalPrice`) **nunca é alterado**.
2. Uma regra só, `CampaignPricing` na API, atende a resposta pública e o pedido. O desconto próprio do produto substitui o da coleção; entre coleções, vale o menor preço; nada se soma. Meio centavo arredonda para cima.
3. A loja põe o preço por cima do catálogo e do carrinho **na hora de mostrar** (`src/lib/campaign/prices.ts`). Catálogo em cache e carrinho guardam só o cadastrado, então nada precisa ser desfeito no fim.
4. O pedido ignora preços enviados pelo cliente e lê a campanha do banco. Se o total que a pessoa viu (`expectedTotal`) for diferente do calculado, a API responde `409 price_changed` e não grava nada.

## Banco

| Migration | O que faz |
|---|---|
| `V10` | Cria `campaigns`, `campaign_collections` e `campaign_collection_products` |
| `V11` | Impede duas publicadas de mesma prioridade com períodos sobrepostos |
| `V12` | Acrescenta `discount_type` e `discount_value` (opcionais) às coleções e aos produtos delas |

```
campaigns 1 ──► N campaign_collections 1 ──► N campaign_collection_products N ──► 1 products
```

- `campaigns`: nome, descrição, tipo, status, período, prioridade, `theme` e `content` (JSONB), versão e autoria.
- Excluir uma campanha apaga as coleções dela, nunca os produtos.
- Nada muda em `products`, `orders` ou `users`.

## Onde está o código

**API** (`com.example.fausto_importados_api`)

| Parte | Arquivos novos |
|---|---|
| Rotas | `controller/CampaignController`, `PublicCampaignController` |
| Regras | `services/CampaignService`, `CampaignConflictGuard`, `CampaignPublishRequirements`, `Campaign*Validator`, `CampaignCatalog`, `CampaignImageService`, `CampaignAction` |
| Campanha no ar | `services/ActiveCampaignService`, `ActiveCampaignCache`, `PublicCampaignService` |
| Preço | `services/CampaignPricing`, `model/Discount`, `model/enums/DiscountType` |
| Dados | `model/Campaign*`, `model/campaign/`, `repository/Campaign*`, `dto/campaign/`, `mapper/CampaignMapper` |
| Validação e histórico | `dto/validation/`, `exception/FieldValidationException`, `audit/CampaignAuditDiff` |

Modificados: `OrderService`, `OrderMapper` e `CreateOrderDTO` (preço e `expectedTotal`), `ProductService` (renova o cache da campanha), `UploadController` (pasta `campaigns`), `SecurityConfig`, `RateLimitFilter`, `ReauthInterceptor`, auditoria e tratamento de erros.

**Site** (`src/`)

| Parte | Arquivos novos |
|---|---|
| Busca, validação, cache, tema, prévia e preços | `lib/campaign/`, `lib/pricing.ts` |
| Loja | `component/Campaign*.tsx`, `StoreHeader`, `StoreHero`, `StoreTopBar` |
| Painel (baixado só por administradores) | `admin/campaigns/` (`theme/`, `content/`, `collections/`, `history/`), `admin/images/` |

Modificados: `Store.tsx`, `Cart.tsx`, `ProductCard.tsx`, `Admin.tsx`, `App.tsx`, `routes.ts`, `vercel.json`, `index.html` (tema antes do primeiro paint) e `index.css`.

A lista completa sai de `git diff --stat main <branch>` em cada repositório. O resultado de cada etapa está em [campanhas-sazonais-tasks.md](campanhas-sazonais-tasks.md).

## Testes

| | Resultado em 24/12/2026 |
|---|---|
| API | 756 testes, nenhuma falha, nenhum pulado (PostgreSQL 16 e Redis temporários) |
| Site | 1061 testes; lint e build sem erros |
| Preço, ponta a ponta | API, banco e site rodando juntos, no Chrome: descontos criados pelo painel; R$ 689,42 no carrinho, na mensagem do WhatsApp e no pedido gravado; campanha desativada com o carrinho aberto → pedido recusado, novo total R$ 769,90, gravado igual |
| Campanha sem desconto, ponta a ponta | T39 (23/12/2026), 75 verificações |

**Não testado:** produção (Render, Neon e Vercel), que fica na T40; aparelho real e leitor de tela.

## Limitações conhecidas

- **Atraso para aparecer:** quem abre a loja recebe a versão atual. Uma página já aberta muda sozinha no início e no fim marcados; ao **desativar ou editar**, só quando a pessoa recarrega ou volta para a aba. O preço está protegido: o pedido é conferido no envio.
- **Mais de uma instância da API:** uma mudança feita por outra instância pode levar até 2 minutos para chegar à loja. O pedido não é afetado, porque lê o banco.
- **API fora do ar no envio:** como já era, a venda segue pelo WhatsApp sem o pedido ser gravado, com o valor que a pessoa viu. Confira o valor nesses casos.
- **Site antigo em cache:** uma aba aberta antes da publicação não envia `expectedTotal`, então não há a conferência do total. O pedido é gravado com o preço certo, mas a pessoa pode ter visto o cadastrado.
- **Imagens órfãs:** trocar ou excluir uma imagem não a apaga do Cloudinary. Ficam na pasta `campaigns`; limpe pelo painel do Cloudinary quando incomodar, conferindo antes se nenhuma campanha a usa.
- **Compartilhar link:** a prévia em WhatsApp e redes sociais mostra só o título padrão do site, nunca o banner da campanha: o site não tem imagem de compartilhamento, e os robôs delas não executam JavaScript.
- **API dormindo:** no Render, a primeira visita depois de um tempo parado pode levar cerca de 1 minuto. A loja mostra o que tem em cache, e a campanha aparece quando a API responder.
- **Relatório de vendas:** o item vendido com desconto entra como "em promoção", mas não guarda de qual campanha veio.

Bugs conhecidos que podem esperar: [correcoes-futuras.md](correcoes-futuras.md) nos dois repositórios.
