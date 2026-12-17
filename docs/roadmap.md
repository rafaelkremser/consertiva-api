# Roadmap da Consertiva API

Plano para levar a API até a produção. É a referência única do que já foi feito, do que vem a seguir e por quê.

**Última atualização:** 2026-12-17

## Como usar este documento

- **Fases por gravidade:**
  - **P0:** impede o deploy.
  - **P1:** sobe, mas quebra ou vaza dados em produção.
  - **P2:** necessário para operar o sistema no dia a dia.
  - **P3:** escala e LGPD, depois dos primeiros clientes.
- **Cada item é commitado direto na `dev`, sem PR.** A `main` guarda só o que está em produção: a cada deploy, ela avança até a `dev` (`git merge --ff-only dev`), e o deploy sai dela. Até 2026-12-14, cada item teve uma branch curta e um PR, que as tabelas citam; de 2026-12-14 a 2026-12-16, os commits foram direto na `main`. O commit que conclui um item também atualiza este documento: status, data e, se houver, a decisão tomada.
- As decisões ficam registradas com o motivo, para não serem rediscutidas sem necessidade.

## Resumo

| Fase | Feitos | Total |
|---|:-:|:-:|
| P0: bloqueadores de deploy | 8 | 8 |
| P1: quebra ou vaza em produção | 4 | 4 |
| P2: operação | 5 | 7 |
| P3: escala e LGPD | 0 | 5 |
| Assinatura | 0 | 6 |

**Próximo:** a API está no ar desde 2026-12-16, com a loja demo para recrutadores (checklist abaixo). Antes do primeiro cliente, ainda o P2-4 (monitoramento de erros). Os pedidos do frontend à API ficam no roadmap do `consertiva-web`, e cada um vira um commit aqui.

## P0: bloqueadores de deploy

| # | Item | Status | Onde |
|---|---|---|---|
| P0-1 | `.env.example` alinhado e script das chaves JWT | Feito | `ab7df98` |
| P0-2 | Login isolado por loja (subdomínio) | Feito | [PR #1](https://github.com/rafaelkremser/consertiva-api/pull/1) |
| P0-3 | Controle de acesso por papel | Feito | [PR #3](https://github.com/rafaelkremser/consertiva-api/pull/3) |
| P0-4 | Limite de tentativas no login e no cadastro | Feito | [PR #4](https://github.com/rafaelkremser/consertiva-api/pull/4) |
| P0-5 | `helmet`, CORS configurável e Swagger fora de produção | Feito | [PR #6](https://github.com/rafaelkremser/consertiva-api/pull/6) |
| P0-6 | bcrypt com custo 12 e login com tempo constante | Feito | [PR #7](https://github.com/rafaelkremser/consertiva-api/pull/7) |
| P0-7 | `start:prod` aplicando as migrations | Feito | [PR #8](https://github.com/rafaelkremser/consertiva-api/pull/8) |
| P0-8 | Dependências vulneráveis | Feito | `ded7842` |

**P0-5: `helmet`, CORS configurável e Swagger fora de produção.** Feito.
- **CORS:** as origens vêm de `CORS_ORIGINS`. Como cada loja tem o seu subdomínio, a variável aceita `https://*.consertiva.com.br`, que libera exatamente um nível de subdomínio. Vazia, nenhum site consegue chamar a API pelo navegador.
- **Cabeçalhos de segurança:** o `helmet` acrescenta os cabeçalhos HTTP de segurança e esconde que a API usa Express.
- **Swagger:** só sobe com `SWAGGER_ENABLED=true`. Sem a variável, fica desligado, que é o caso de produção.
- **Testes:** a configuração HTTP fica em `src/infra/http/configure-http.ts`, testada sem subir a API inteira. Isso também cobre o `TRUST_PROXY_HOPS` do P0-4.

**P0-6: bcrypt com custo 12 e login com tempo constante.** Feito.
- **Custo 12:** cada verificação de senha leva cerca de 230 ms, contra 15 ms no custo 8. Adivinhar uma senha a partir de um hash vazado fica cerca de 16 vezes mais caro.
- **Login com tempo constante:** antes, um e-mail sem conta era recusado na hora, sem verificar senha, e um e-mail com conta levava o tempo do bcrypt. Com o custo maior, a diferença ficaria grande o bastante para descobrir quais e-mails têm conta numa loja. Agora o login sempre verifica uma senha: sem usuário, compara com um hash fictício e recusa. Medido na API: 293 ms com o e-mail existente e 292 ms com um e-mail sem conta.

**P0-7: `start:prod` aplicando as migrations.** Feito.
- **`start:prod`** agora é `prisma migrate deploy && node dist/main`: aplica as migrations pendentes e só sobe a API se elas derem certo. Com o banco inacessível ou sem `DATABASE_URL_UNPOOLED`, a API não sobe e o erro aparece no log.
- **`npm run prisma:deploy`** aplica só as migrations, para serviços de hospedagem que têm uma etapa própria de release antes de iniciar a aplicação.
- **O CLI do Prisma passou para as dependências de produção.** Antes, ele só vinha numa instalação sem as dependências de desenvolvimento por um detalhe do lockfile (marcado como `devOptional`), e sumiria com `--omit=optional` ou outro gerenciador de pacotes. Sem ele, o `postinstall` (`prisma generate`) também falharia.
- **Testado** num branch temporário do Neon copiado do `production`, já apagado: a primeira subida aplicou a migration do slug, a segunda não tinha nada pendente, e com a URL errada ou ausente a API não subiu. O `production` em si continua sem a migration do slug até o primeiro deploy.

**P0-8: dependências vulneráveis.** As vulnerabilidades em produção caíram de 27 (1 crítica) para 6, e nenhuma das restantes é alcançável por requisição (ver "Débitos conhecidos").

### Feito fora das fases

- Swagger em `/api/docs` e o endpoint `GET /devices/:id` (`fdb7c76`).
- Banco no Neon, com os branches `production` e `dev` (`b5f3958`, `32b8850`).
- TypeScript 6.0, Prisma Client gerado no `postinstall` e editor usando o TypeScript do projeto ([PR #2](https://github.com/rafaelkremser/consertiva-api/pull/2)).
- Primeiros testes do projeto: unitários com jest e repositórios em memória em `test/`.
- Cadastro com aprovação ([PR #13](https://github.com/rafaelkremser/consertiva-api/pull/13)), detalhado abaixo.
- A1, pedido do frontend: as listas de clientes, aparelhos do cliente e OS devolvem `meta: { page, perPage, totalCount }`, contado com os mesmos filtros da página ([PR #14](https://github.com/rafaelkremser/consertiva-api/pull/14)). Testado contra o banco real: 23 clientes deram 20 na primeira página e `totalCount` 23; a busca e o filtro de status contaram só o que encontram.
- A6, pedido do frontend: excluir cliente ou aparelho que tem OS responde 409, e excluir um cliente sem OS apaga os aparelhos dele na mesma transação ([PR #15](https://github.com/rafaelkremser/consertiva-api/pull/15)). Antes, os três casos davam 500, porque o banco recusa apagar registro referenciado e os casos de uso não verificavam. Testado contra o banco real antes e depois da correção.
- A2, pedido do frontend: a lista de OS devolve um resumo de cada uma, com nome e telefone do cliente, tipo, marca e modelo do aparelho e o nome do técnico, lidos na mesma consulta; ganhou o filtro `number`; e o filtro `status` passou a ser validado, respondendo 400 em vez de 500 ([PR #16](https://github.com/rafaelkremser/consertiva-api/pull/16)). Testado contra o banco real.
- A3, pedido do frontend: `GET /users` lista a equipe da loja em ordem alfabética, com filtro `role` (por exemplo, só técnicos), sem paginação ([PR #18](https://github.com/rafaelkremser/consertiva-api/pull/18)). Testado contra o banco real, inclusive com atendente vendo a lista e recebendo 403 ao tentar criar alguém.
- Loja de demonstração para testes manuais: `npm run seed:dev`, com a API rodando, cria a loja `oficina-demo` com dono, técnico e atendente, 24 clientes, 14 aparelhos e 12 OS em todos os status, passando pela própria API. Numa API com aprovação, a loja fica pendente até `npm run tenants:activate -- oficina-demo`; rodar de novo numa loja com dados não muda nada. Os logins ficam no começo de `scripts/seed-dev.mjs`.
- A9, aviso ao cliente ([PR #19](https://github.com/rafaelkremser/consertiva-api/pull/19)), detalhado abaixo.
- A4, métricas para o dashboard ([PR #20](https://github.com/rafaelkremser/consertiva-api/pull/20)), e A13, por técnico e por etapa ([PR #21](https://github.com/rafaelkremser/consertiva-api/pull/21)), detalhados abaixo.
- A8, pedido do frontend: editar a OS não muda mais o técnico ([PR #22](https://github.com/rafaelkremser/consertiva-api/pull/22)).
  - **O problema:** o técnico pode editar a OS, e a edição aceitava `technicianId`. Assim ele conseguia se atribuir a uma OS sem passar pela rota de atribuição, que é só de dono e administrador, e sem nada no histórico. A edição nem conferia se o técnico era da mesma loja.
  - **A correção:** o campo saiu da validação e do caso de uso da edição, e um `technicianId` enviado é descartado. O técnico só muda pela rota de atribuição, que confere a loja e grava no histórico.
  - **Testes:** o caso de uso da edição ganhou testes (mantém o técnico, recusa OS de outra loja, avisa quando a OS não existe). Um teste da rota confere que o `technicianId` do corpo não chega ao caso de uso; com o campo de volta na validação, ele falha.
  - **Efeito colateral:** tirar o técnico de uma OS deixou de ser possível. O frontend não oferece isso; se precisar, a rota de atribuição passa a aceitar "nenhum", com registro no histórico.
- A12, pedido do frontend: tirar alguém da equipe e mudar o papel ([PR #25](https://github.com/rafaelkremser/consertiva-api/pull/25)).
  - **Rotas:** `PATCH /users/:id/active` (`{ isActive }`) e `PATCH /users/:id/role` (`{ role }`), só para dono e administrador.
  - **Quem altera quem:** a mesma regra da criação de usuários. O dono altera administradores, técnicos e atendentes; o administrador, só técnicos e atendentes, e não promove ninguém a administrador. Ninguém altera o dono nem a si mesmo, para a loja não ficar sem quem a administre.
  - **Efeito:** quem é desativado não entra mais e tem a renovação do token recusada. O papel novo chega na próxima renovação. As duas coisas valem em até 15 minutos, o tempo do token de acesso. As OS e o histórico da pessoa ficam como estavam, e ela deixa de poder receber OS novas (a atribuição recusa quem está desativado).
  - **Testes:**
    - os casos de uso cobrem cada combinação de papéis;
    - nos de ponta a ponta, uma pessoa desativada não entra, não renova o token e não recebe OS, e volta a entrar depois de reativada;
    - o papel novo vale na próxima renovação;
    - as duas rotas entraram no teste de isolamento entre lojas.
- A11, pedido do frontend: trocar a própria senha, e redefinir a de quem esqueceu ([PR #26](https://github.com/rafaelkremser/consertiva-api/pull/26)).
  - **`PATCH /user/password`** (`{ currentPassword, newPassword }`), para todos os papéis.
    - A pessoa prova que sabe a senha atual; a nova tem o mesmo mínimo da criação, 8 caracteres desde o A18 (antes, 6).
    - Senha atual errada responde 403, e não 401: para o frontend, 401 é token vencido, que ele renovaria e tentaria de novo.
    - A rota tem o mesmo limite de tentativas do login, para uma sessão roubada não servir para adivinhar a senha.
  - **Redefinir, para quem esqueceu:** `npm run users:reset-password -- <endereço> <e-mail>` gera uma senha temporária de 12 caracteres e mostra na tela. A equipe da Consertiva passa a senha para a pessoa, que troca pela tela. É o quebra-galho até existir "esqueci minha senha" por e-mail.
  - **Testes:**
    - unitários da troca e da redefinição;
    - nos de ponta a ponta: senha atual errada (403), senha curta (400), e a antiga parando de valer;
    - contra um banco temporário: a troca pela tela do frontend, e o comando de redefinir, com login usando a senha temporária.
- A10, pedido do frontend: o e-mail não diferencia maiúsculas e minúsculas ([PR #27](https://github.com/rafaelkremser/consertiva-api/pull/27)).
  - **Antes:** "Ana@loja.com" e "ana@loja.com" eram duas contas diferentes, e o login só entrava com o e-mail escrito igual ao cadastro.
  - **Agora:** o e-mail é guardado e procurado em minúsculas e sem espaços nas pontas (`normalizeEmail`). Vale para o cadastro da loja (o e-mail dela e o do dono), a criação de usuário, o login e o comando de redefinir senha.
  - **No banco:**
    - a migration `normalize_emails` converte os e-mails que já existem;
    - se houver duas contas que só diferem nas maiúsculas, ela para antes de mudar qualquer coisa e mostra os ids, para alguém decidir qual fica. Em 2026-11-23 não havia nenhum e-mail com maiúsculas, nem no `dev` (36 usuários e 18 lojas) nem no `production` (vazio);
    - uma restrição (`CHECK`) recusa e-mail fora do padrão, para uma gravação futura que esqueça de normalizar dar erro em vez de criar uma segunda conta para a mesma pessoa.
  - **Testes:**
    - unitários: login, criação de usuário, cadastro e redefinição com o e-mail escrito de outro jeito. Sem a normalização, os de login e de criação falham;
    - de ponta a ponta: cadastro com maiúsculas guardado em minúsculas, login com outra combinação, e 409 para a loja e para o colega repetidos com outra caixa;
    - ensaio da migration num branch temporário do `dev`, com e-mails misturados e um par repetido: parou mostrando os dois ids; sem o par, converteu tudo; o banco recusou um e-mail novo com maiúsculas; e o `prisma migrate diff` não viu diferença para o schema;
    - os testes de ponta a ponta também numa cópia do `production`, onde as cinco migrations pendentes aplicaram sem erro.
- A15, pedido do frontend em 2026-12-15: o problema relatado da OS perdeu o mínimo de 10 caracteres, ao abrir e ao editar.
  - **Antes:** "Não liga", o relato mais comum, tem 8 caracteres e era recusado.
  - **Agora:** o texto só não pode ficar vazio, e os espaços nas pontas saem.
  - **Teste de ponta a ponta:** "Não liga" entra ao abrir a OS, "Sem som" entra ao editar, e um texto só com espaços dá 400 nos dois.
- A16, pedido do frontend em 2026-12-16: `GET /service-orders/number/:number` traz a OS pelo número que a loja vê, para o endereço da tela da OS levar o número (`/service-orders/30`) no lugar do id.
  - **Só entre as OS da loja de quem pede:** cada loja numera a partir de 1, então a OS de mesmo número de outra loja não é encontrada nem revelada (404).
  - **As outras rotas da OS** (status, itens, histórico, edição) continuam recebendo o id, que vem na resposta.
  - **Testes:** de unidade, de ponta a ponta (a resposta é igual à da busca pelo id, 404 para um número que não existe e 400 para 0 ou letras) e no isolamento entre lojas.
- A17, pedido do frontend em 2026-12-16: valores e quantidades que não cabem no banco dão 400, e não mais 500.
  - **O problema:** os valores são `Decimal(10, 2)`, até 99.999.999,99, e a quantidade do item é `Int`, mas as rotas só conferiam o mínimo. Um valor maior, uma quantidade com casas decimais ou um item cujo total (quantidade × valor unitário) passasse do limite faziam o banco recusar a gravação, e a resposta era 500. O orçamento, o valor final e o desconto também aceitavam números negativos, e um desconto negativo aumentava o total.
  - **Agora:** os limites ficam em `src/infra/http/schemas/amounts.ts`, usados pela rota do item e pela edição da OS:
    - o valor unitário, o orçamento, o valor final e o desconto vão de 0 a 99.999.999,99;
    - a quantidade é inteira, de 1 até o limite do `Int`;
    - o total do item é conferido em centavos, então 3 × 33.333.333,33 entra e 3 × 33.333.333,34 não.
  - **No front:** a máscara de dinheiro (F11) já para em 99.999.999,99, e o diálogo do item avisa quando o total passa do limite, antes de enviar.
  - **Testes:**
    - de unidade, os limites;
    - de ponta a ponta, cada recusa, e o total no limite exato gravado no banco;
    - de mutação, cada limite quebrado, inclusive a ligação nos dois controllers, pego pelos testes.
- A18, pedido do dono do projeto em 2026-12-17: a senha nova tem pelo menos 8 caracteres, e não mais 6.
  - **Onde vale:** em toda rota em que se escolhe uma senha: a do dono no cadastro (`POST /accounts`), a de quem entra na equipe (`POST /users`) e a nova, na troca da própria senha (`PATCH /user/password`). O mínimo fica num lugar só, `src/infra/http/schemas/password.ts`.
  - **O login não confere o tamanho:** uma senha escolhida antes, com 6 ou 7 caracteres, continua entrando, até a pessoa alterá-la.
  - **Testes:** de unidade, o limite (7 caracteres recusados, 8 aceitos); de ponta a ponta, as três rotas recusando 7 e aceitando 8; e de mutação, o mínimo de 6 de volta em cada rota, pego pelo teste de ponta a ponta.
- A19, pedido do dono do projeto em 2026-12-17: a busca por id exige a loja. Commit [`a67dd9b`](https://github.com/rafaelkremser/consertiva-api/commit/a67dd9b).
  - **Antes:** o `findById` dos repositórios buscava só pelo id, e cada caso de uso conferia depois se o registro era da loja de quem pede, respondendo 403. Um caso de uso novo que esquecesse a conferência daria acesso aos dados de outra loja, e o 403 revelava que o id existia em alguma loja.
  - **Agora:** o `findById` de usuários, clientes, aparelhos e OS recebe a loja (`findById(tenantId, id)`) e filtra na própria consulta. O registro de outra loja nem é encontrado, e a resposta é 404, a mesma de um id que não existe. Um caso de uso novo não compila sem informar a loja.
  - **O que saiu:** as conferências depois da busca, em 20 casos de uso, e o 403 que elas davam em 14 rotas. Os 403 por papel continuam (por exemplo, o administrador que tenta alterar o dono).
  - **A busca da loja** (`TenantsRepository.findById`) continua só pelo id, porque a própria loja é o escopo.
  - **Testes:**
    - de unidade: os 7 testes de registro de outra loja passaram a esperar "não encontrado";
    - de ponta a ponta: as 21 tentativas do teste de isolamento passaram a exigir 404;
    - de mutação: com o filtro da loja tirado da busca da OS, e depois da busca de usuários, o teste de isolamento falhou.
- A20, pedido do dono do projeto em 2026-12-17: a garantia conta da entrega, e não do dia em que o aparelho ficou pronto.
  - **Antes:** mudar a OS para "Pronta" gravava o fim da garantia, 90 dias depois. A tela da OS já dizia "90 dias depois da entrega", e um aparelho que ficasse semanas esperando retirada perdia esse tempo de garantia.
  - **Agora:** "Pronta" grava só a data em que ficou pronta, e "Entregue" grava a entrega e o fim da garantia, os `warrantyDays` da OS depois da entrega. Enquanto a OS não é entregue, a garantia fica vazia, e a tela mostra "90 dias depois da entrega".
  - **Dados que já existem:** a migration `20261217120000_warranty_from_delivery` recalcula a garantia de todas as OS pela data de entrega, e apaga a das que não foram entregues. Num branch temporário da `dev`, 14 OS entregues estavam com a data errada e 4 não entregues tinham garantia; depois da migration, nenhuma. Em produção só existe a loja demo, com 30 OS, que é recriada todo dia já pela regra nova.
  - **A demo** monta a garantia pela entrega, como o caso de uso.
  - **Testes:** de unidade, a OS pronta sem garantia e a entregue com os dias contados da entrega, e as OS da demo; de ponta a ponta, a OS completa sem garantia em "Pronta" e com 90 dias da entrega em "Entregue"; e de mutação, a conta fora da entrega na entidade e na demo, pega pelos testes.
- A21, pedido do dono do projeto em 2026-12-17: o fim da garantia é um dia, e não um instante.
  - **Antes:** a garantia era o instante da entrega mais os dias. O front mostra o fim da garantia como um dia sem hora, lido em UTC, como a previsão de entrega. Uma entrega depois das 21h de Brasília, já o dia seguinte em UTC, mostrava a garantia terminando um dia depois.
  - **Agora:** o fim da garantia é o dia da entrega na loja (`STORE_TIME_ZONE`) mais os dias da garantia, guardado à meia-noite UTC, como a previsão. A conta fica em `getWarrantyEnd`, na entidade da OS, e a demo usa a mesma função.
  - **Dados que já existem:** a migration `20261217200000_warranty_store_day` regrava a garantia das OS entregues como esse dia. Ensaiada num branch temporário da `dev` (16 entregues) e numa cópia de produção (13 entregues): todas bateram com a conta feita em JavaScript, e o SQL dá o mesmo dia que os testes para uma entrega às 23h30.
  - **Testes:** de unidade, uma entrega às 14h e outra às 23h30 de Brasília, e as OS da demo; de ponta a ponta, a OS completa; e de mutação, o dia contado em UTC na entidade e o instante de volta na demo, pegos pelos testes.

**A4 e A13: métricas.** Feito.
- **`GET /metrics/operations`,** para todos os papéis: OS por status (todos os status, os vazios com zero), em andamento (de "Aberta" a "Aguardando peças", `ACTIVE_STATUSES`), atrasadas (em andamento com a previsão antes de hoje), prontas para retirada e esperando aviso.
- **`GET /metrics/revenue`,** só para dono e administrador:
  - entregas e faturamento do mês, do dia 1 até agora;
  - o mesmo trecho do mês anterior, para comparar: no dia 10, o mês passado conta até o dia 10, e um mês mais curto conta inteiro;
  - os últimos 30 dias, um a um, os sem entrega com zero.
- **Faturamento** é o total das OS entregues, contadas no dia da entrega, pela regra do total da OS: valor final, senão orçamento, senão a soma dos itens, menos o desconto. A conta roda no banco (`$queryRaw`, o primeiro SQL escrito à mão do projeto), e as datas são passadas em texto ISO e convertidas para UTC lá, sem depender do fuso da sessão.
- **Dias e meses no fuso de Brasília** (`STORE_TIME_ZONE` em `src/core/time/time-zone.ts`), porque a loja não tem fuso próprio ainda.
- **Índice dos itens por OS:** a tabela de itens não tinha índice em `service_order_id`, e o Postgres não cria um para chave estrangeira sozinho. Abrir uma OS lia a tabela inteira de itens; agora usa o índice, e as métricas também.
- **`GET /metrics/technicians`** (A13), só para dono e administrador: por técnico, em andamento e atrasadas agora; concluídas (ficaram prontas), entregues e faturamento no mês. Lista quem pode pegar OS (ativo e não atendente), mesmo sem nenhuma, e quem tem OS atribuída; as sem técnico vêm à parte. O técnico não vê nem os próprios números.
- **`GET /metrics/stage-times`** (A13), só para dono e administrador: a mediana do tempo que as OS ficam em cada status, de "Aberta" a "Pronta", nos últimos 90 dias, para a loja toda e nunca por pessoa. Sai do histórico de mudanças de status; a primeira etapa conta da entrada da OS, porque abrir a OS não grava histórico. Uma etapa entra quando termina, com o tempo desde que começou, mesmo antes dos 90 dias.
- **Testado contra o banco real,** num branch temporário com entregas espalhadas em agosto, setembro e outubro, inclusive uma no dia 30/09 às 23h de Brasília (já 1º/10 em UTC). Os números bateram com a conta feita à mão: 4 entregas e R$ 929,90 no mês, 1 e R$ 250,00 no mesmo trecho de setembro, 2 atrasadas (a que vence hoje não conta), 3 esperando aviso. O técnico vê as operações e recebe 403 no faturamento. Num segundo branch, com técnicos atribuídos e um histórico de status montado à mão: os números por técnico e os tempos por etapa bateram com a conta e com o teste unitário (2 h em "Aberta", 13 h em "Em análise", 3 dias em "Aguardando peças"), e o técnico recebe 403 nas duas rotas.

**A9: aviso ao cliente.** Feito.
- **O aviso é separado do status.** A OS guarda quando a loja avisou o cliente (`customer_notified_at`), e qualquer mudança de status apaga essa data, porque o aviso valia para o status anterior.
- **Precisa avisar** quando a OS está "Pronta" (`COMPLETED`) ou "Aguardando aprovação" (`WAITING_APPROVAL`) e ainda não teve aviso. A regra fica na entidade (`needsCustomerNotice`), e a lista e a OS completa devolvem o resultado.
- **`POST /service-orders/:id/notices`** registra o aviso com o canal (WhatsApp, telefone, SMS, e-mail, pessoalmente) e uma observação opcional, para todos os papéis, e grava `CUSTOMER_NOTIFIED` no histórico na mesma transação.
- **`GET /service-orders?needsCustomerNotice=true`** traz só as OS que precisam de aviso, e combina com os outros filtros.
- **Testado contra o banco real,** num branch temporário: a migration aplicada sem diferença para o schema, a atendente registrando o aviso, o filtro caindo de 3 para 2 e a OS voltando a pedir aviso depois de sair de "Pronta" e voltar.

**Cadastro com aprovação.** Feito.
- **A loja nova nasce inativa.** O cadastro continua público, mas ninguém entra até a loja ser liberada. Com `TENANT_AUTO_APPROVAL=true`, volta a nascer liberada, para quando houver cobrança (ver "Assinatura").
- **Login de loja pendente:** com a senha certa, a API responde 403 ("Tenant is not active."), e o frontend explica que a loja aguarda aprovação. Com a senha errada, a resposta continua 401, então só quem já provou ser usuário da loja descobre que ela está pendente.
- **Comandos para o dono da Consertiva** (depois do `npm run build`, contra o banco do `DATABASE_URL`):
  - `npm run tenants:inactive` lista as lojas aguardando aprovação, da mais antiga para a mais nova;
  - `npm run tenants:activate -- <endereço>` libera a loja.
- **Testado** num branch temporário do Neon, junto com o frontend: cadastro pendente, 401 com a senha errada, 403 com a certa, listagem, liberação e login depois de liberada.

## P1: quebra ou vaza em produção

| # | Item | Status | Onde |
|---|---|---|---|
| P1-1 | Refresh token (acesso de 15 min, renovação de 7 dias) | Feito | [PR #9](https://github.com/rafaelkremser/consertiva-api/pull/9) |
| P1-2 | Transações nos fluxos que gravam mais de um registro | Feito | [PR #10](https://github.com/rafaelkremser/consertiva-api/pull/10) |
| P1-3 | Itens da OS carregados junto com a OS | Feito | [PR #11](https://github.com/rafaelkremser/consertiva-api/pull/11) |
| P1-4 | Numeração da OS sem duplicar | Feito | [PR #12](https://github.com/rafaelkremser/consertiva-api/pull/12) |

**P1-1: refresh token.** Feito.
- **Login:** devolve dois tokens no corpo da resposta: o de acesso (`access_token`, 15 minutos) e o de renovação (`refresh_token`, 7 dias). Antes havia um só, de 7 dias.
- **`POST /refresh`:** recebe o token de renovação e devolve um token de acesso novo. O de renovação não é trocado, então a sessão acaba 7 dias depois do login.
- **A renovação consulta o banco:** o usuário e a loja precisam continuar ativos, e o papel vem do cadastro atual. Desativar alguém corta o acesso em até 15 minutos, e uma mudança de papel passa a valer em até 15 minutos.
- **Os dois tokens usam a mesma chave e se distinguem pelo campo `type`:** o de renovação não abre rotas, e o de acesso não serve para renovar.
- **Token com conteúdo inesperado responde 401.** Antes, um token bem assinado com conteúdo fora do formato viraria erro 500.
- **Limite:** 30 renovações por minuto por IP.

**P1-2: transações.** Feito.
- **O problema:** uma falha no meio de uma operação deixava dados pela metade. O cadastro podia criar a loja sem o dono, e a mudança de status e a atribuição de técnico podiam ficar sem o registro no histórico.
- **`TransactionManager`** (`src/core/transactions`): o domínio pede "rode isto de forma atômica" sem saber que existe Prisma. Se algo falhar lá dentro, tudo o que foi gravado é desfeito.
- **Os repositórios entram na transação sozinhos:** eles acessam o banco por `this.prisma.client`, que devolve a transação aberta quando existe uma. Repositório novo precisa seguir esse padrão, e nunca usar `this.prisma.<modelo>` direto.
- **Aplicado** no cadastro (loja e dono), na mudança de status e na atribuição de técnico (OS e histórico). No cadastro, o hash da senha (cerca de 230 ms) roda antes de abrir a transação, para ela segurar a conexão só durante as gravações.
- **Testado contra o banco real:** sem transação, um erro do banco deixava a loja sem dono; com transação, a loja é desfeita. Uma transação dentro de outra se junta a ela, e duas transações ao mesmo tempo não se misturam.

**P1-3: itens da OS.** Feito.
- **O problema:** o mapper criava a lista de itens sempre vazia, e o repositório não lia os itens do banco. Toda OS lida do banco aparecia sem itens, e o total calculado a partir deles saía zero.
- **Leitura:** a OS vem do banco com os itens, na ordem em que foram incluídos, na busca por ID, na busca por número e na listagem. O mapper exige os itens no tipo que recebe, então uma consulta nova que esqueça de carregá-los não compila.
- **Gravação pela OS:** adicionar e remover item passam pela própria OS (`addItem` e `removeItem`). O repositório da OS grava, na mesma transação, a OS e as mudanças da lista de itens. O repositório de itens perdeu os métodos de acesso direto e só é usado pelo repositório da OS.
- **Item de outra OS:** remover, pelo endereço de uma OS, um item que pertence a outra responde 404 (antes, 403).
- **Resposta:** `GET /service-orders/:id` e a listagem passam a trazer `items` e `totalItemsCost`.
- **Testado contra o banco real:** no código anterior, uma OS com 2 itens gravados voltava com 0 itens e total 0; agora volta com os 2 e o total certo. Se a gravação de um item falha, a alteração da OS também é desfeita.

**P1-4: numeração da OS.** Feito.
- **O problema:** o próximo número era calculado como "maior número + 1", fora de uma transação. Duas OS criadas ao mesmo tempo na mesma loja recebiam o mesmo número, e a segunda falhava na restrição de unicidade do banco (erro 500).
- **Contador por loja:** a tabela `service_order_counters` guarda o último número dado em cada loja. Criar uma OS incrementa o contador e grava a OS na mesma transação. O banco trava o contador da loja até o fim da transação, então duas OS simultâneas esperam uma pela outra em vez de ler o mesmo número. Lojas diferentes não esperam umas pelas outras.
- **Sem buracos:** se a criação falha depois de pegar o número, a transação desfaz o incremento e o número volta para a próxima OS.
- **Migration:** cria o contador de cada loja a partir do maior número que ela já tem. Lojas sem OS ganham o contador na primeira OS.
- **Testado contra o banco real** (num branch temporário copiado do `dev`): no código anterior, de 10 OS criadas ao mesmo tempo, só 2 deram certo; agora saem as 10, numeradas de 1 a 10. Medido daqui, as 10 levaram 0,7 s no total, porque são gravadas uma de cada vez.

## P2: operação

| # | Item | Status |
|---|---|---|
| P2-1 | Definir a hospedagem da API | Feito: Fly.io, com os arquivos do deploy no [PR #22](https://github.com/rafaelkremser/consertiva-api/pull/22). Planejado em São Paulo, foi para Ashburn, na Virgínia, no primeiro deploy, em 2026-12-16 |
| P2-2 | Logs estruturados (Pino), com um ID por requisição | Pendente |
| P2-3 | `GET /health` para o host monitorar a API | Feito ([PR #29](https://github.com/rafaelkremser/consertiva-api/pull/29)), detalhado abaixo |
| P2-4 | Monitoramento de erros (Sentry) | Pendente |
| P2-5 | Testes de ponta a ponta contra banco: cadastro e login, isolamento entre lojas, OS completa, papéis | Feito, em [`test/e2e`](../test/e2e) (detalhado abaixo) |
| P2-6 | Dockerfile e docker-compose de produção | Feito: o `Dockerfile` veio com o deploy ([PR #22](https://github.com/rafaelkremser/consertiva-api/pull/22)). Não há docker-compose de produção: o Fly roda a imagem e o banco é o Neon |
| P2-7 | CI no GitHub Actions: build, testes, `prisma validate`, `npm audit --omit=dev` | Feito em 2026-12-17, detalhado abaixo |

**P2-3: rota de saúde.** Feito.

- **`GET /health`:** pública, sem token. Responde 200 `{ "status": "ok" }` quando a API consegue um `SELECT 1` no banco em até 3 segundos, e 503 quando não consegue. O motivo da falha vai para o log, não para a resposta.
- **No `fly.toml`:** o Fly chama a rota a cada 30 segundos, com 15 segundos de folga na subida, e um deploy só termina com ela passando. As chamadas só acontecem com a máquina ligada, então não a mantêm acordada, nem o Neon.
- **Testes:** os de unidade cobrem o 503 com o banco recusando e com o banco sem responder; o de ponta a ponta, o 200 contra o banco real e sem token.

**P2-5: testes de ponta a ponta.** Feito.

- **`npm run test:e2e`:**
  - cria um branch temporário do Neon a partir do `dev` e aplica as migrations nele;
  - roda os testes de `test/e2e`, cada arquivo com a API inteira (o `AppModule`, como o `main.ts` sobe), e cada teste com lojas novas;
  - apaga o branch no fim. Se o script parar no meio, o branch expira em duas horas.
- **O que é testado** (98 testes, uns 30 segundos):
  - **cadastro e login:** cadastro, login, a renovação do token, senha errada, loja que não existe, endereço em uso, a mesma pessoa dona de duas lojas, cada uma com a sua senha, e o mínimo de 8 caracteres onde se escolhe uma senha (A18);
  - **loja aguardando aprovação:** com `TENANT_AUTO_APPROVAL` desligado, o login responde 403 até a loja ser liberada;
  - **isolamento entre lojas:**
    - a loja A tenta ler, editar, apagar ou usar pelo ID cada coisa da loja B: cliente, aparelho, OS, item, histórico, aviso, técnico, e a OS também pelo número;
    - são 21 tentativas, todas respondidas com 404, como se o registro não existisse, e os registros da B continuam iguais;
    - as duas lojas têm uma OS número 1, e a A, pedindo esse número, recebe a dela;
    - a lista de aparelhos de um cliente da B volta vazia, como para um cliente que não existe;
    - as listas e as métricas da A só mostram o que é dela;
  - **a OS completa:** numeração por loja, a busca pelo número (A16), o problema relatado curto (A15), itens, os limites dos valores (A17), desconto, técnico, os dois avisos, a entrega, a garantia contada da entrega (A20), o histórico e o faturamento no Início;
  - **os papéis:** cada rota da matriz para dono, administrador, técnico e atendente, e o 401 sem sessão;
  - **a rota de saúde e a loja demo:** detalhadas no P2-3 e em "Loja demo para recrutadores".
- **Prova:** com a conferência de loja desligada de propósito na leitura da OS, o teste de isolamento falhou. Em 2026-12-17, o mesmo com o filtro da loja tirado da busca da OS e da busca de usuários.
- **Regra para rotas novas:** toda rota que recebe um ID entra na lista de `test/e2e/tenant-isolation.e2e-spec.ts`. Como o isolamento entre lojas é só da aplicação (sem RLS no banco), é esse teste que o compensa.
- **Os testes não usam o `.env`:** eles exigem o banco temporário (sem ele, param na hora) e geram um par de chaves JWT próprio.

**P2-7: CI.** Feito em 2026-12-17.

- **Onde:** `.github/workflows/ci.yml`, a cada push na `dev` e na `main` e em cada PR, com o Node 24 do `Dockerfile`. Não usa segredos nem banco.
- **Passos:**
  - `npm ci`, cujo `postinstall` gera o client do Prisma sem banco;
  - `prisma validate`;
  - `tsc --noEmit`, que confere também `test/`, fora do build;
  - `npm run build` e `npm test`;
  - `npm audit --omit=dev --audit-level=critical`.
- **Ficam fora:**
  - os testes de ponta a ponta, que precisam de um branch do Neon. Rodar no CI pede uma chave do Neon nos segredos do repositório;
  - o lint, porque o ESLint não tem configuração (Limpeza contínua).
- **Dependências:** antes do CI, o `npm audit fix`, sem versão maior, levou os alertas de produção de 16 (1 crítico, 10 altos, 5 moderados) a 5 altos.
  - Subiram o `@nestjs/platform-express` (11.2.7 para 11.2.14, com o `body-parser` 2.4.0 e o `multer` 2.5.0), o `@nestjs/swagger`, o `cross-spawn` e outras dependências indiretas.
  - O Prisma foi de 7.10.0 para 7.10.1, e o client e o adapter foram junto, para as três versões baterem.
  - Testes de unidade, build e os 98 de ponta a ponta passaram com as versões novas, e os 10 do Playwright do front também.
- **Os 5 altos que sobravam** pediam uma versão maior. O CI só falha com alerta crítico.
- **zod 4,** no mesmo dia, a pedido do dono do projeto: o `zod` foi de 3.25 para 4.6.7, e o `zod-validation-error` de 3.5 para 5.0.1. Com isso, saíram 2 dos 5 alertas altos.
  - **Os esquemas** usam os formatos do zod 4 (`z.email()`, `z.uuid()`, `z.url()`) no lugar dos métodos de `z.string()`, que ficaram obsoletos. O refinamento do total do item passa a mensagem em `error`, e o pipe recebe um `ZodType`.
  - **A resposta 400 continua `{ message, statusCode, errors: { name, details } }`.** Só os itens de `details` mudam, para o formato do zod 4: por exemplo, `invalid_format` no lugar de `invalid_string`. O front não lê esses itens.
  - **O `z.uuid()` ficou mais rígido:** confere a versão e a variante do RFC 9562. Os ids que a API gera e os ids fixos da demo passam. Um id fora do padrão, como `11111111-1111-1111-1111-111111111111`, passa a dar 400, e não mais 404.
  - **Testes:** um teste novo do pipe fixa o formato da resposta 400 e pegou a mutação dele. Passam os tipos, o build, os 276 de unidade e os 98 de ponta a ponta.
- **Os 3 altos que sobram** são o `effect`, pelo `@prisma/config` (débito abaixo). Enquanto ele estiver lá, o CI continua falhando só com alerta crítico.

## P3: escala e LGPD

| # | Item | Status |
|---|---|---|
| P3-1 | Refresh token com rotação, que detecta reuso | Pendente |
| P3-2 | Registro de quem acessou dados pessoais (LGPD) | Pendente |
| P3-3 | Exclusão lógica com política de retenção | Pendente |
| P3-4 | Notificações por WhatsApp e e-mail quando a OS muda de status | Pendente |
| P3-5 | Redis: cache e contadores do limite de tentativas compartilhados entre instâncias | Pendente |

## Assinatura (depois dos primeiros clientes)

Hoje os primeiros clientes entram por contrato, com a loja liberada à mão. Esta fase troca a liberação manual pela cobrança.

| # | Item | Status |
|---|---|---|
| S-1 | Termos de uso e política de privacidade, aceitos no cadastro. A Consertiva trata os dados dos clientes de cada loja por conta dela (LGPD) | Pendente |
| S-2 | Confirmação de e-mail no cadastro | Pendente |
| S-3 | Planos e limites aplicados na API: usuários, OS por mês, recursos | Pendente |
| S-4 | Cobrança recorrente: o pagamento libera a loja, e a falta dele a suspende | Pendente |
| S-5 | Tela de planos e período de teste (ou plano grátis) | Pendente |
| S-6 | Cadastro sem aprovação (`TENANT_AUTO_APPROVAL=true`), depois de S-1, S-2 e S-4 | Pendente |

## Limpeza contínua

- O ESLint não tem arquivo de configuração, então `npm run lint` não funciona.
- O `.prettierrc` pede ponto e vírgula e linhas de 100, mas o código não usa ponto e vírgula e quebra em 80. Rodar o Prettier no projeto inteiro reformata arquivos sem motivo.
- `class-transformer` e `class-validator` estão instalados sem uso; a validação é feita com Zod.
- Os eventos de domínio da OS são disparados, mas nenhum handler é registrado. Usar (P3-4) ou parar de emitir.
- O Swagger não mostra o corpo das requisições, porque não lê os esquemas do Zod.
- As URLs do Neon trazem `sslmode=require`, e o `pg` avisa a cada conexão que hoje trata esse modo como `verify-full` e que isso muda na próxima versão. Trocar por `sslmode=verify-full` no `.env` e nos segredos de produção.

## Débitos conhecidos

Limitações aceitas de propósito, para resolver quando fizer sentido:

- **O Prisma 7 traz o `effect` com uma falha alta** (GHSA-7589-6fvf-x4pw, ReDoS no `Schema.TemplateLiteral`), pelo `@prisma/config`. Toda versão 7 do Prisma tem essa dependência, e o `npm audit` sugere voltar ao Prisma 6. O Prisma CLI só roda no build e no deploy, sem nada vindo de quem usa a API.
- **Os testes de ponta a ponta não rodam no CI:** precisam de um branch do Neon, e o CI não tem a chave.
- **O técnico vê todas as OS da loja,** não só as atribuídas a ele. Isso é um filtro por dono do registro, não por papel.
- **Desativar alguém ou mudar o papel leva até 15 minutos para valer:** o token de acesso que a pessoa já tem continua valendo até vencer, e só a renovação confere o banco. Para valer na hora, cada requisição teria de consultar o usuário no banco.
- **Trocar a senha não fecha as outras sessões:** como os tokens de renovação não são revogados (P3-1), quem estiver com a loja aberta em outro aparelho continua até a sessão de 7 dias vencer.
- **Não há "esqueci minha senha" por e-mail:** quem esquece pede à equipe da Consertiva, que redefine por comando (`users:reset-password`). O fluxo por e-mail precisa de um serviço de envio, o mesmo da confirmação de e-mail (S-2).
- **Não há regra por status:** qualquer papel pode levar a OS para qualquer status.
- **Atribuir técnico aceita qualquer usuário da loja,** inclusive um atendente.
- **O papel vem do token de acesso:** uma mudança de papel leva até 15 minutos para valer, o tempo de o token vencer e ser renovado. A exceção é a criação de usuários, que lê o papel do banco na hora.
- **Não há revogação de tokens:**
  - um token de renovação vazado vale até completar 7 dias do login;
  - "sair do sistema" é o frontend apagar os tokens, e quem tiver uma cópia continua podendo usá-la até vencer;
  - desativar o usuário ou a loja corta o acesso em até 15 minutos;
  - persistir os tokens no banco e trocar a cada uso (P3-1) resolve.
- **Eventos de domínio disparam antes do commit:** o repositório de OS dispara os eventos logo após gravar, ainda dentro da transação. Hoje nenhum evento tem handler, então não há efeito. Quando houver notificações (P3-4), um envio poderia sair para uma mudança que depois foi desfeita; os eventos terão de disparar só depois do commit.
- **Cadastros simultâneos com o mesmo endereço ou e-mail:** se dois pedidos passarem pela verificação ao mesmo tempo, o segundo esbarra na restrição de unicidade do banco e recebe erro 500 em vez de 409. Graças à transação, nada fica gravado pela metade.
- **Gravações simultâneas na mesma OS:** cada gravação regrava a OS inteira com o que foi lido no começo do pedido. Se duas pessoas editarem a mesma OS no mesmo instante (por exemplo, uma edita o diagnóstico enquanto a outra adiciona um item), a segunda gravação desfaz a mudança da primeira nos campos da OS. Os itens não se perdem, porque são gravados um a um. A solução é controlar a versão: a gravação só vale se a OS não mudou desde a leitura, e senão responde 409.
- **Loja inativa hoje quer dizer "aguardando aprovação".** Quando houver suspensão por falta de pagamento (S-4), o login e o frontend vão precisar distinguir os dois casos, com um status no lugar do `isActive`.
- **Cliente com OS não pode ser excluído,** nem por pedido do próprio cliente (LGPD). A saída é anonimizar os dados pessoais e manter a OS, junto com a exclusão lógica do P3-3.
- **Fuso único:** dias e meses das métricas seguem o horário de Brasília. Uma loja em outro fuso (Acre, Amazonas, Fernando de Noronha) vê o virar do dia uma ou duas horas fora; resolver pede um fuso por loja.
- **Faturamento não é recebimento:** a API não registra pagamentos, então o faturamento é o total das OS entregues. Uma OS paga antes da entrega, ou entregue sem pagar, aparece no dia da entrega.
- **Editar um cliente não confere telefone repetido:** só o cadastro verifica, e o banco não tem restrição de unicidade (só um índice), então a edição aceita o telefone de outro cliente da loja.
- **Ninguém é avisado de um cadastro novo:** a fila só aparece com `npm run tenants:inactive`. As notificações (P3-4) resolvem.
- **Os tokens ficam no frontend,** porque vêm no corpo da resposta: um script malicioso injetado no site (XSS) conseguiria lê-los. Guardar o de renovação num cookie que o JavaScript não lê é a alternativa, quando houver frontend.
- **Limite de tentativas:**
  - os contadores ficam na memória de cada instância (até o P3-5);
  - não há limite por conta, de propósito: travar por conta permitiria bloquear a conta de outra pessoa;
  - tentativas certas também contam.
- **Custo do bcrypt no servidor:** cada login e cada cadastro ocupa cerca de 230 ms de processamento. O Node faz até 4 verificações ao mesmo tempo, então uma instância atende perto de 17 logins por segundo (medido numa máquina de desenvolvimento); acima disso, os pedidos esperam na fila.
- **Loja inexistente responde cerca de 30 ms mais rápido no login,** porque nem consulta usuários. Isso só revela se o endereço da loja existe, e ele já é público.
- **Vulnerabilidades restantes,** nenhuma alcançável por requisição:
  - `mysql2` e `deepmerge-ts` vêm do CLI do Prisma e só somem no Prisma 8, que ainda é versão de teste;
  - `js-yaml` vem do `@nestjs/swagger`.

## Loja demo para recrutadores

Feita em 2026-12-14, no commit [`ba9ec7d`](https://github.com/rafaelkremser/consertiva-api/commit/ba9ec7d), que entrou direto na `main`, sem PR. A loja `demo` (`demo.consertiva.com.br`) é pública: as contas e a senha ficam à vista, para quem avalia o projeto entrar sem cadastro. A tela de entrada e o tour são do `consertiva-web`.

- **Contas:** dono (`dono@demo.consertiva.test`), técnico (`tecnico@demo.consertiva.test`) e atendente (`atendente@demo.consertiva.test`), com a senha `consertiva-demo`. Um segundo técnico existe só para os números por técnico, e ninguém entra com ele.
- **Dados:** `buildDemoDataset` (`src/infra/demo/demo-dataset.ts`) monta a loja a partir da hora do reset:
  - 15 clientes, 18 aparelhos e 30 OS em todos os status, com várias em cada um para o tour ter o que mostrar;
  - itens, diagnóstico e solução, e o histórico com os mesmos textos dos casos de uso;
  - entregas espalhadas nos últimos dois meses, para o faturamento e os gráficos;
  - datas contadas para trás a partir do reset, no horário de funcionamento, e nada no dia do reset, que fica para os visitantes;
  - telefones com o DDD 00, que não existe, e e-mails terminados em `.test`.
- **Reset:**
  - apaga só as linhas da loja demo, pelo ID fixo dela, e cria tudo de novo, numa transação com uma trava do Postgres (`pg_advisory_xact_lock`), para dois resets não rodarem juntos;
  - os IDs são fixos, então uma sessão aberta continua valendo depois;
  - a API confere ao subir e às 4h de Brasília se a loja é de antes das últimas 4h e, se for, recria. Com a máquina dormindo, quem a acorda depois das 4h encontra a loja nova;
  - `npm run demo:reset` recria na hora (em produção, `fly ssh console -C "node /app/dist/infra/cli/demo reset"`);
  - `DEMO_AUTO_RESET=false` desliga o automático, como nos testes de ponta a ponta.
- **Proteções, só para quem está logado na loja demo** (`DemoGuard`, depois dos guards de login e de papel):
  - 403 ao trocar a própria senha, e ao mudar o papel ou desativar as contas da demo (as pessoas criadas por visitantes podem);
  - por IP, até 10 exclusões e 60 alterações a cada 10 minutos; depois, 429.
- **O endereço `demo`** entrou nos reservados do cadastro.
- **Testes:**
  - unitários: o dataset (datas antes do reset, histórico na ordem, totais, o que o tour precisa), o horário do reset, o agendador e as proteções;
  - de ponta a ponta: outra loja fica idêntica depois de dois resets, o reset desfaz o que visitantes fizeram, a sessão sobrevive ao reset, cada conta com o seu papel, os 403 e o 429.
- **README e licença (2026-12-16):**
  - o `README.md`, em português, e o `README.en.md` apresentam o projeto, a demo, a arquitetura, o isolamento entre lojas, os papéis, as rotas que existem de fato e como rodar;
  - o GIF do começo do tour do dono fica em `docs/images/tour.gif`, igual ao do front, para cada repositório se apresentar sozinho;
  - o `LICENSE` diz "todos os direitos reservados", em português e em inglês;
  - o `npm run lint` e o `npm run format` ficaram de fora do README enquanto não funcionam (Limpeza contínua).

## Checklist do primeiro deploy

Desde o [PR #22](https://github.com/rafaelkremser/consertiva-api/pull/22) estão prontos:
- os arquivos (`Dockerfile`, `.dockerignore`, `fly.toml`, `scripts/fly-secrets.mjs`);
- o passo a passo, em [`docs/deploy.md`](deploy.md);
- o ensaio, em 2026-10-31, contra uma cópia do `production`: as migrations que faltavam aplicaram, a API subiu só com as dependências de produção, o CORS recusou um site de fora, a loja nova nasceu pendente, o Swagger ficou desligado e os comandos de aprovação funcionaram.

O primeiro deploy foi em 2026-12-16, e os itens marcados foram conferidos nele.

- [x] Hospedagem escolhida (P2-1), na mesma região do banco: Fly.io em Ashburn, na Virgínia (`iad`), para a API, ao lado do projeto `consertiva-production` do Neon (`aws-us-east-1`); Cloudflare para o frontend e o DNS. O Fly deixou de aceitar máquinas em São Paulo (`gru`).
- [x] Par de chaves JWT novo, só para produção, guardado nos segredos do host (nunca o de desenvolvimento): `npm run fly:secrets`.
- [x] `DATABASE_URL` e `DATABASE_URL_UNPOOLED` do branch `production` do projeto `consertiva-production`: também pelo `npm run fly:secrets`.
- [x] Sequência do deploy: o `Dockerfile` faz `npm ci`, `npm run build` e `npm prune --omit=dev`, e instala o OpenSSL que o Prisma usa nas migrations. O `release_command` do `fly.toml` roda `prisma migrate deploy` antes de cada versão nova, e o comando de início é `node dist/main`.
- [x] `TRUST_PROXY_HOPS` igual ao número exato de proxies na frente da API: 1 no `fly.toml` (o proxy do Fly), porque o `api` fica sem o proxy do Cloudflare. Com 0 atrás de um proxy, todos os clientes dividem um único limite de tentativas; com um número maior, o cliente consegue falsificar o IP.
- [x] `CORS_ORIGINS` com as origens do frontend: `https://consertiva.com.br,https://*.consertiva.com.br`, no `fly.toml`. Se ficar vazia, o frontend não consegue chamar a API.
- [x] `SWAGGER_ENABLED` não definida (ou `false`), para o `/api/docs` ficar desligado.
- [x] `TENANT_AUTO_APPROVAL` não definida (ou `false`), para as lojas novas aguardarem aprovação.
- [x] `DEMO_AUTO_RESET` não definida, para a loja demo nascer na subida e ser recriada às 4h; as três contas entram em `https://demo.consertiva.com.br`, e o tour de cada uma abre sozinho.
- [x] Um jeito de rodar os comandos de aprovação contra o banco de produção: `fly ssh console -C "node /app/dist/infra/cli/tenants inactive"` (ou `activate <endereço>`).
- [x] DNS no Cloudflare: curinga `*.consertiva.com.br` com proxy, para o frontend, e `api` sem proxy, para o Fly.
- [x] Branch `dev` no git, pareada com o branch `dev` do Neon, criada em 2026-12-16. O branch padrão do projeto de São Paulo passou a ser o `dev`, e a raiz desse projeto, que se chamava `production` e nunca teve dados, virou `root`: o Neon não apaga a raiz de um projeto.

**Encontrado no primeiro deploy e corrigido:** a imagem `node:24-slim` não tem OpenSSL. Sem ele, o Prisma não sabe qual motor de migrations usar, tenta baixar outro dentro do `node_modules`, que o usuário `node` não pode alterar, e o `release_command` falha antes de tocar no banco. O `Dockerfile` agora instala o OpenSSL. O ensaio não pegava isso porque roda as migrations nesta máquina, e não dentro da imagem.

## Decisões

| Data | Decisão | Motivo | Alternativas descartadas |
|---|---|---|---|
| 2026-09-15 | Fases P0 a P3, executadas na ordem | Atacar primeiro o que impede o deploy | |
| 2026-09-15 | Cada loja tem um subdomínio próprio (`loja.fastos.com`) | Separar lojas que têm usuários com o mesmo e-mail | E-mail único no sistema; escolher a loja numa lista no login |
| 2026-10-14 | O frontend envia o `tenantSlug` no corpo do login | A API não depende do endereço em que roda e fica fácil de testar | API descobrir a loja pelo endereço acessado |
| 2026-10-14 | O mesmo e-mail pode existir em várias lojas | Um técnico pode trabalhar em duas lojas | E-mail único no sistema |
| 2026-11-23 | E-mail guardado em minúsculas, com uma restrição no banco que recusa outra forma | Comparar sem converter exigiria lembrar de cada consulta; guardado já convertido, a comparação é a de sempre e usa os índices de unicidade que já existem | Coluna `citext`, que pede uma extensão do Postgres e guarda o e-mail como foi digitado; índice em `lower(email)`, que o Prisma não descreve no schema |
| 2026-10-14 | Slug escolhido no cadastro; se vazio, gerado do nome. Não muda depois | Dono escolhe o endereço, com uma sugestão pronta | Sempre gerado do nome |
| 2026-09-15 | Isolamento entre lojas só na aplicação, compensado por papéis e testes de isolamento | Rapidez para o MVP | Row-Level Security no Postgres (reavaliar com clientes pagantes) |
| 2026-09-15 | Refresh token sem guardar no banco | Simplicidade | Persistido no banco; com rotação (P3-1) |
| 2026-10-14 | Banco: Neon Postgres em São Paulo, branches `production` e `dev` | Gerenciado, com backup e cópias instantâneas para testar migrations | Banco local do Prisma (poucas conexões); Postgres instalado; Supabase |
| 2026-10-14 | Fluxo de git: `main` mais uma branch curta por tarefa; branch `dev` só no primeiro deploy | Histórico limpo sem merge extra enquanto não há produção | Branches por tipo de código; `dev` desde já |
| 2026-10-15 | TypeScript 6.0, não 7 | O ts-jest e o typescript-eslint ainda não suportam o 7 | TypeScript 7 |
| 2026-10-16 | Rotas bloqueadas por padrão; um teste falha se alguma rota ficar sem marcação de papéis | Endpoint novo esquecido fica fechado, não aberto | Liberado por padrão |
| 2026-10-16 | Papéis por rota conforme a matriz abaixo | Regra do negócio, definida pelo dono do projeto | |
| 2026-10-16 | Login: 10 tentativas por minuto; cadastro: 10 por hora; por IP | Barrar força bruta e cadastro em massa | Limite por conta |
| 2026-10-20 | Swagger desligado por padrão; liga com `SWAGGER_ENABLED=true` | Produção não expõe o mapa da API sem precisar lembrar de nada | Swagger em produção protegido por senha |
| 2026-10-22 | Migrations aplicadas pelo `start:prod`, antes de subir a API | Nenhum deploy sobe com o banco desatualizado; se a migration falhar, a API não sobe. Com várias instâncias, o Prisma usa um bloqueio no banco e só uma aplica | Rodar as migrations à mão a cada deploy |
| 2026-10-22 | CLI do Prisma nas dependências de produção | O `start:prod` e o `postinstall` precisam dele no servidor | Manter em `devDependencies` e depender do lockfile |
| 2026-10-22 | Tokens no corpo da resposta, guardados pelo frontend | Funciona igual para site e app, inclusive com o subdomínio de cada loja em desenvolvimento | Refresh em cookie httpOnly (reavaliar com o frontend) |
| 2026-10-22 | Sessão de 7 dias a partir do login; a renovação não troca o token de renovação | Sem revogação, um token de renovação vazado deixa de valer em no máximo 7 dias | Renovar a sessão a cada uso |
| 2026-10-22 | Um par de chaves para os dois tokens, separados pelo campo `type` | Nenhuma variável de ambiente nova; um tipo não serve no lugar do outro | Um par de chaves só para os tokens de renovação |
| 2026-10-22 | A renovação confere no banco usuário, loja e papel | Desativar alguém tem efeito em até 15 minutos, mesmo sem revogação | Validar só a assinatura do token |
| 2026-10-22 | Transações por um `TransactionManager` no domínio, com a transação aberta guardada no contexto da requisição (`AsyncLocalStorage`) | O domínio não conhece o Prisma, e os repositórios participam sem receber a transação como parâmetro | Passar a transação explicitamente a cada repositório; usar uma biblioteca de terceiros |
| 2026-10-23 | Itens lidos e gravados só pela OS: o repositório da OS grava a OS e as mudanças da lista de itens na mesma transação | A OS calcula os totais a partir dos itens, e nenhum item é gravado por fora dela | Casos de uso gravando direto no repositório de itens, como antes |
| 2026-10-27 | Número da OS vem de um contador por loja, incrementado na mesma transação que grava a OS | Atômico e sem buracos; só as OS da mesma loja esperam umas pelas outras | Tentar de novo quando o número repetir; `MAX + 1` com bloqueio da loja inteira; uma sequência do Postgres por loja |
| 2026-10-27 | Hospedagem decidida só no primeiro deploy, depois do frontend completo e testado localmente. Recomendação: Fly.io em São Paulo para a API e Cloudflare para o frontend e o DNS | Ver tudo funcionando antes de pagar; o domínio ainda não foi escolhido (`fastos.com.br`, `fastos.com` e `fastos.app` já têm dono) | Contratar agora; API fora de São Paulo (Railway, Render), longe do banco |
| 2026-10-27 | Cadastro aberto, mas a loja nasce aguardando aprovação; o dono do FastOS a libera por comando depois de fechar o contrato | Sem cobrança, confirmação de e-mail e termos, o cadastro já liberado deixaria qualquer um usar de graça e sem contrato. O cliente escolhe a própria senha | Cadastro já liberado; loja criada pelo dono do FastOS, que teria de saber a senha do cliente ou mandar um link por e-mail |
| 2026-10-27 | Loja inativa responde 403 no login só quando a senha está certa | Quem já provou ser usuário da loja pode saber que ela aguarda aprovação; para os outros, a resposta continua igual à da senha errada | Sempre 401, sem explicar; avisar mesmo com a senha errada |
| 2026-10-27 | Planos e cobrança só depois dos primeiros clientes | Preço definido com dados reais; uma tela de planos sem cobrança prometeria o que o sistema não faz | Tela de planos já no cadastro |
| 2026-10-28 | Cliente ou aparelho com OS não pode ser excluído (409); excluir um cliente sem OS leva os aparelhos dele junto | A OS é o histórico da loja e precisa do cliente e do aparelho. Exigir apagar aparelho por aparelho antes do cliente só atrapalharia | Apagar as OS junto; bloquear a exclusão de cliente que tem aparelho |
| 2026-10-28 | A lista de OS devolve um resumo (`ServiceOrderSummary`) com os nomes do cliente, do aparelho e do técnico, e não a OS inteira | A tabela mostra nomes, não IDs, e uma consulta só traz tudo; os detalhes completos ficam em `GET /service-orders/:id` | O frontend buscar cliente e aparelho de cada linha; a lista devolver a OS inteira com os itens |
| 2026-10-28 | Todos os papéis veem a equipe da loja; a lista vem inteira, sem paginação | A lista de OS filtra por técnico para qualquer papel, e a equipe de uma loja cabe numa resposta | Só dono e administrador; lista paginada |
| 2026-10-28 | Aviso ao cliente registrado à parte, e não como status novo | O status diz em que etapa o conserto está; o aviso diz se a loja falou com o cliente. Como status, cada etapa que pede aviso dobraria (avisar e avisado) | Status "pronta, avisar cliente" e "pronta, cliente avisado" |
| 2026-10-28 | Mudar o status apaga o aviso | O aviso era sobre o status anterior; o novo precisa do seu | Manter a data do último aviso de qualquer status |
| 2026-10-30 | Faturamento é o total das OS entregues, no dia da entrega | A API não registra pagamentos; a entrega é quando o cliente costuma pagar | Contar quando a OS fica pronta; registrar pagamentos antes do dashboard |
| 2026-10-30 | O mês corrente é comparado com o mesmo trecho do mês anterior | Comparar o começo do mês com um mês inteiro sempre parece queda | Mês anterior inteiro, como no `pizza-shop` |
| 2026-10-30 | Duas rotas de métricas, separadas por papel | O faturamento é só de dono e administrador; a operação é de todos. Cada rota tem um `@Roles` só | Uma rota que esconde campos conforme o papel |
| 2026-10-30 | Números por técnico só para dono e administrador | Decisão do dono do projeto: o técnico não vê nem os próprios números, para não virar comparação dentro da equipe | O técnico ver a própria linha |
| 2026-10-30 | Tempo por etapa para a loja toda, e não por técnico | O tempo de uma OS depende de peça, de aprovação do cliente e da dificuldade; por pessoa, seria injusto e viraria ranking. Por etapa, mostra onde o trabalho trava | Tempo médio de conserto por técnico |
| 2026-10-30 | Mediana dos últimos 90 dias, calculada no caso de uso | A mediana não se altera com uma OS fora do comum; 90 dias dão algumas OS por etapa numa loja pequena. O repositório só busca as mudanças, e a conta fica testada num lugar só | Média; SQL com funções de janela |
| 2026-10-30 | Fuso fixo de Brasília para dias e meses | Toda loja é do Brasil por enquanto, e o país não tem horário de verão desde 2019 | Fuso por loja, que exige campo novo e tela |
| 2026-12-14 | Loja demo pública (`demo`) no mesmo deploy e no mesmo banco das lojas reais, com três contas de senha pública | Recrutadores testam sem cadastro, e não há um segundo ambiente para manter e pagar. O isolamento entre lojas já é testado, e um teste de ponta a ponta prova que o reset não toca em outra loja | Deploy e banco separados, com uma variável `DEMO_MODE`; um cadastro livre para cada visitante |
| 2026-12-14 | A demo é recriada todo dia às 4h de Brasília pela própria API, ao subir e num temporizador | A máquina dorme sem uso, e quem chega depois das 4h encontra a loja nova, sem máquina extra nem custo. As máquinas agendadas do Fly não deixam escolher o horário | Máquina agendada do Fly (`--schedule daily`); um agendador externo |
| 2026-12-14 | Na demo, as contas não trocam senha, papel nem acesso, e cada IP tem um teto de exclusões e alterações | Um visitante não deixa a loja quebrada para o próximo, e o resto funciona como numa loja de verdade | Uma demo só de leitura, que não mostraria o sistema |
| 2026-10-20 | O login sempre verifica uma senha, mesmo sem usuário | Com o bcrypt mais lento, o tempo de resposta revelaria quais e-mails têm conta | Responder na hora quando o e-mail não existe |
| 2026-10-20 | CORS por lista de origens, com curinga de um nível de subdomínio; lista vazia bloqueia tudo | Cada loja chama a API do próprio subdomínio; esquecer a variável deixa a API fechada, não aberta | Liberar qualquer origem |
| 2026-10-31 | O produto passa a se chamar Consertiva, no domínio `consertiva.com.br` (as lojas em `loja.consertiva.com.br`) | O `fastos.com.br` tem dono, e o domínio aparece no endereço de toda loja. Os motivos e os nomes descartados estão no roadmap do frontend. As decisões anteriores citam `fastos.com` como exemplo; as pastas e os repositórios continuam `fastos-api` e `fastos-web` | Manter FastOS com um domínio alternativo |
| 2026-10-31 | API no Fly.io (`gru`), uma máquina de 512 MB que para sozinha sem uso, com as migrations no `release_command` | Custa poucos dólares por mês sem clientes; se uma migration falhar, a versão em uso continua no ar. A máquina passa a ficar sempre ligada quando as lojas usarem todo dia | Migrations no `start:prod` (cada máquina tentaria aplicar ao subir); máquina sempre ligada desde já |
| 2026-12-14 | A rota de saúde consulta o banco e responde 503 quando ele não responde em 3 segundos | Sem banco, a API não atende ninguém; o Fly precisa saber disso para não dar por concluído um deploy que não funciona | Responder só que o processo está de pé; mostrar na resposta o motivo da falha |
| 2026-10-31 | `api.consertiva.com.br` sem o proxy do Cloudflare | O Fly emite o certificado e já é o proxy na frente da API; com os dois, o `TRUST_PROXY_HOPS` e o limite de tentativas ficariam mais frágeis | Passar a API pelo Cloudflare também |
| 2026-10-31 | Segredos de produção enviados por script (`npm run fly:secrets`), que gera as chaves JWT e lê as URLs do Neon | Nenhum valor aparece na tela, no histórico do terminal ou na conversa | Copiar as URLs do painel do Neon e colar no `fly secrets set` |
| 2026-12-14 | Repositórios renomeados para `consertiva-api` e `consertiva-web` | O produto se chama Consertiva desde 2026-10-31, e os repositórios ficam à vista de quem avalia o projeto. O GitHub redireciona os endereços antigos, inclusive os dos PRs | Manter `fastos-api` e `fastos-web` |
| 2026-12-14 | Commits direto na `main`, sem branch por tarefa nem PR | Pedido do dono do projeto, que trabalha sozinho: a branch e o PR só atrasavam. O deploy continua manual (`fly deploy` e `npm run deploy`), então um commit na `main` não vai sozinho para produção. A branch `dev` prevista para o primeiro deploy volta a ser decidida nele | Manter a branch curta e o PR por tarefa, o fluxo usado desde 2026-10-14 |
| 2026-12-15 | API no Fly em Ashburn, na Virgínia (`iad`), e o banco de produção num projeto próprio do Neon na mesma região (`consertiva-production`, `aws-us-east-1`). O desenvolvimento e os testes continuam no projeto de São Paulo | O Fly deixou de aceitar máquinas em São Paulo. Com a API e o banco juntos, cada consulta leva cerca de 1 ms, e a distância fica só entre o navegador e a API, uns 120 ms por chamada. Tudo continua no plano grátis. Os dados das lojas passam a ficar nos EUA, o que a política de privacidade vai ter de dizer (P3) | O Fly fora de São Paulo com o banco em São Paulo, a uns 120 ms em cada consulta, e várias por tela; o Cloud Run em São Paulo, que precisa de um balanceador pago (uns US$ 18 por mês) ou de um proxy na frente para atender no domínio próprio, e de um deploy refeito |
| 2026-12-15 | O problema relatado da OS só precisa não estar vazio, sem mínimo de caracteres | Pedido do dono do projeto: "Não liga", o relato mais comum, tem 8 caracteres e era recusado pelo mínimo de 10 | Um mínimo menor, como 3 caracteres |
| 2026-12-16 | Branch `dev` para o trabalho do dia a dia, e a `main` só com o que está em produção. Cada commit vai direto na `dev`, sem PR; a cada deploy, a `main` avança até ela (`git merge --ff-only dev`) e o deploy sai da `main`. A `dev` corresponde ao branch `dev` do Neon, e a `main`, ao projeto `consertiva-production` | Pedido do dono do projeto, como boa prática: a `main` mostra sempre o que está no ar, e dá para voltar a ela sem procurar o commit do último deploy | Continuar só com a `main`, que mistura o que está no ar com o que ainda não foi publicado |
| 2026-12-16 | A OS pelo número numa rota própria, `GET /service-orders/number/:number`, que procura só na loja de quem pede | O número é o que a loja vê e fala com o cliente, e o subdomínio já diz qual é a loja. Uma rota à parte não precisa adivinhar se o parâmetro é um id ou um número | A mesma rota `/service-orders/:id` aceitar os dois; o filtro `?number=` da lista, que traz o resumo da OS, sem itens nem valores |
| 2026-12-16 | Licença "todos os direitos reservados" (`LICENSE` e `"license": "UNLICENSED"`), com o código aberto para leitura e avaliação | O repositório é público para recrutadores avaliarem, mas a Consertiva é um produto, e uma licença aberta deixaria qualquer um usar o código num serviço concorrente | MIT ou outra licença aberta; nenhum arquivo de licença, que tem o mesmo efeito legal mas não diz nada a quem lê |
| 2026-12-16 | Os limites dos valores na validação das rotas, com o Zod, espelhando as colunas (`Decimal(10, 2)` e `Int`) | O limite vem de como o valor é guardado, e a rota é onde a entrada já é conferida: um valor recusado ali nem chega ao caso de uso. O total do item é conferido em centavos, porque em ponto flutuante 41 × 2.439.024,39, que dá exatamente o limite, passaria dele | Conferir na entidade, que não sabe o tamanho das colunas; deixar o banco recusar e traduzir o erro do Prisma em 400, que só avisaria depois de tentar gravar; um teto de negócio menor, que ninguém pediu |
| 2026-12-17 | Senha nova com pelo menos 8 caracteres, no cadastro, na equipe e na troca da própria senha; o login aceita qualquer tamanho | Pedido do dono do projeto: 6 caracteres é pouco, e o comum hoje é exigir pelo menos 8. Sem conferir o tamanho no login, quem escolheu uma senha curta antes continua entrando | Manter 6; obrigar quem tem uma senha curta a trocá-la, o que exigiria saber o tamanho dela, que o hash não guarda |
| 2026-12-17 | A busca por id recebe a loja e filtra na consulta (`findById(tenantId, id)`); o registro de outra loja dá 404 | Antes, cada caso de uso conferia a loja depois de buscar, e esquecer a conferência num caso de uso novo daria acesso aos dados de outra loja. Agora o compilador exige a loja, e o 404 não revela que o id existe em outra loja | Manter a conferência depois da busca, com 403; Row-Level Security no Postgres, que continua para quando houver clientes pagantes |
| 2026-12-17 | A garantia conta da entrega (A20), e a migration recalcula a das OS que já existem | É o que a tela da OS e o cliente entendem: o aparelho que espera retirada não perde dias de garantia | Continuar contando de "Pronta" e mudar o texto da tela; mudar só as OS novas e deixar as antigas com a data antiga |
| 2026-12-17 | O fim da garantia guardado como o dia da loja, à meia-noite UTC (A21) | O front lê os dias sem hora em UTC, e um instante mostrava o dia seguinte para uma entrega à noite. É o mesmo formato da previsão de entrega | Mandar a data com fuso e o front formatar no fuso da loja |
| 2026-12-17 | CI sem os testes de ponta a ponta, e o `npm audit` de produção falhando só com alerta crítico (P2-7) | O CI fica sem segredos. Os 5 alertas altos que sobram dependem do zod 4 e de uma versão nova do Prisma, e o CI ficaria vermelho desde o primeiro push | Uma chave do Neon nos segredos, para os de ponta a ponta; falhar com alerta alto já, ou passar ao zod 4 antes do CI |
| 2026-12-17 | zod 4 e `zod-validation-error` 5 na API, com os formatos de primeira classe (`z.email()`, `z.uuid()`) | Fecha a falha alta do zod 3 e iguala a versão do front. A resposta 400 mantém o mesmo envelope | Ficar no zod 3 até um conserto na versão 3, que não veio |

### Matriz de papéis

| Ação | Dono | Admin | Técnico | Atendente |
|---|:-:|:-:|:-:|:-:|
| Ver o próprio usuário e a loja | ✓ | ✓ | ✓ | ✓ |
| Clientes e aparelhos: cadastrar, listar, ver, editar | ✓ | ✓ | ✓ | ✓ |
| Clientes e aparelhos: excluir | ✓ | ✓ | | |
| OS: abrir, listar, ver histórico, mudar status | ✓ | ✓ | ✓ | ✓ |
| OS: editar (inclusive valores e desconto), adicionar e remover itens | ✓ | ✓ | ✓ | |
| OS: atribuir técnico | ✓ | ✓ | | |
| Ver a equipe da loja (lista de usuários) | ✓ | ✓ | ✓ | ✓ |
| Criar usuários | ✓ | ✓ (só técnico e atendente) | | |
| Desativar, reativar e mudar o papel de alguém (nunca o dono nem a si mesmo) | ✓ | ✓ (só técnico e atendente) | | |
| Trocar a própria senha | ✓ | ✓ | ✓ | ✓ |
| Ver os números da operação (OS por status, atrasadas, avisos) | ✓ | ✓ | ✓ | ✓ |
| Ver o faturamento | ✓ | ✓ | | |
| Ver os números por técnico e o tempo em cada etapa | ✓ | ✓ | | |

Ninguém cria um segundo dono.
