# Campanhas Sazonais: Tasks de implementação

**Como marcar:** troque `[ ]` por `[x]` quando a task atender ao "Pronto quando".

**Repositórios:** `API` = `fausto-importados-api` (Spring Boot + PostgreSQL) · `WEB` = `fausto-importados-web` (React + Vite)

**Ordem:** siga a numeração. Cada fase depende das anteriores.

---

## Fase 0: Preparação

- [x] **T01. Fechar o trabalho pendente e definir as branches** · `API` `WEB`
  - `feat/admin-security` da API (com as migrations `V8` e `V9`) concluída e integrada à `dev` e à `main`.
  - Branches: uma por task, criada a partir da `dev` (ex.: `feat/campanhas-t04-migration`), com PR para a `dev`. Sem branch longa de campanhas.
  - *Pronto quando:* os dois repositórios estão sem pendências, com testes passando antes de qualquer mudança.
  - *Resultado (26/11/2026):* API com 256 testes passando, inclusive os de PostgreSQL real (nenhum pulado); WEB com 235 testes, lint limpo.

- [x] **T02. Tomar as decisões de produto e arquitetura**
  - [x] Descontos: a campanha só destaca produtos (recomendado na primeira versão) ou também aplica preço promocional (habilita T42 e T43)?
    - **Decidido:** terá preço promocional, em duas etapas. A primeira versão só destaca produtos; T42 e T43 entram na segunda etapa. O contrato (T03) já reserva os campos de desconto, para a segunda etapa só acrescentar; as colunas no banco entram numa migration da própria T42.
  - [x] Tema claro/escuro: paleta escura obrigatória e clara opcional (recomendado) ou uma paleta única?
    - **Decidido:** paleta escura obrigatória e clara opcional.
  - [x] Alcance do tema: só páginas públicas, mantendo painel, login e telas de erro no padrão (recomendado)?
    - **Decidido:** só páginas públicas.
  - [x] Conflitos: bloquear períodos sobrepostos com a mesma prioridade; com prioridades diferentes, vence a maior (recomendado).
    - **Decidido:** conforme a recomendação.
  - [x] Status: gravar só rascunho, publicada, desativada e arquivada; calcular "agendada", "ativa" e "expirada" pelas datas, sem cron (recomendado).
    - **Decidido:** conforme a recomendação.
  - [x] Prévia: abrir a loja real em nova aba com `/?previa=<id>`, só para admin (recomendado; o site hoje bloqueia iframe).
    - **Decidido:** conforme a recomendação. O código da prévia só é carregado depois de confirmar o admin, para não entrar no bundle público (`build.test.ts`).
  - [x] Segurança: publicar ou excluir campanha exige nova confirmação 2FA?
    - **Decidido:** exige 2FA toda ação que coloca, muda ou tira conteúdo do ar de forma definitiva: publicar, ativar agora, reativar, editar campanha publicada, excluir e arquivar.
    - Sem 2FA: criar e editar rascunho, duplicar, prévia e desativar. Desativar fica livre por ser o "botão de emergência" para tirar do ar uma campanha errada.
  - *Pronto quando:* todas as respostas estão registradas neste arquivo.

- [x] **T03. Definir o contrato da API**
  - Descrever o JSON de `theme`, `content`, coleções, resposta pública e endpoints administrativos, com limites de cada campo.
  - Tipos de evento: Black Friday, Natal, Páscoa, Namorados, Mães, Pais, Consumidor, Aniversário da loja e Personalizada.
  - Reservar os campos de desconto da segunda etapa (T42 e T43), sempre `null` na primeira versão (outro valor é recusado com `discount_not_supported`).
  - Indicar quais ações exigem 2FA, conforme T02.
  - *Pronto quando:* backend e frontend podem ser desenvolvidos a partir do mesmo documento.
  - *Resultado:* contrato em [`campanhas-contrato.md`](campanhas-contrato.md).

---

## Fase 1: Banco de dados e domínio

- [x] **T04. Criar a migration das campanhas** · `API`
  - Próxima versão do Flyway: `V10` (`V8` e `V9` já estão na `dev`).
  - `campaigns`: id, nome, descrição, tipo, status, início e fim (`TIMESTAMPTZ`), prioridade, `theme` e `content` (JSONB), versão, criação, atualização e autor.
  - `campaign_collections`: campanha, título, identificador para link, ordem.
  - `campaign_collection_products`: coleção, produto (FK), ordem.
  - Índices e constraints (fim depois do início, status e tipo válidos). Imagens guardadas só como URL.
  - *Pronto quando:* a migration roda em Postgres real sobre uma base existente.
  - *Resultado (27/11/2026):* `V10__create_campaigns.sql` testada em PostgreSQL 16 sobre uma base na V9 com dados (`CampaignMigrationTest`); API com 266 testes passando, nenhum pulado. Nome, tipo, datas e tema só são obrigatórios no banco para campanha publicada (contrato §6).

- [x] **T05. Criar entidades, enums e repositórios** · `API`
  - Lock otimista (`@Version`), seguindo o padrão de produtos.
  - Consultas sem N+1 para campanha com coleções e produtos.
  - *Pronto quando:* a validação de schema do Hibernate passa e os testes em H2 continuam funcionando.
  - *Resultado (27/11/2026):* entidades validadas contra o schema do Flyway em PostgreSQL 16 e testadas em H2; API com 284 testes passando, nenhum pulado. Toda alteração, mesmo só em produtos, precisa chamar `Campaign.registerChange` para a `version` subir (vale para T09 a T11).

- [x] **T06. Validar tema e conteúdo no backend** · `API`
  - Cores apenas em formato hexadecimal.
  - Links apenas internos ou `https` (bloquear `javascript:`, `//` e afins).
  - Textos puros, sem HTML, com tamanho máximo.
  - Imagens apenas do Cloudinary do projeto.
  - Elementos decorativos escolhidos em um catálogo fechado, sem CSS ou script livre.
  - *Pronto quando:* entradas inválidas retornam 400 com mensagem clara, cobertas por teste.
  - *Resultado (27/11/2026):* `CampaignContentValidator` e erro `validation_failed` com `fields`, testados com um controller de teste; API com 378 testes passando, nenhum pulado. As rotas reais (T09) precisam chamar o validador e gravar a cópia que ele devolve. Dados gerais (nome, descrição, datas, prioridade) ficam para a T09, coleções para a T11 e os requisitos de publicação para a T10. Regras detalhadas no contrato.

---

## Fase 2: Regras e endpoints

- [x] **T07. Resolver a campanha ativa no servidor** · `API`
  - Usar o `Clock` injetado; exibição e entrada de datas em `America/Fortaleza`.
  - Antes do início: agendada. No período: ativa. Depois: expirada. Sem ativa: tema padrão.
  - Aplicar a regra de prioridade com desempate previsível e calcular o próximo horário de mudança.
  - *Pronto quando:* testes com relógio controlado cobrem os limites exatos de início e fim.
  - *Resultado (27/11/2026):* `ActiveCampaignService` e `Campaign.phaseAt`, com os limites testados em H2 e PostgreSQL 16; API com 398 testes passando, nenhum pulado. A API calcula com instantes em UTC; a exibição e a entrada em `America/Fortaleza` ficam no painel (contrato §1, T28). Ainda sem rota: o endpoint público é a T12.

- [x] **T08. Impedir campanhas conflitantes** · `API`
  - Validar ao publicar, reativar e editar uma campanha publicada.
  - Garantir a regra mesmo com requisições simultâneas (lock ou constraint no Postgres).
  - A mensagem de erro informa qual campanha conflita.
  - *Pronto quando:* um teste concorrente não consegue publicar duas campanhas conflitantes.
  - *Resultado (27/11/2026):* `CampaignConflictGuard` (lock de transação) e constraint de exclusão na migration `V11`; teste com 8 publicações simultâneas em PostgreSQL 16; API com 426 testes passando, nenhum pulado. As rotas de publicar, reativar e editar ainda não existem: a T09 e a T10 precisam chamar `ensureNoConflict` dentro de `Transactions.run`, antes de gravar.

- [x] **T09. Criar os endpoints administrativos** · `API`
  - `/api/admin/campaigns`: listar (filtros por status, tipo e período, com paginação), detalhar, criar rascunho e editar.
  - Restritos a `ADMIN`, com controle de versão e `Idempotency-Key` na criação.
  - *Pronto quando:* anônimos e não administradores não têm acesso a nenhuma rota.
  - *Resultado (27/11/2026):* listar, detalhar, criar e editar, com 2FA e conferência de conflito na edição de publicada; anônimo recebe 401 e não administrador 404; API com 474 testes passando, nenhum pulado. `collections` com itens é recusada até a T11 (a resposta já as devolve). `CampaignPublishRequirements` já existe, para a T10 reutilizar. A auditoria registra só a criação e a edição; o antes e depois fica para a T14.

- [x] **T10. Criar as ações sobre campanhas** · `API`
  - Publicar, ativar agora, desativar, reativar, duplicar (cópia como rascunho, sem datas) e excluir ou arquivar.
  - Exigir os campos mínimos para publicar; rascunho pode ficar incompleto.
  - *Pronto quando:* cada transição válida e inválida tem teste.
  - *Resultado (27/11/2026):* as sete rotas, com a tabela de transições em `CampaignAction` e as 42 combinações de situação e ação testadas; publicar, ativar, reativar, arquivar e excluir exigem 2FA; API com 565 testes passando, nenhum pulado. A auditoria registra cada ação com nome, status e versão; o antes e depois fica para a T14. `duplicate` exige `Idempotency-Key` (o painel precisa enviar, T27).

- [x] **T11. Gerenciar coleções e produtos participantes** · `API`
  - Criar, editar, ordenar e remover coleções; associar e ordenar produtos.
  - Rejeitar produto inexistente ou duplicado; produto desativado não aparece na loja.
  - *Pronto quando:* alterar uma campanha não modifica nenhum dado dos produtos.
  - *Resultado (27/11/2026):* coleções gravadas ao criar e editar, e desconto recusado com `discount_not_supported`; API com 591 testes passando, nenhum pulado. Um teste compara as linhas dos produtos antes e depois de todas as operações de campanha. `CampaignCatalog.publicCollections` já omite os desativados: a T12 deve usá-lo. `registerChange` passou a sempre avançar `updatedAt`, para uma mudança só nas coleções subir a `version`.

- [x] **T12. Criar o endpoint público e o de prévia** · `API`
  - `GET /api/campaigns/active`, liberado no `SecurityConfig`: só dados públicos, IDs dos produtos, horário do servidor e próxima mudança.
  - Resposta explícita quando não há campanha ativa. Rascunhos e agendadas nunca vazam.
  - `GET /api/admin/campaigns/{id}/preview`: mesmo formato, para qualquer status, só `ADMIN`.
  - *Pronto quando:* os testes de acesso e de conteúdo exposto passam.
  - *Resultado (27/11/2026):* as duas rotas, com testes de acesso e do conjunto exato de campos expostos; API com 618 testes passando, nenhum pulado. De uma campanha agendada só sai o horário da próxima mudança (`nextChangeAt`, contrato §7.1). A rota pública ainda não tem cache nem `ETag` e responde com o `no-store` padrão: é a T13.

- [x] **T13. Adicionar cache à campanha ativa** · `API`
  - Cache em memória invalidado após cada alteração confirmada, respeitando início e fim.
  - `ETag` e `Cache-Control` curto na rota pública (substituindo o `no-store` padrão do Spring Security).
  - Conferir o limite de requisições para visitantes anônimos.
  - *Pronto quando:* uma edição aparece na loja dentro do prazo definido e acessos repetidos não consultam o banco.
  - *Resultado (27/11/2026):* `ActiveCampaignCache` (60 s, invalidado por alterações de campanha e de produto ativo), `ETag`, `304` e `max-age` de até 60 s. A rota ganhou limite próprio em memória (`RATE_LIMIT_PUBLIC_READ`, 120/min por IP): antes dividia os 60/min anônimos com o catálogo e, sem Redis, gravava no banco a cada visita. API com 628 testes passando; os de Redis não rodaram e, com o Docker parado, os de banco usaram um PostgreSQL 18 temporário. O front deve usar o cabeçalho `Date` como hora do servidor (contrato §7.1, T16 e T17).

- [x] **T14. Registrar o histórico de alterações** · `API`
  - Novas ações de campanha em `AuditAction`, com o antes e depois via auditoria existente.
  - Endpoint do histórico por campanha.
  - *Pronto quando:* toda operação administrativa registra quem, o quê e quando.
  - *Resultado (27/11/2026):* antes e depois em todas as operações (`CampaignAuditDiff`) e `GET /api/admin/campaigns/{id}/history` (contrato §7.5). Um teste falha se surgir rota de escrita de campanha sem registro. Detalhes grandes deixaram de ser cortados no meio (JSON inválido); o limite passou a 16.000 caracteres. API com 642 testes passando; os de Redis não rodaram e, com o Docker parado, os de banco usaram um PostgreSQL 18 temporário. O histórico segue a retenção da auditoria (1 ano por padrão; citar nas limitações da T41).

- [x] **T15. Preparar o upload de banners** · `API`
  - Configurar o limite de multipart (não há configuração no projeto; o padrão do Spring é 1 MB).
  - Validar tipo real (JPEG, PNG, WebP) e tamanho; recusar SVG.
  - Pasta própria no Cloudinary e erros claros, sem quebrar o upload de produtos.
  - *Pronto quando:* um banner grande dentro do limite sobe e um arquivo inválido é recusado.
  - *Resultado (27/11/2026):* `POST /api/upload?folder=campaigns` com limite de 5 MB e tipo conferido pelo conteúdo; API com 665 testes passando (Cloudinary simulado; os de Redis não rodaram e, com o Docker parado, os de banco usaram um PostgreSQL 18 temporário). **Falta conferir contra o Cloudinary real** (pasta, `width` e `height`), o mais tardar na T39. O upload de produtos não mudou, exceto o limite, que passou de 1 MB para 5 MB; o painel ainda anuncia 8 MB (corrigir na T30).
  - *Conferido no Cloudinary real (28/11/2026):* pasta `campaigns`, `width` e `height` iguais aos enviados, versão otimizada em WebP, recusas (SVG, GIF, corrompido, vazio, acima de 5 MB, outra pasta, sem login) e o upload de produto.

---

## Fase 3: Tema dinâmico na loja

- [x] **T16. Criar os tipos e o cliente da campanha** · `WEB`
  - Tipos conforme T03 e validação da resposta antes do uso.
  - *Pronto quando:* uma resposta malformada resulta no tema padrão, sem erro na tela.
  - *Resultado (27/11/2026):* `src/lib/campaign/` com os tipos (`types.ts`), a validação (`parse.ts`) e o cliente (`client.ts`). A validação monta um objeto novo só com os campos do contrato e confere cores, links e imagens do Cloudinary; campanha malformada vira `campaign: null` (tema padrão) e só gera aviso no console em desenvolvimento. `content: null` vira conteúdo vazio. O cliente faz uma única tentativa com `cache: "no-cache"` e usa o cabeçalho `Date` como `serverTime` (contrato §7.1); retentativas, cache local e timeout ficam na T17. Front com 304 testes passando.

- [x] **T17. Criar o carregamento da campanha ativa** · `WEB`
  - Um único ponto de busca, compartilhado entre os componentes, paralelo ao catálogo.
  - Cache local com validade, descartando campanha expirada.
  - Atualizar ao voltar para a aba e no próximo horário de mudança.
  - Timeout e fallback para falha, 404 ou API demorando a acordar.
  - *Pronto quando:* a loja funciona normalmente com a rota de campanhas fora do ar.
  - *Resultado (27/11/2026):* `src/lib/campaign/store.ts` (uma instância compartilhada, via `useActiveCampaign` e `useSyncExternalStore`), iniciado pela `Store.tsx` junto com o catálogo. Cache em `fausto_campaign_cache_v1`, revalidado pelo `parse.ts` ao ler e descartado após 24 h, no fim da campanha ou no `nextChangeAt`. Nova busca ao voltar para a aba (mínimo de 30 s) e no `nextChangeAt`; a campanha que terminou sai do ar no horário mesmo com a API fora. Horários comparados pela hora do servidor (cabeçalho `Date`). Timeout de 60 s e 3 retentativas, como o catálogo; 404 e outros 4xx não repetem. Qualquer falha mantém o que já estava (cache válido ou tema padrão), sem tela de erro. Ninguém lê a campanha ainda: o tema entra na T18. Front com 324 testes passando.

- [x] **T18. Criar o sistema central de temas** · `WEB`
  - Um único módulo converte `theme` em CSS Variables (modos claro e escuro).
  - Cobrir fundo principal e secundário, destaque, botões, textos e etiquetas promocionais, incluindo os tokens dourados.
  - Remover o tema ao encerrar a campanha ou ao entrar em área fora do alcance definido.
  - *Pronto quando:* trocar de campanha muda o visual sem condicionais por campanha nos componentes.
  - *Resultado (27/11/2026):* `src/lib/campaign/theme.ts` converte `theme` em CSS Variables pela tabela do contrato (§4.1), incluindo `--gold-*` e os tokens novos `--campaign-badge` / `--campaign-badge-foreground` (os valores padrão deles entram na T19). O tema entra numa tag `<style id="campaign-theme">` presa ao atributo `data-campaign-theme` no `<html>`, com uma regra por modo; sem paleta clara, o modo claro fica no padrão. `CampaignThemeHost` (no `App.tsx`, dentro do `AppErrorBoundary`) só monta nas páginas públicas (`/`, `/termos`, `/privacidade`, `/cookies`): no painel, no login e nas telas de erro o tema sai e a campanha nem é buscada. Encerrar a campanha remove o tema. Front com 350 testes passando.

- [x] **T19. Ajustar os componentes para usar os tokens** · `WEB`
  - Substituir cores fixas relevantes e criar o token das etiquetas ("Oferta" e selo de campanha).
  - Manter logo, coroa e tipografia da marca.
  - *Pronto quando:* sem campanha, o visual é igual ao atual.
  - *Resultado (27/11/2026):* a loja já usava tokens quase em tudo; as cores fixas que restam têm significado próprio e ficam (sucesso, aviso, informação, coração de favorito, fundo branco das fotos, escurecimento das janelas). Tokens novos `--campaign-badge` / `--campaign-badge-foreground` no `index.css` (padrão: `--primary` / `--primary-foreground`) e classes `bg-campaign-badge` / `text-campaign-badge-foreground`, usadas nas duas etiquetas "Oferta". Única mudança sem campanha, decidida na task: a "Oferta" da janela de detalhes deixou o fundo `accent` e ficou dourada como a do card. `src/component/themeTokens.test.ts` falha se um componente da loja ganhar cor fixa fora da lista de exceções. Logo, coroa e tipografia intactos. Front com 365 testes passando.

- [x] **T20. Evitar a troca visível de tema no carregamento** · `WEB`
  - Aplicar o tema em cache antes da primeira renderização (script no `index.html`), checando a validade.
  - *Pronto quando:* recarregar durante uma campanha não pisca o tema padrão.
  - *Resultado (27/11/2026):* segundo script clássico no `index.html`, logo depois do de claro/escuro: lê `fausto_campaign_cache_v1`, confere rota pública, idade (24 h), início, fim e `nextChangeAt` pela hora do servidor e as cores (`#RRGGBB`; cor inválida ou obrigatória faltando descarta tudo), e cria a mesma `<style id="campaign-theme">` do `theme.ts`. O store passou a ler o cache na primeira leitura do estado (antes da primeira renderização), então o React já nasce com a campanha e reaproveita a tag sem removê-la. `src/lib/campaign/prepaint.test.ts` executa o script do `index.html` e confere CSS idêntico ao do `theme.ts` e a mesma validade do `store.ts`. Front com 384 testes passando.

---

## Fase 4: Conteúdo da campanha na loja

- [x] **T21. Separar cabeçalho e hero do `Store.tsx`** · `WEB`
  - Refatoração sem mudança visual, preparando os pontos de conteúdo dinâmico.
  - *Pronto quando:* a loja se comporta como antes e os testes passam.
  - *Resultado (27/11/2026):* `StoreHeader.tsx` (cabeçalho, com o estado do menu do celular), `StoreTopBar.tsx` (faixa superior, ponto de entrada da T22) e `StoreHero.tsx` (hero com o único `h1`, ponto de entrada da T23); tipos dos filtros em `storeTypes.ts`. Os componentes recebem o que mostrar por props e avisam a loja por callbacks; os filtros continuam no `Store.tsx` (765 → 595 linhas). O HTML gerado pela loja ficou idêntico byte a byte em 6 estados (inicial, gênero, promoções, favoritos, filtro rápido e menu do celular aberto). Front com 405 testes passando.

- [x] **T22. Implementar a faixa promocional superior** · `WEB`
  - Texto e link configuráveis, visível também no celular; sem campanha, permanece a faixa atual.
  - *Pronto quando:* a faixa funciona nos dois tamanhos de tela.
  - *Resultado (27/11/2026):* `StoreTopBar.tsx` lê `content.topBar` da campanha ativa. Com faixa: texto centralizado, que quebra a linha no celular, com a cor de destaque da campanha (`bg-primary`) e visível em todos os tamanhos. No celular, no máximo 2 linhas (fica dentro do cabeçalho fixo). Link sempre sublinhado. Para outra página do site (`/termos`...) navega pelo React Router; para a própria loja (`/?produto=`, `/#colecao` e, a partir da T24, `/?colecao=`) ou caminho do servidor, navegação normal do navegador (a loja lê esses parâmetros ao abrir); externo (`https://`) abre em nova aba com `rel="noopener noreferrer"` e aviso "(abre em nova aba)" para leitores de tela. Sem campanha ou com `topBar: null`, a faixa de sempre, só no computador. Limitação aceita: na primeira visita (sem cache), a faixa aparece quando a API responde e, no celular, empurra a página um pouco. Front com 418 testes passando.

- [x] **T23. Implementar o banner principal** · `WEB`
  - Imagens separadas para desktop e celular, título, subtítulo, botões e links.
  - Imagens otimizadas, com texto alternativo e espaço reservado para não deslocar o layout.
  - Hero atual como fallback, inclusive se a imagem falhar; um único `h1`.
  - *Pronto quando:* o banner se adapta aos dois tamanhos sem cortar o conteúdo.
  - *Resultado (27/11/2026):* `CampaignBanner.tsx`, escolhido pelo `StoreHero.tsx` quando a campanha tem `hero`. `<picture>` com a imagem de celular abaixo de 48rem, o complemento exato do ponto de quebra `md` do Tailwind (sem ela, a de computador), e o `alt` da imagem que está na tela; URLs otimizadas pelo Cloudinary em `src/lib/campaign/image.ts` (`f_auto,q_auto,c_limit,w_...` depois das transformações que a URL já tiver, reconhecidas pelos parâmetros do Cloudinary, `srcset` sem passar da largura real) e `fetchpriority="high"`. Espaço reservado pela proporção real (`width`/`height`) ou padrão (3:1 no computador, 4:5 no celular). Título como único `h1`; no celular o texto fica abaixo da imagem, no computador sobre ela com degradê escuro, na mesma célula da grade: se o texto for mais alto que a proporção, a imagem cresce junto e o cobre. Botões (até 2, `PRIMARY`/`SECONDARY`) com as regras de link da T22, agora em `CampaignLink.tsx`. Filtros rápidos e selos continuam abaixo do banner. Sem campanha, `hero: null` ou imagem que falhou: o hero de sempre (HTML idêntico ao anterior). Limitação aceita (como na T22): na primeira visita, sem cache, o hero de sempre aparece e é trocado pelo banner quando a API responde. Front com 446 testes passando.

- [x] **T24. Implementar coleções e seções especiais** · `WEB`
  - Exibir coleções e imagens de divulgação, cruzando os IDs com o catálogo já carregado.
  - Permitir link direto para uma coleção (por exemplo, `?colecao=ofertas`).
  - Selo nos produtos participantes. Ocultar seções vazias.
  - *Pronto quando:* não há requisição por produto e busca, filtros e carrinho continuam funcionando.
  - *Resultado (27/11/2026):* `src/lib/campaign/collections.ts` cruza os IDs das coleções com o catálogo já carregado (na ordem da campanha; produto fora do catálogo fica de fora e coleção sem nenhum some). `CampaignCollections.tsx`: uma seção por coleção entre o banner e a vitrine, com `h2`, até 4 produtos e "Ver todos (N)". `?colecao=<slug>` (lido e escrito com `useSearchParams`) filtra a vitrine pela coleção, na ordem da campanha quando não há outra ordenação, combinando com busca e filtros, com a etiqueta "Coleção: …" e entrando em "Limpar filtros" (desligar um filtro rápido não a tira); abrir e tirar uma coleção são navegações (o voltar desfaz) e "Limpar filtros" sem coleção não cria entradas repetidas; "Ver todos (N)" limpa busca e filtros e mostra exatamente a coleção; ao abrir, a página rola até a vitrine, mas a coleção do endereço que só chega depois (ou as seções que aparecem acima com `/#colecao`) não puxa a página de quem já mexeu nela; slug inexistente não filtra nem aparece. Links da campanha para `/?colecao=` navegam sem recarregar (`CampaignLink`). Selo com o nome da campanha ("Black Friday", "Natal"…; `CUSTOM` → "Especial") nos produtos das coleções que estão na tela, no card (canto superior esquerdo; abaixo do "Destaque" ou do "Oferta", quando houver, usando a largura do card) e nos detalhes, com o token `--campaign-badge`. `CampaignPromoImages.tsx`: imagens de divulgação logo abaixo do banner e dos filtros rápidos (antes das coleções), num formato que acompanha a quantidade enviada pela campanha (uma centralizada e larga, duas lado a lado, três ou mais em até três por linha, com a última linha centralizada; uma imagem que falha não muda as outras de lugar), `sizes` descontando margens e com o limite da largura máxima, só a primeira carregando já e as demais com `loading="lazy"`, otimizadas como o banner e com espaço reservado; a que falha some. Nenhuma requisição além de `/api/product` (testado). Sem campanha, HTML da loja idêntico ao anterior. Front com 502 testes passando.

- [x] **T25. Criar os elementos decorativos** · `WEB`
  - Catálogo discreto (neve, brilhos, corações, fitas etc.), ativado pelo painel.
  - Não bloquear cliques, ignorar em leitores de tela e respeitar redução de movimento.
  - *Pronto quando:* é possível ligar e desligar cada elemento sem prejudicar o uso.
  - *Resultado (27/11/2026):* `CampaignDecorations.tsx`, montado só na página da loja: camada `fixed` abaixo do cabeçalho (`z-40`), `pointer-events-none`, `aria-hidden` e `print:hidden`. Os 6 tipos do contrato em SVG com as cores dos tokens da campanha: neve e confete caem, fitas balançam caindo, corações sobem, brilhos e estrelas piscam. Poucas partículas (8 a 14 por tipo no computador; no celular, metade, alternadas para cobrir a largura toda), pequenas e semitransparentes, em posições fixas por um gerador pseudoaleatório com semente (`src/lib/campaign/decorations.ts`). Animação só por CSS no `index.css`, só em `transform` e `opacity` (sem `will-change` em cada partícula); com "reduzir movimento", ficam paradas na posição de repouso. Cada tipo liga e desliga sozinho, sem afetar os outros nem o uso da loja (carrinho testado com enfeites ligados). Sem campanha, nada. Front com 549 testes passando.

---

## Fase 5: Painel administrativo

- [x] **T26. Criar a área de campanhas** · `WEB`
  - Rota `/admin/campanhas` com `RequireAdmin`, carregamento sob demanda e acesso pelo painel atual.
  - Atualizar `routes.ts`, `vercel.json`, `routes.test.ts` e os marcadores de `build.test.ts`.
  - *Pronto quando:* a rota abre direto pela URL e o código dela não vai no bundle público.
  - *Resultado (27/11/2026):* `src/admin/campaigns/` com a tela (`Campaigns.tsx`) e o início das chamadas administrativas (`api.ts`), em chunk próprio, baixado só depois de a API confirmar o `ADMIN`. A tela mostra o total de campanhas, com estados de carregamento e de erro (com nova tentativa); a listagem entra na T27. Acesso pelo botão "Campanhas" no cabeçalho do painel, que no celular passa a ter os botões na segunda linha (com mais um botão, o título sumia e a página rolava para o lado em 320 px). `/api/admin/campaigns` entrou nos marcadores do `build.test.ts`, que agora também falha se um marcador não existir em chunk nenhum. Conferido no navegador com uma API simulada; o rewrite da Vercel está coberto por teste, falta ver no preview. Front com 563 testes passando.

- [x] **T27. Criar a listagem e o histórico geral** · `WEB`
  - Status, tipo, período, prioridade, busca e filtros, incluindo expiradas.
  - Ações: criar, editar, duplicar, ativar, desativar, excluir ou arquivar, com confirmação.
  - *Pronto quando:* todas as ações funcionam com estados de carregamento, vazio e erro.
  - *Resultado (27/11/2026):* marcada a pedido depois dos merges; "criar" e "editar" são ligados na T28, junto do formulário. Prontos: listagem paginada (20 por página) com situação, tipo, prioridade, período (horário de Fortaleza) e última alteração; busca pelo nome e filtros por situação, tipo e período; ativar agora, desativar, reativar, duplicar, arquivar e excluir, cada uma só nas situações que a API aceita e sempre com confirmação (ativar, reativar, arquivar e excluir pedem 2FA; duplicar envia `Idempotency-Key`). Estados de carregamento, vazio (com e sem filtro) e erro (telas de `component/errors`, o que resolveu o C09); recusas da API explicadas em um aviso, com a lista atualizada. Conferido no navegador com uma API simulada. Front com 604 testes passando.

- [x] **T28. Criar o formulário de dados e agendamento** · `WEB`
  - Nome, descrição, tipo, prioridade, início e fim no horário de Fortaleza.
  - Salvar rascunho, publicar, avisar sobre alterações não salvas, conflitos e edição concorrente.
  - Ligar "Nova campanha" e "Editar" na listagem (vindo da T27). Datas e avisos de recusa: reutilizar `dates.ts` e `actions.ts`.
  - *Pronto quando:* as datas aparecem corretamente mesmo com o computador em outro fuso.
  - *Resultado (27/11/2026):* `CampaignEditor.tsx` na mesma rota (`/admin/campanhas?nova` e `?editar=<id>`), aberto por "Nova campanha" e "Editar" (rascunho, agendada, no ar e desativada). Datas sempre no horário de Fortaleza, conferidas em testes com quatro fusos e no Chrome em `Asia/Tokyo`; data não mexida volta exatamente como veio, e data pela metade é recusada. Criar envia `Idempotency-Key`; salvar envia a `version` e devolve tema, conteúdo e coleções como recebidos (resposta sem eles não abre o formulário). Publicar salva antes e pede 2FA, como editar uma publicada. Erros da API aparecem junto dos campos; conflito de período com a mensagem da API; em edição concorrente o salvamento fica bloqueado até carregar a versão atual. Alterações não salvas: aviso ao cancelar, no voltar do navegador e ao fechar a aba (limitações no C15). Os filtros da lista continuam ao voltar. Publicar uma campanha nova só passa depois da T29, porque a API exige o tema. Front com 640 testes passando.

- [x] **T29. Criar o editor de tema** · `WEB`
  - Seletor para todas as cores, restaurar padrão e miniprévia ao vivo.
  - Modelos iniciais editáveis (Black Friday, Natal, Páscoa, Namorados etc.).
  - Alertar sobre contraste insuficiente.
  - *Pronto quando:* é possível montar um tema completo sem tocar em código.
  - *Resultado (28/11/2026):* seção "Tema" no formulário da campanha (`src/admin/campaigns/theme/`), salva junto com os dados. Um modelo por tipo (o de "Personalizada" são as cores da loja), sugerido pelo tipo escolhido, com modo escuro e claro; trocar um tema já montado pede confirmação. Todas as cores do contrato, pelo seletor ou pelo código, com "restaurar padrão" por cor e por modo; dourado e modo claro opcionais. Miniprévia ao vivo com as variáveis da loja (um teste compara as cores padrão com o `index.css`). Alerta de contraste: 4,5:1 nos textos, inclusive os que a campanha não troca sobre a cor secundária, e 2:1 no destaque e no dourado (o dourado da própria loja fica em 2,4:1 no modo claro); os alertas não impedem salvar. Todos os modelos passam sem alerta. Tema não mexido volta como veio. Com o tema, uma campanha nova já pode ser publicada pelo painel. Conferido no Chrome com API simulada. Front com 702 testes passando.

- [x] **T30. Criar o upload de imagens e banners** · `WEB`
  - Transformar o `SmartImageUploader` em componente reutilizável (hoje usa um ID fixo).
  - Desktop e celular, dimensões recomendadas, texto alternativo, substituição e remoção.
  - *Pronto quando:* produtos e campanhas usam o mesmo componente sem conflito.
  - *Resultado (28/11/2026):* `src/admin/images/` com o `ImageUploader` (clique ou arraste, trocar e remover com botões visíveis, identificador próprio por campo) e o envio (`upload.ts`): produtos como antes, campanhas em `?folder=campaigns` aceitando só JPEG, PNG e WebP; os dois recusam antes de enviar o que passa de 5 MB (o painel anunciava 8 MB, anotado na T15). Uma falha mantém a imagem anterior, e um envio que termina depois de a tela fechar é ignorado (antes podia cair no produto seguinte). No formulário da campanha, seção "Banner principal" com título (a API o exige sempre que há banner), imagens de computador (1920 × 640) e celular (1080 × 1350), tamanho enviado, aviso de imagem pequena e texto alternativo obrigatório. Enquanto uma imagem sobe, não dá para salvar nem publicar. `/api/upload` entrou nos marcadores do `build.test.ts`. Conferido no Chrome com API simulada e, depois, com a API e o Cloudinary reais (ver T31). Front com 737 testes passando.

- [x] **T31. Criar o editor de conteúdo** · `WEB`
  - Faixa superior, banner, textos, botões, links, seções especiais, imagens de divulgação e decorações.
  - Já pronto na T30: título e imagens do banner. Faltam nele o subtítulo e os botões; as imagens de divulgação reutilizam o `ImageUploader`.
  - Validação junto ao campo.
  - Faixa superior: no celular a loja mostra no máximo 2 linhas (~90 caracteres, T22); avisar quando o texto passar disso e mostrar a prévia no tamanho de celular.
  - Imagens de divulgação: orientar o admin a usar artes com o texto da oferta ("Frete grátis acima de R$ 299", "Kits a partir de R$ 199"), com prévia de como ficam logo abaixo do banner (T24). Uma foto sem texto ali parece solta.
  - *Pronto quando:* todo conteúdo exibido na loja é editável pelo painel.
  - *Resultado (28/11/2026):* as seções especiais da loja são as coleções, editadas na T32; com ela, esta task ficou completa. O restante, em `src/admin/campaigns/content/`: faixa superior (contador, aviso acima de 90 caracteres e prévia na largura de celular com as cores da campanha), subtítulo e até 2 botões do banner (texto, link e estilo), até 6 imagens de divulgação (ordem, link, orientação sobre artes com a oferta e prévia abaixo do banner, desenhada pelo componente da loja) e até 3 enfeites. Caixas de link sugerem a vitrine e as coleções da campanha e usam a mesma regra com que a loja confere o que recebe. Validação junto do campo e, como o formulário ficou longo, os erros também são listados junto dos botões. Parte do conteúdo não mexida volta como veio. Conferido no Chrome: o conteúdo preenchido no painel apareceu na loja (API simulada). Front com 781 testes passando.
  - *Conferência com a API e o Cloudinary reais (28/11/2026):* API do branch `dev` rodando localmente com um PostgreSQL 18 temporário (as 11 migrations aplicadas num banco vazio) e as exigências de produção ligadas (`version` e `Idempotency-Key`). Pelo Chrome: login com 2FA, criar e publicar com imagens reais, a loja exibindo a campanha no computador e no celular, reabrir sem diferenças, editar, erros de validação nos campos, edição concorrente, conflito de período, as ações da lista, os filtros, a saída da loja ao desativar e o cadastro de produto com troca de imagem. Isto não substitui a T39 nem a conferência em produção (T40).

- [x] **T32. Criar o seletor de produtos e coleções** · `WEB`
  - Buscar, filtrar, selecionar vários, ordenar e organizar em coleções.
  - Marcar a T31 ao terminar: as seções especiais dela são as coleções. As caixas de link já sugerem as coleções salvas (`content/fields.ts`); fazer o mesmo com as que estiverem em edição.
  - *Pronto quando:* é possível montar coleções como "Ofertas Black Friday" e "Mais vendidos da campanha".
  - *Resultado (28/11/2026):* seção "Coleções de produtos" no formulário da campanha (`src/admin/campaigns/collections/`). Até 8 coleções, com título, identificador do link (numa coleção nova, preenchido pelo título; o de uma coleção salva não muda sozinho, e trocá-lo avisa que os links antigos deixam de abri-la), ordem entre elas e remoção com confirmação. A escolha de produtos tem busca por nome ou marca, filtros (gênero, família olfativa, em promoção, disponíveis), ordenação por nome ou preço, marcação de vários e "marcar todos da busca", até 60 por coleção. Na coleção dá para subir, descer, levar ao início e tirar; um produto desativado aparece identificado. As caixas de link sugerem as coleções em edição. Erros aparecem na coleção e no produto certos; coleções não mexidas voltam como vieram, inclusive se os produtos não carregarem. O desconto vai sempre vazio (T42 e T43). Conferido no Chrome com API simulada, inclusive em telas de celular. Front com 823 testes passando.
  - *Conferência com a API real (28/11/2026):* API do branch `dev` rodando localmente com um PostgreSQL 18 temporário e as exigências de produção ligadas, e um catálogo de 64 produtos criado por ela. Pelo painel: oito coleções (uma com 60 produtos), busca e filtros, salvar, reabrir sem diferenças, publicar e ver na loja; na publicada, reordenar, trocar identificadores entre coleções, remover e criar coleção (as mantidas conservam o id); produto desativado (aceito ao salvar, fora da loja, removível); erro de campo vindo da API junto da coleção; duplicar, editar a cópia e esvaziá-la sem afetar a original. A conferência achou uma chave repetida no React quando duas coleções ficavam com o mesmo identificador durante a edição, já corrigida. Isto não substitui a T39 nem a conferência em produção (T40).

- [x] **T33. Criar a prévia antes de publicar** · `WEB`
  - Seguir a decisão de T02, com aviso de "modo prévia" e botão de sair.
  - Funcionar com rascunho, em desktop e celular, sem alterar o cache público.
  - *Pronto quando:* o admin vê a campanha completa e os visitantes continuam vendo a versão atual.
  - *Resultado (28/11/2026):* botão "Prévia" em cada campanha da lista (qualquer situação, sem 2FA) e "Ver prévia" no formulário (avisa que mostra a última versão salva quando há alterações pendentes), abrindo `/?previa=<id>` em nova aba. A loja confere a sessão (`src/lib/campaign/preview.ts`) e só então baixa do chunk do painel a busca em `/api/admin/campaigns/{id}/preview` (`src/admin/campaigns/preview.ts`). Na prévia, faixa, banner, cores, coleções, selo e enfeites vêm da campanha em edição; a campanha pública não é buscada nem gravada no cache, e o script do `index.html` não pinta o tema do cache. A prévia vale para a aba (`sessionStorage`): continua ao abrir uma coleção ou recarregar, e é buscada de novo ao voltar para a aba. Rascunho sem tipo, datas ou tema abre com o selo "Especial" e o tema padrão; campanha que a loja recusaria mostra o campo recusado. Barra "Modo prévia" no pé da tela com "Sair da prévia"; sem sessão, convite para entrar e voltar à prévia; não admin, sem acesso; também campanha não encontrada e falha com "Tentar de novo". Um link quebrado mostra "campanha não encontrada" (nunca a prévia anterior da aba), e voltar do navegador para um `?previa=` reabre a prévia. Front com 858 testes passando.
  - *Conferência no Chrome (28/11/2026):* API local do branch `dev`. Como visitante: loja sem campanha, convite para entrar e "Sair da prévia" voltando à campanha no ar. Como admin: um rascunho duplicado da campanha no ar, com outra faixa, aberto pela prévia mostrou a faixa, o tema e os enfeites dele, inclusive depois de abrir uma coleção e recarregar; o cache público continuou com a campanha no ar; sair voltou à loja pública. Barra conferida em 390 px de largura. Achado à parte: a campanha de teste local usa imagens do Cloudinary de demonstração, que o painel recusa ao salvar (comportamento esperado).

- [x] **T34. Exibir o histórico de alterações** · `WEB`
  - Linha do tempo por campanha com autor, data, ação e mudanças.
  - *Pronto quando:* as alterações feitas no painel aparecem no histórico.
  - *Resultado (28/11/2026):* botão "Histórico" em cada campanha da lista (qualquer situação, inclusive encerradas e arquivadas) e no formulário (com alterações não salvas, pergunta antes, como ao voltar), abrindo `/admin/campanhas?historico=<id>` (`src/admin/campaigns/history/`). Linha do tempo do mais recente ao mais antigo, 20 por vez com "Carregar mais" (sem repetir registros), com ação, data no horário de Fortaleza e autor. As mudanças usam os nomes de campo do painel (os mesmos dos erros); cores com amostra, datas, tipo, situação, estilos e enfeites pelo nome, números sem aspas, imagens como "adicionada/removida/trocada" (sem URL; largura e altura ficam de fora) e coleções em frases ("Coleção “Kits” adicionada (3 produtos)", produtos adicionados ou removidos, ordem alterada). Criação, cópia e exclusão, e edições com mais de 10 campos, começam recolhidas; nelas, só o valor preenchido aparece. Publicar mostra "Publicada em" com a data; coleções alteradas aparecem pelo título (o novo, se mudou) e a posição conta a partir de 1, sem listar a posição das que só andaram porque outra saiu ou entrou. Uma cópia leva ao histórico da original. Registro com `details` quebrado mostra só a ação; registro resumido pela API avisa. Estados de carregamento, vazio, sem registro (404) e erro com nova tentativa. Front com 889 testes passando.
  - *Conferência no Chrome (28/11/2026):* API local do branch `dev`, com os registros reais da cópia e da edição feitas na T33: as 20 mudanças da edição e os 46 campos da cópia legíveis, o link para a original (criada por SQL, sem registros) e a tela em 390 px de largura. A conferência achou largura e altura das imagens com o caminho cru da API e números entre aspas, já corrigidos.

---

## Fase 6: Preços e promoções

- [x] **T35. Proteger as regras de preço** · `API` `WEB`
  - Garantir por teste que ativar, encerrar ou editar campanha nunca altera `price` ou `originalPrice`.
  - Validar no backend que o preço original, quando informado, é maior que o preço (conferindo antes os dados existentes).
  - Manter o selo "Oferta" e o filtro "Promoções" funcionando.
  - *Pronto quando:* preços exibidos, carrinho e total do pedido continuam consistentes.
  - *Parte WEB (28/11/2026):* uma regra única de "em promoção" (`src/lib/pricing.ts`: preço original numérico e maior que o preço) no card, no filtro "Promoções", no carrinho, na lista e no filtro do painel e na escolha de produtos das coleções; a lista do painel deixou de riscar um preço original menor que o preço. O formulário de produto recusa, antes de enviar, preço original igual ou menor que o preço (a mesma regra que a API vai validar), com uma dica junto do campo. Testes comparam a loja com e sem campanha no ar: mesmos preços e selos "Oferta" em todo card (vitrine e coleções), mesmo resultado no filtro "Promoções" e mesmo total no carrinho. No banco local, nenhum produto fora da regra. Front com 911 testes passando.
  - *Parte API (28/11/2026, api#14, feita pelo Ruan com o Claude a pedido dele):* `ProductService.checkOriginalPrice` recusa preço original igual ou menor que o preço (400, "O preço original precisa ser maior que o preço."), comparando com 2 casas como o banco grava. Criação e PUT sempre validam (o PUT antes do upload da imagem); o PATCH só quando mexe em preço, para reativar ou repor estoque de um produto antigo; a baixa de estoque dos pedidos não passa pela regra. Sem CHECK no banco: o Postgres conferiria a regra também na baixa de estoque de um produto antigo fora dela, bloqueando a venda. `CampaignPricesApiTest` passa uma campanha com dois produtos por criar, publicar, editar (antes e no ar), ativar, desativar, reativar, duplicar, encerrar pelo calendário e arquivar: preço, preço original e versão não mudam. API com 675 testes passando, nenhum pulado.
  - *Dados existentes:* no banco local, nenhum produto fora da regra. A conferência em produção foi para a T40.

> As tasks T42 e T43 (preço promocional por campanha) foram aprovadas em T02 como segunda etapa. Elas ficam no fim para não alterar a numeração.

---

## Fase 7: Testes e qualidade

- [x] **T36. Completar os testes do backend** · `API`
  - Regras de data, prioridade, conflito, validação, permissões, cache, auditoria e migration em Postgres.
  - *Pronto quando:* toda a suíte passa, sem testes de migration pulados.
  - *Resultado (28/11/2026):* lacunas cobertas, só com testes: atualização de um banco na V9 com catálogo, usuário e pedido até a última versão sem mudar linha nenhuma (o caminho da T40); V11 sobre campanhas existentes; lista de rotas de campanha conferida contra a aplicação, com acesso e 2FA (rota nova sem teste falha); tipos e situações do Java aceitos pelo banco; limites de data; respostas quando o banco recusa ou trava; limite de endereço e tamanho de imagem; cliente logado sem upload; retenção, filtros e falha de gravação da auditoria; cache no instante da troca. API com 712 testes passando, nenhum pulado (PostgreSQL 18 e Redis 7 temporários, porque o Docker não sobe nesta máquina por falta de memória). Achado: publicação travada no banco responde 500 em vez de 409 (A01 em `docs/correcoes-futuras.md` da API).

- [x] **T37. Completar os testes do frontend** · `WEB`
  - Tema, fallback, expiração, links seguros, formulários, rotas e build.
  - *Pronto quando:* `pnpm test`, `pnpm lint` e `pnpm build` passam.
  - *Resultado (28/11/2026):* lacunas cobertas, só com testes: cada rota de `routes.ts` abre a própria tela no `App.tsx` (`src/appRoutes.test.tsx`), com a decisão de tema igual no `theme.ts` e no script do `index.html`; no build, nenhuma rota `/api/admin` no bundle público, o script da T20 no `index.html`, o `404.html` idêntico e o painel só por `import()`; cache com defeito, armazenamento bloqueado e fim da campanha durante as retentativas; prévia sem acesso, com falha e depois do login; links e imagens que o navegador não interpreta; recusas da API ao salvar e publicar, diálogos, ordem, filtros e histórico no painel. Cinco quebras propositais no código foram acusadas. Nenhum bug novo. Todo arquivo das campanhas teve todas as linhas executadas (medição com `@vitest/coverage-v8` instalado só para isso); as lacunas restantes são do painel e da loja anteriores às campanhas (relatório de vendas, notificações, consulta de pedidos, cadastro de produtos, carrinho e, na vitrine, busca, filtros, favoritos, compartilhar e detalhes do produto), fora desta task. Front com 1005 testes, lint e build passando.

- [x] **T38. Revisar responsividade, acessibilidade, desempenho e SEO** · `WEB`
  - Celular, tablet e desktop; modos claro e escuro; teclado e contraste.
  - Comparar o carregamento do catálogo antes e depois; conferir títulos e textos alternativos.
  - Já anotado (review da T21, problema anterior às campanhas): o botão de favoritos do cabeçalho (`StoreHeader.tsx`) só tem `title`; falta `aria-label` e `aria-pressed`.
  - *Pronto quando:* não há regressão em relação à loja atual.
  - *Resultado (28/11/2026):* a `main` (produção) e esta versão foram comparadas num Chrome sem janela, com a mesma API simulada, em 360, 768 e 1440 px, nos modos claro e escuro. Sem campanha, o axe aponta nas duas os mesmos elementos, sem estouro lateral novo, e as únicas diferenças visuais são intencionais (o selo "Oferta" dos detalhes dourado, T19, e o título da vitrine parando abaixo do cabeçalho). Com campanha, nos 8 modelos de tema, e no painel de campanhas, foi corrigido: formulário estourando a largura no celular; foco perdido ao fechar diálogos do painel; pouco contraste no selo "No ar", no aviso de erro do formulário, no histórico, na descrição dos filtros rápidos e no cabeçalho sobre o banner; barra da prévia cobrindo o item focado; 4º produto sozinho numa linha no tablet; e o botão de favoritos (`aria-label` e `aria-pressed`). Problemas que a produção já tem: C26 a C33.
  - *Carregamento do catálogo* (celular simulado: CPU 4x mais lenta, 1,6 Mbps, 150 ms; API com 400 ms; medianas de 7 execuções; produção → sem campanha → com campanha): catálogo na tela na 1ª visita 2,33 → 2,49 → 2,70 s; na volta 1,47 → 1,54 → 1,57 s. JavaScript inicial 159,1 → 170,6 kB comprimidos; uma chamada a mais à API (`/api/campaigns/active`, em paralelo ao catálogo). As imagens da campanha eram simuladas e não passaram pelo limite de rede. Front com 1010 testes, lint e build passando.
  - *Custo aceito (28/11/2026):* o carregamento um pouco mais lento vem das próprias campanhas e foi aceito, sem mudança no código. Não conta como regressão para o "Pronto quando".

- [x] **T39. Validar os critérios de aceitação de ponta a ponta**
  - [x] Criar campanha sem modificar código
  - [x] Personalizar o tema pelo painel
  - [x] Fazer upload de banners
  - [x] Agendar uma campanha
  - [x] Ativar e encerrar automaticamente
  - [x] Voltar ao tema padrão após o encerramento
  - [x] Visualizar a prévia antes de publicar
  - [x] Selecionar produtos participantes
  - [x] Manter o catálogo funcionando, inclusive com falha nas campanhas
  - [x] Proteger as operações administrativas
  - [x] Funcionar em celular e desktop
  - *Pronto quando:* todos os itens foram testados com API e site rodando juntos.
  - *Resultado (23/12/2026):* 75 verificações automáticas passaram, num Chrome sem janela, com o site compilado e a API (branch `feat/campanhas-excluir-qualquer`, as 11 migrations) rodando juntos, o administrador entrando pela tela com senha e código 2FA de verdade. Só a campanha criada pelo painel, sem tocar em código: tema do modelo de Natal com uma cor mudada (#0A7A3B, gravada e relida depois de recarregar), banner de computador (1920 × 640) e de celular (1080 × 1350) enviados ao Cloudinary real, faixa superior, botão e coleção "Ofertas de Natal" com 3 produtos. **Prévia:** o administrador vê tudo no rascunho; o visitante e a rota pública continuam sem campanha. **Ciclo:** publicada com 2FA, ficou "Agendada" (a rota pública já informa o horário de início); numa aba que já estava aberta, a loja trocou para a campanha 3,4 s depois do início e voltou ao tema padrão 2,7 s depois do fim, sem recarregar; visita nova no celular (imagem do celular, sem rolagem lateral) e no computador (modo claro, paleta clara do modelo); os preços dos 30 produtos não mudaram em nenhum momento. **Falha das campanhas:** com a rota fora do ar, respondendo 500, respondendo lixo ou lenta (12 s), o catálogo aparece normal em menos de 1 s, no tema padrão. **Proteção:** anônimo 401; cliente comum 404 nas rotas administrativas e 403 no upload; criar sem `Idempotency-Key` 400; editar com versão velha 409 e sem versão 428; publicar, arquivar, ativar e excluir sem o código 2FA recente 403; o visitante e o cliente comum não baixam o código do painel. **Celular e desktop:** lista e formulário do painel e a loja sem rolagem lateral. **Extra:** a campanha encerrada foi excluída pelo painel (regra nova da API, com 2FA); o histórico continuou guardado e os produtos, intactos.
  - *Limites desta validação:* banco PostgreSQL 18 temporário (não o Neon), site servido pelo `vite preview` (não pela Vercel) e sem o proxy `/auth` da mesma origem; os limites de requisições de login e de leitura foram afrouxados só nesse ambiente (o de login de administrador, de 3 por 15 minutos, chegou a recusar o próprio teste com 429); navegador sem janela, sem aparelho real nem leitor de tela. A conferência em produção, com a API do Render acordando, fica na T40. Cinco falhas apareceram no roteiro (uma por seletor errado e quatro por esperas fora de hora, que o limite de 90 s de cada passo cortou) e as verificações foram refeitas com sucesso; nenhuma era do produto. O teste deixou 4 imagens de teste na pasta `campaigns` do Cloudinary da loja (a API não apaga imagens; ver as limitações da T41).

---

## Fase 8: Publicação e entrega

- [ ] **T40. Publicar em produção** · `API` `WEB`
  - Backup do banco, preflight, deploy da API (Render) e conferência da migration.
  - Antes do deploy, conferir produtos fora da regra de preço da T35 (`SELECT id, name, price, original_price FROM products WHERE original_price IS NOT NULL AND original_price <= price;`): cada um só volta a salvar pelo painel depois de corrigir ou apagar o preço original.
  - Testar o preview da Vercel e só então levar para a `main`.
  - Registrar como reverter.
  - *Pronto quando:* uma campanha de teste é agendada, ativada e encerrada em produção.
  - *Preparado (24/12/2026):* roteiro completo, com backup, conferências, ordem dos PRs, campanha de teste e reversão, em [`campanhas-publicacao.md`](campanhas-publicacao.md).
  - *Andamento (31/12/2026):* publicado de uma vez, as duas etapas juntas. **API** no ar desde 25/12 (13:57 UTC): backups feitos antes, migrations V10, V11 e V12 aplicadas na Neon (de v9 para v12), sem erro. **Site** no ar desde 31/12 (16:17 UTC, PR #55), com as conferências sem login passando. **Falta** entrar no painel em produção com 2FA, conferir a lista vazia e fazer a campanha de teste; só então marcar a task.

- [ ] **T41. Documentar a entrega** · `API` `WEB`
  - Arquivos criados e modificados, arquitetura e modelagem do banco.
  - Guia para criar, agendar, visualizar e alterar temas.
  - Resultado dos testes e limitações (atraso do cache, imagens órfãs no Cloudinary, prévia ao compartilhar links em redes sociais, demora da API para acordar).
  - Atualizar os READMEs.
  - *Pronto quando:* outra pessoa consegue criar uma campanha seguindo apenas o guia.
  - *Escrito (24/12/2026):* [guia do painel](campanhas-guia.md), [documento de entrega](campanhas-entrega.md) (arquitetura, banco, arquivos, testes e limitações) e READMEs dos dois repositórios. **Falta** uma pessoa que não participou criar uma campanha só com o guia; por isso a task continua aberta.

---

## Segunda etapa: preço promocional por campanha

*Aprovado em T02. Execute depois da primeira versão publicada (T40 e T41), com testes próprios e nova publicação.*

- [x] **T42. Calcular o preço promocional no servidor** · `API`
  - Desconto por produto ou coleção, sem alterar o preço cadastrado, válido só no período ativo.
  - Mesma regra no catálogo e na criação do pedido, com limites e sem acumular descontos indevidamente.
  - *Pronto quando:* testes mostram o preço voltando ao normal no encerramento e o pedido ignorando valores enviados pelo cliente.
  - *Resultado (24/12/2026):* `V12__campaign_discounts.sql` (colunas opcionais) e `CampaignPricing`, a regra única usada na resposta pública (`prices`), na prévia e no pedido. Desconto em porcentagem (1 a 90) ou valor em reais que sai do preço, na coleção ou no produto; o do produto substitui o da coleção, vale o menor preço entre coleções e nada se soma. O pedido lê a campanha do banco, ignora os preços enviados e, com `expectedTotal`, recusa um total diferente (`409 price_changed`) sem gravar. Editar o preço de um produto renova a campanha em cache; o histórico registra os descontos. API com 756 testes passando, nenhum pulado (PostgreSQL 16 e Redis temporários).

- [x] **T43. Exibir e configurar o preço promocional** · `WEB`
  - Campos no painel; preço correto em cards, carrinho e mensagem do WhatsApp.
  - Cache de produtos e carrinho não podem manter preço de campanha encerrada.
  - *Pronto quando:* o valor visto pelo cliente é igual ao gravado no pedido.
  - *Resultado (24/12/2026):* no painel, desconto por coleção e por produto, com o preço final ao lado de cada produto. Na loja, o preço promocional é posto por cima só na exibição (`src/lib/campaign/prices.ts`): vale nos cards, detalhes, filtro "Promoções", ordenação, carrinho e mensagem do WhatsApp, com o preço cadastrado riscado; cache e carrinho guardam só o cadastrado. Carrinho e mensagem passam a mostrar sempre os centavos ("R$ 79,90"). Se o preço mudar durante a compra, o pedido não é enviado, os preços são atualizados e a pessoa confirma o novo total. Front com 1061 testes, lint e build passando.
  - *Conferência no Chrome (24/12/2026):* API, PostgreSQL 16 e site (`vite dev`) rodando juntos, com o admin entrando com 2FA. Coleção com 15% e um produto com R$ 50,50 a menos, criados pelo painel: R$ 689,42 no carrinho, na mensagem do WhatsApp e no banco. Campanha desativada com o carrinho aberto: pedido recusado, nada gravado, WhatsApp não aberto, carrinho em R$ 769,90 e o novo pedido gravado com esse valor. Preços cadastrados intactos.
