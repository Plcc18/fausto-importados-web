# Publicar as campanhas em produção (T40)

**Estado em 31/12/2026:** a publicação foi feita **de uma vez só** (API e site, com as duas etapas juntas). A API está no ar desde **25/12** e o site, desde **31/12**. Falta a conferência com login no painel e a **campanha de teste** (seção 5). Cada passo abaixo diz o que foi verificado e como; o que não foi confirmado fica desmarcado.

Quem executa precisa de acesso ao GitHub, Render, Neon e Vercel. Cada merge na `main` é uma publicação: confirme o passo anterior antes de seguir.

**Ordem que não pode mudar:** banco com backup → API → site. O site novo funciona com a API antiga (sem campanhas), mas o painel não. A API nova funciona com o site antigo, **desde que ninguém crie desconto** até o site novo estar no ar: o site antigo mostraria o preço cadastrado e o pedido seria gravado com o promocional.

## O que vai junto

| Etapa | API | Site |
|---|---|---|
| Primeira (sem desconto) | PR #16 (`feat/campanhas-excluir-qualquer`), migrations V10 e V11 | PRs #51, #52 e #53, nesta ordem |
| Segunda (com desconto) | `feat/campanhas-t42-preco`, migration V12 | `feat/campanhas-t43-preco` |

O plano original publicava a primeira etapa antes da segunda. Foi escolhido levar tudo de uma vez: na API, o PR #18 (`dev` → `main`, "release: seasonal campaigns and promotional prices"), com as migrations V10, V11 e V12; no site, o PR #55 (`dev` → `main`, mesmo título).

**Janela de 6 dias:** de 25/12 (API nova) a 31/12 (site novo), o site antigo conviveu com a API nova. Nesse intervalo ninguém pode ter criado desconto (o painel antigo não tem essa tela). Confira na lista de campanhas, no passo 4, que ela está vazia.

## 1. Preparar

- [x] Levar os PRs da etapa para a `dev` de cada repositório (API #16 e #17; site #51 a #53 e os da segunda etapa).
- [ ] API: `./mvnw test` com PostgreSQL disponível e **nenhum teste pulado**. *Rodou com PostgreSQL e Redis temporários nas tasks T36 e T42; não conferido de novo na `main` publicada.*
- [x] Site: `pnpm test`, `pnpm lint` e `pnpm build` (passaram na T43; o build da Vercel de produção passou).
- [ ] No Render, conferir `REQUIRE_VERSION=true`, `REQUIRE_IDEMPOTENCY_KEY=true` e as variáveis do Cloudinary. *Não conferido; a API subiu sem erro com o perfil `prod`.*

## 2. Backup e conferência do banco

- [x] GitHub da API → *Actions → Database backup → Run workflow*. Rodou **25/12 às 01:31 UTC** (manual) e **às 12:08 UTC** (agendado), os dois com sucesso e antes do deploy (13:55 UTC). O backup agendado continua rodando todo dia.
- [ ] Anotar a hora. Na Neon, criar uma branch a partir da produção (`antes-campanhas`): é a volta mais rápida. *Não confirmado: depois do deploy, a branch só serve para consulta, não para voltar sem perder pedidos.*
- [ ] Rodar o preflight, só leitura: `psql "$DATABASE_URL" -f scripts/preflight-constraints.sql`. As consultas 1 e 2 precisam vir vazias. *Não confirmado; as migrations V10 a V12 passaram sem erro.*
- [ ] Produtos fora da regra de preço da T35, só leitura:

  ```sql
  SELECT id, name, price, original_price FROM products
   WHERE original_price IS NOT NULL AND original_price <= price;
  ```

  Cada um só volta a salvar pelo painel depois de corrigir ou apagar o preço original. Não impede a publicação. *Não confirmado: rode agora, é só leitura.*
- [ ] Recomendado: ensaiar as migrations subindo a API local apontada para uma branch descartável da Neon. *Não feito; o ensaio foi em PostgreSQL local (T04, T36, T42).*

## 3. API

- [x] PR `dev` → `main` na API (#18, integrado em 25/12 às 02:47 UTC). O deploy do Render ficou no ar em **25/12 às 13:57 UTC**.
- [x] No log do Render: `Current version of schema "public": 9`, depois `Successfully applied 3 migrations to schema "public", now at version v12`, no PostgreSQL 17.12 da Neon, sem erro. Se uma migration falhar, a API nova não sobe e a versão anterior continua no ar.
- [ ] Conferir no banco (a conferência foi pelo log, não por esta consulta):

  ```sql
  SELECT version, description, success FROM flyway_schema_history ORDER BY installed_rank DESC LIMIT 4;
  ```
- [x] `GET /api/campaigns/active` responde `200` com `"campaign": null` (conferido em 31/12).
- [ ] A loja atual continua normal: catálogo, login do painel e um pedido de teste (cancele depois). *Catálogo conferido em 31/12; login e pedido de teste, não.*

## 4. Site

- [ ] Abrir o preview da Vercel da `dev`: catálogo, `/entrar`, `/admin/campanhas` direto pela URL e uma URL inexistente dando 404. O preview só fala com a API se a origem dele estiver em `FRONTEND_URL`, e o login depende do proxy `/auth`. *O preview passou na Vercel; esta conferência manual não foi registrada.*
- [x] PR `dev` → `main` no site (#55, integrado em **31/12 às 16:17 UTC**, commit `2ba6eeb`). Deploy de produção da Vercel com sucesso. O endereço público é `https://fausto-importados.vercel.app` (o `perfume-vert.vercel.app` do campo "homepage" do repositório é outro site, antigo).
- [ ] Em produção: loja sem campanha igual à de antes, login com 2FA e a lista de campanhas vazia. *Sem login, conferido em 31/12 (páginas, cabeçalhos, 404, bundle sem rota administrativa, catálogo e rota de campanhas em 200, computador e celular, visitante barrado no painel). Falta o login com 2FA e a lista vazia.*

## 5. Campanha de teste (o "Pronto quando" da T40)

*Ainda não feita.* Como a segunda etapa (desconto) já está publicada, vale fazer em duas rodadas: primeiro a campanha **sem desconto**; depois uma segunda, só com o desconto.

Escolha um horário calmo: os clientes veem a campanha enquanto ela estiver no ar.

- [ ] Criar "Teste de produção" pelo [guia](campanhas-guia.md), com início em 10 minutos, fim em 25, tema discreto e uma coleção com 1 produto.
- [ ] Conferir a prévia e publicar. Fica **Agendada**.
- [ ] No início, a loja muda sozinha. Conferir também no celular.
- [ ] Na segunda etapa: 5% de desconto no produto. Card, carrinho, mensagem do WhatsApp e pedido no painel com o **mesmo valor**. Cancele o pedido.
- [ ] No fim, a loja e o preço voltam ao normal sozinhos.
- [ ] Repetir com **Ativar agora** e **Desativar**.
- [ ] Excluir a campanha e marcar a T40, com data e resultado.

## Como reverter

Do mais leve ao mais pesado. Pare no primeiro que resolver.

1. **Problema numa campanha:** botão **Desativar**. Loja e preços voltam ao normal na hora para quem abrir a loja.
2. **Problema no site:** Vercel → *Deployments* → versão anterior → *Promote to Production* (ou *Instant Rollback*). Antes, **desative qualquer campanha com desconto**.
3. **Problema na API:** Render → *Events* → *Rollback* para a versão anterior. O banco fica como está: V10 a V12 só acrescentam tabelas e colunas opcionais, que a versão anterior ignora. Para o rollback durar, reverta também o merge na `main`.
4. **Dados errados no banco:** só neste caso, restaurar o backup num banco **novo** e apontar a API para ele (`docs/OPERATIONS.md`, seção 11). Pedidos feitos depois do backup se perdem: exporte-os antes.

Não apague tabelas nem linhas do `flyway_schema_history` à mão.
