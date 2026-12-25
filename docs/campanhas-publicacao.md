# Publicar as campanhas em produção (T40)

Roteiro ainda **não executado**. Quem executa precisa de acesso ao GitHub, Render, Neon e Vercel. Cada merge na `main` é uma publicação: confirme o passo anterior antes de seguir.

**Ordem que não pode mudar:** banco com backup → API → site. O site novo funciona com a API antiga (sem campanhas), mas o painel não. A API nova funciona com o site antigo, **desde que ninguém crie desconto** até o site novo estar no ar: o site antigo mostraria o preço cadastrado e o pedido seria gravado com o promocional.

## O que vai junto

| Etapa | API | Site |
|---|---|---|
| Primeira (sem desconto) | PR #16 (`feat/campanhas-excluir-qualquer`), migrations V10 e V11 | PRs #51, #52 e #53, nesta ordem |
| Segunda (com desconto) | `feat/campanhas-t42-preco`, migration V12 | `feat/campanhas-t43-preco` |

O plano original publica a primeira antes da segunda. Como nada foi publicado ainda, também dá para levar tudo de uma vez: é uma publicação só, com mais mudanças juntas. Nos dois casos os passos são estes.

## 1. Preparar

- [ ] Levar os PRs da etapa para a `dev` de cada repositório.
- [ ] API: `./mvnw test` com PostgreSQL disponível e **nenhum teste pulado**.
- [ ] Site: `pnpm test`, `pnpm lint` e `pnpm build`.
- [ ] No Render, conferir `REQUIRE_VERSION=true`, `REQUIRE_IDEMPOTENCY_KEY=true` e as variáveis do Cloudinary.

## 2. Backup e conferência do banco

- [ ] GitHub da API → *Actions → Database backup → Run workflow*. Precisa terminar verde e com o artifact (`docs/OPERATIONS.md` da API, seção 11).
- [ ] Anotar a hora. Na Neon, criar uma branch a partir da produção (`antes-campanhas`): é a volta mais rápida.
- [ ] Rodar o preflight, só leitura: `psql "$DATABASE_URL" -f scripts/preflight-constraints.sql`. As consultas 1 e 2 precisam vir vazias.
- [ ] Produtos fora da regra de preço da T35, só leitura:

  ```sql
  SELECT id, name, price, original_price FROM products
   WHERE original_price IS NOT NULL AND original_price <= price;
  ```

  Cada um só volta a salvar pelo painel depois de corrigir ou apagar o preço original. Não impede a publicação.
- [ ] Recomendado: ensaiar as migrations subindo a API local apontada para uma branch descartável da Neon.

## 3. API

- [ ] PR `dev` → `main` na API. O Render publica e o Flyway migra ao subir.
- [ ] No log: `Successfully applied N migrations` e nenhum erro. Se uma migration falhar, a API nova não sobe e a versão anterior continua no ar.
- [ ] Conferir no banco:

  ```sql
  SELECT version, description, success FROM flyway_schema_history ORDER BY installed_rank DESC LIMIT 4;
  ```
- [ ] `GET /api/campaigns/active` responde `200` com `"campaign": null`.
- [ ] A loja atual continua normal: catálogo, login do painel e um pedido de teste (cancele depois).

## 4. Site

- [ ] Abrir o preview da Vercel da `dev`: catálogo, `/entrar`, `/admin/campanhas` direto pela URL e uma URL inexistente dando 404. O preview só fala com a API se a origem dele estiver em `FRONTEND_URL`, e o login depende do proxy `/auth`.
- [ ] PR `dev` → `main` no site.
- [ ] Em produção: loja sem campanha igual à de antes, login com 2FA e a lista de campanhas vazia.

## 5. Campanha de teste (o "Pronto quando" da T40)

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
