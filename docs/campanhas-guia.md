# Guia: criar e gerenciar campanhas

Para quem cuida da loja. Não precisa mexer em código. Uma campanha muda as cores da loja, mostra faixa, banner, coleções de produtos e enfeites, e pode dar desconto, tudo por um período marcado. Quando o período acaba, a loja volta sozinha ao normal.

> **Antes de começar:** tenha a sua conta de administrador e o celular com o aplicativo autenticador (o código de 6 números). O painel pede um código novo para publicar. Se ele recusar, espere o próximo: cada código vale uma vez.

## 1. Criar

1. Entre em `/entrar`, abra o painel e clique em **Campanhas** no topo.
2. Clique em **Nova campanha**.
3. Preencha:
   - **Nome:** só aparece no painel (ex.: `Black Friday 2026`).
   - **Tipo:** o evento. Define o selo dos produtos participantes ("Black Friday", "Natal"...; "Personalizada" mostra "Especial").
   - **Início** e **Fim:** no horário de Fortaleza. No instante do fim ela já saiu do ar: para valer o dia 30 inteiro, marque o fim em 01 às 00:00. O máximo são 120 dias.
   - **Prioridade:** deixe `0`. Só importa se duas campanhas valerem ao mesmo tempo: aparece a de número maior. Duas com o mesmo número não podem ter períodos que se cruzam.
4. Em **Tema**, escolha um **Modelo** e clique em **Aplicar modelo**. Isto é obrigatório para publicar.
5. Clique em **Salvar rascunho**. Nada aparece na loja ainda.

O resto é opcional. Use só o que quiser:

| Seção | O que faz | Dicas |
|---|---|---|
| **Faixa superior** | Texto curto no topo da loja | O link é opcional |
| **Banner principal** | Imagem grande com título e botões | Computador: 1920 × 640 px (obrigatória se houver banner). Celular: 1080 × 1350 px. JPEG, PNG ou WebP, até 5 MB. O **texto alternativo** descreve a imagem para quem não a vê |
| **Imagens de divulgação** | Até 6 imagens abaixo do banner | Use a mesma proporção em todas |
| **Coleções de produtos** | Seções com os produtos escolhidos | Até 8 coleções, com até 60 produtos cada |
| **Enfeites** | Neve, brilhos, corações, fitas, confete, estrelas | Até 3 |

**Links:** use um caminho da loja (`/?colecao=ofertas` abre a coleção "ofertas") ou um endereço `https://`. O campo sugere as coleções da campanha.

## 2. Escolher produtos e dar desconto

1. Em **Coleções de produtos**, clique em **Adicionar coleção** e dê um título (ex.: `Ofertas Black Friday`).
2. Clique em **Adicionar produtos**, busque ou filtre, marque os que quiser e confirme. As setas mudam a ordem.
3. Para dar desconto, em **Desconto da coleção** escolha:
   - **Porcentagem (%)**, de 1 a 90. `20` = 20% a menos.
   - **Valor em reais (R$)**, que é **quanto sai do preço**, não o preço final. `15,00` num produto de R$ 100,00 = R$ 85,00.
4. Para um produto ter um desconto diferente, escolha na linha dele. Esse desconto **substitui** o da coleção.
5. Confira em cada produto a linha **Na campanha: R$ ...**. É o preço que a loja vai mostrar por esta coleção.

Bom saber:

- O desconto parte do **preço de venda** cadastrado, que aparece riscado na loja durante a campanha.
- **Descontos não se somam.** Se um produto estiver em duas coleções, vale o menor preço.
- O cadastro do produto **não muda**. Quando a campanha acaba, o preço normal volta sozinho.
- Se você mudar o preço de um produto durante a campanha, o desconto passa a valer sobre o preço novo.
- Coleção sem desconto só destaca os produtos.

## 3. Ver antes de publicar

Salve e clique em **Ver prévia**. A loja abre em outra aba, com a campanha, só para você: os visitantes continuam vendo a loja atual. A barra **Modo prévia** no pé da tela confirma isso; **Sair da prévia** volta ao normal.

- A prévia mostra a última versão **salva**.
- Confira também no celular e nos modos claro e escuro.
- Não faça pedidos pela prévia: os preços dela só valem com a campanha no ar.

## 4. Agendar e publicar

- **Agendar:** com o início no futuro, abra a campanha, clique em **Publicar**, confirme e digite o código do autenticador. Ela fica **Agendada** e entra no ar sozinha.
- **Colocar no ar já:** na lista, **Ativar agora**. O início passa a ser este momento.

| Se o painel avisar | O que fazer |
|---|---|
| Falta o tema, a data ou outro campo | Preencha o campo marcado e publique de novo |
| Conflito de período | Já há uma campanha de mesma prioridade nessas datas: mude as datas ou aumente a **Prioridade** da nova |
| Outra pessoa alterou a campanha | Carregue a versão atual e refaça a sua mudança |

## 5. Mudar uma campanha

Na lista, clique em **Editar**.

- **Cores:** em **Tema**, mude qualquer cor ou aplique outro modelo. A prévia ao lado mostra o resultado, e o painel avisa quando o texto fica difícil de ler. O modo escuro é obrigatório; o claro é opcional.
- Campanha já publicada: salvar pede o código e **muda a loja na hora**.
- Quem está com a loja aberta vê a mudança ao recarregar ou voltar para a aba.
- **Histórico** mostra quem mudou o quê e quando.

## 6. Encerrar e repetir

| Quero... | Botão |
|---|---|
| Tirar do ar **agora** (algo saiu errado) | **Desativar**. Não pede código |
| Voltar uma campanha desativada | **Reativar**, enquanto o período não acabar |
| Repetir no ano que vem | **Duplicar**: cria um rascunho igual, com os descontos e sem as datas. Confira os preços |
| Guardar sem poder usar de novo | **Arquivar** |
| Apagar de vez | **Excluir** (não vale para a que está no ar: desative antes) |

Se um cliente estava com o carrinho aberto quando o preço mudou, a loja recusa o envio, avisa que **o preço mudou** e mostra o novo total para ele confirmar. O pedido nunca é gravado com um valor diferente do que ele viu.
