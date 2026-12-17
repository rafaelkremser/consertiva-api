# Consertiva API

[![CI](https://github.com/rafaelkremser/consertiva-api/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/rafaelkremser/consertiva-api/actions/workflows/ci.yml)

**Português** · [English](README.en.md)

A Consertiva é um sistema de ordens de serviço para assistências técnicas. Com ela, a loja:

- recebe o aparelho e abre a OS;
- acompanha o conserto etapa por etapa;
- avisa o cliente;
- vê quanto faturou.

Várias lojas usam o mesmo sistema, cada uma no próprio endereço (`sualoja.consertiva.com.br`) e com os próprios dados.

Este repositório é a API, em NestJS. O front, em React, fica no [consertiva-web](https://github.com/rafaelkremser/consertiva-web).

## Experimente

A loja de demonstração está em **[demo.consertiva.com.br](https://demo.consertiva.com.br)**:

- **Entrada:** escolha entrar como dono, técnico ou atendente, e um tour mostra o que cada papel faz.
- **Dados:** são fictícios, e a API recria a loja diariamente às 4h (horário de Brasília).
- **Primeiro acesso:** a API é suspensa quando fica sem uso, por isso o primeiro acesso pode levar alguns segundos.

![O começo do tour do dono na loja demo: os números da loja, o aviso ao cliente e a entrega que entra no faturamento](docs/images/tour.gif)

As contas da demo e mais telas estão no [README do front](https://github.com/rafaelkremser/consertiva-web#experimente).

## Arquitetura

Clean Architecture com DDD, em três camadas:

| Pasta | O que tem |
|---|---|
| `src/core` | O que não depende de nada: `Either`, entidade, agregado, lista observada (`WatchedList`), eventos de domínio e os erros comuns |
| `src/domain/<contexto>` | As regras, sem NestJS nem Prisma. Em `enterprise` ficam as entidades; em `application`, os casos de uso e as interfaces dos repositórios. Os contextos são `account` (lojas e usuários), `customer`, `device` e `service-order` |
| `src/infra` | O que liga as regras ao mundo: os controllers HTTP, o Prisma, o JWT, o bcrypt, os comandos de terminal e a loja demo |

Algumas regras valem para o código todo:

- **Erros:** os casos de uso nunca lançam erro. Eles devolvem `Either<Erro, Resultado>`, e o controller traduz:
  - `NotAllowedError` vira 403;
  - `ResourceNotFoundError` vira 404;
  - os erros de "já existe" viram 409.
- **Repositórios:** cada um é uma classe abstrata no domínio, que serve de token de injeção. O Nest entrega a implementação com Prisma, e os testes de unidade usam uma em memória.
- **Respostas:** a entidade nunca vai direto na resposta. Um mapper converte do Prisma e para o Prisma, e um presenter monta o JSON.
- **Validação:** com Zod, em cada controller (`ZodValidationPipe`).
- **Transações:** `TransactionManager.run(...)` abre a transação num `AsyncLocalStorage`, e os repositórios entram nela sozinhos, sem receber o cliente do banco. A OS e os itens dela são gravados juntos, como um agregado.
- **Migrations:** escritas à mão e conferidas contra o `schema.prisma`.

## Várias lojas no mesmo banco

- **Toda tabela tem `tenantId`.** A loja vem do JWT, nunca do corpo do pedido.
- **O login leva o endereço da loja** (`tenantSlug`). Assim, o mesmo e-mail pode existir em duas lojas sem ninguém entrar na loja errada.
- **O número da OS é contado por loja.** Cada loja vê a sua OS nº 1, nº 2, nº 3.
- **O isolamento fica na própria consulta:** toda busca por id recebe também a loja de quem pede (`findById(tenantId, id)`), e as listas filtram pela loja. O registro de outra loja nem é encontrado, e um caso de uso novo não compila sem informar a loja. Não há Row-Level Security no Postgres; a decisão e o preço dela estão no roadmap.
- **Um teste de ponta a ponta prova isso.** Em [`test/e2e/tenant-isolation.e2e-spec.ts`](test/e2e/tenant-isolation.e2e-spec.ts), uma loja tenta ler, editar e apagar os registros de outra, por todas as rotas que recebem um id ou um número, e precisa receber 404, como se o registro não existisse. Toda rota nova entra nessa lista.

## Papéis

São quatro: dono, administrador, técnico e atendente.

- **A autorização é fechada por padrão.** Um `RolesGuard` global recusa qualquer rota sem `@Public()` ou `@Roles(...)`, e um teste falha se alguma ficar sem marcação.
- **As regras que dependem da pessoa** (um administrador não pode alterar o dono, por exemplo) ficam no domínio e leem o usuário do banco, não do token.

| Ação | Dono | Admin | Técnico | Atendente |
|---|:-:|:-:|:-:|:-:|
| Clientes e aparelhos: cadastrar, ver e editar | ✓ | ✓ | ✓ | ✓ |
| Clientes e aparelhos: excluir | ✓ | ✓ | | |
| OS: abrir, ver, mudar o status e registrar o aviso | ✓ | ✓ | ✓ | ✓ |
| OS: editar, adicionar e remover peças e serviços | ✓ | ✓ | ✓ | |
| OS: atribuir o técnico | ✓ | ✓ | | |
| Equipe: criar, desativar e mudar o papel | ✓ | ✓ (só técnico e atendente) | | |
| Números da operação | ✓ | ✓ | ✓ | ✓ |
| Faturamento, números por técnico e tempo em cada etapa | ✓ | ✓ | | |

A matriz completa está nas [Decisões do roadmap](docs/roadmap.md#matriz-de-papéis).

## Sessão

- **Tokens:** JWT assinado com RS256. O token de acesso vale 15 minutos, e o de renovação vale 7 dias contados do login. Os dois vão no corpo da resposta.
- **Renovação:** o `POST /refresh` lê o banco. Por isso, desativar alguém, desativar a loja ou trocar o papel vale em até 15 minutos.
- **Sem revogação, ainda:** sair é o front apagar os tokens. A persistência com rotação é o P3-1 do roadmap.
- **Limites:** login, cadastro, troca de senha e renovação têm limite de tentativas por IP (`@nestjs/throttler`).

## A loja demo

Fica em [`src/infra/demo/`](src/infra/demo).

- **Os dados:** a loja `demo` tem 3 contas públicas, 15 clientes, 18 aparelhos e 30 OS nos últimos 60 dias, em todos os status. As datas são relativas ao dia do reset, então o Início sempre tem números.
- **O reset:**
  - na subida, e de novo às 4h de Brasília, a API confere se a demo é de antes das últimas 4h e, se for, recria a loja numa transação com advisory lock;
  - apaga só as linhas da loja demo, pelo id fixo dela;
  - um teste de ponta a ponta enche outra loja de dados e prova que o reset a deixa idêntica;
  - `npm run demo:reset` recria a loja à mão.
- **As proteções, só na loja demo:**
  - as 3 contas não trocam a senha, não mudam o papel e não são desativadas (403);
  - cada IP tem um teto de 10 exclusões e 60 gravações a cada 10 minutos (429).

## Rotas

"Todos" são os quatro papéis da loja.

| Rota | Quem | Para quê |
|---|---|---|
| `POST /accounts` | Público | Cadastra a loja e o dono. Por padrão, a loja nasce aguardando aprovação (`TENANT_AUTO_APPROVAL`) |
| `POST /authenticate` | Público | Entra numa loja (`tenantSlug`, e-mail e senha) |
| `POST /refresh` | Público | Um token de acesso novo |
| `GET /health` | Público | 200 quando o banco responde, 503 quando não |
| `GET /user` · `PATCH /user/password` | Todos | O próprio usuário; trocar a própria senha |
| `GET /tenant` | Todos | A loja |
| `GET /users` | Todos | A equipe |
| `POST /users` · `PATCH /users/:id/role` · `PATCH /users/:id/active` | Dono e admin | Criar, mudar o papel, desativar e reativar |
| `GET` e `POST /customers` · `GET` e `PUT /customers/:id` | Todos | Clientes |
| `DELETE /customers/:id` | Dono e admin | Excluir um cliente |
| `GET /customers/:customerId/devices` | Todos | Os aparelhos de um cliente |
| `POST /devices` · `GET` e `PUT /devices/:id` | Todos | Aparelhos |
| `DELETE /devices/:id` | Dono e admin | Excluir um aparelho |
| `GET /service-orders` | Todos | A lista, com filtros por status, técnico, número e "aviso pendente", em páginas |
| `POST /service-orders` | Todos | Abrir uma OS |
| `GET /service-orders/:id` · `GET /service-orders/number/:number` | Todos | Uma OS, pelo id ou pelo número que a loja vê |
| `PUT /service-orders/:id` | Menos atendente | Editar, inclusive valores e desconto |
| `PATCH /service-orders/:id/status` | Todos | Mudar o status, com uma observação opcional |
| `PATCH /service-orders/:id/technician` | Dono e admin | Atribuir o técnico |
| `POST /service-orders/:id/items` · `DELETE /service-orders/:serviceOrderId/items/:itemId` | Menos atendente | Peças e serviços |
| `POST /service-orders/:id/notices` | Todos | Registrar que o cliente foi avisado |
| `GET /service-orders/:id/history` | Todos | O histórico da OS |
| `GET /metrics/operations` | Todos | OS por status, atrasadas e aguardando aviso |
| `GET /metrics/revenue` · `/metrics/technicians` · `/metrics/stage-times` | Dono e admin | Faturamento, números por técnico e tempo em cada etapa |

### Status da OS

| Status | Na tela |
|---|---|
| `OPEN` | Aberta |
| `IN_ANALYSIS` | Em análise |
| `WAITING_APPROVAL` | Aguardando aprovação |
| `APPROVED` | Aprovada |
| `IN_PROGRESS` | Em reparo |
| `WAITING_PARTS` | Aguardando peças |
| `COMPLETED` | Pronta |
| `DELIVERED` | Entregue |
| `CANCELLED` | Cancelada |

O que acontece em cada mudança de status:

- **Histórico:** a mudança entra no histórico, com quem mudou e quando.
- **Aviso ao cliente:** o aviso registrado deixa de valer, porque era sobre o status antigo.
- **Pronta:** grava a data em que o aparelho ficou pronto.
- **Entregue:** grava a data de entrega, que é o dia em que a OS conta no faturamento e o começo da garantia (90 dias, salvo outro prazo na OS).

## Rodando localmente

Requisitos:

- Node 24, a versão do `Dockerfile`.
- Um Postgres. O projeto usa branches do Neon, mas qualquer Postgres serve.

```bash
npm install
cp .env.example .env
npm run gen:keys        # cole as duas linhas que ele imprime no .env
# no .env, aponte DATABASE_URL e DATABASE_URL_UNPOOLED para o seu banco
npm run prisma:migrate
npm run dev
```

- **Endereço:** a API sobe em `http://localhost:3333`.
- **Swagger:** a documentação interativa fica em `/api/docs` quando `SWAGGER_ENABLED=true`. O `.env.example` liga, e a produção deixa desligado.
- **Lojas para testar:**
  - ao subir, a API cria a loja demo, que abre em `http://demo.localhost:5173` com o front rodando;
  - o `npm run seed:dev` cria outra loja de teste, passando pela própria API.

Cada variável do `.env.example` tem um comentário explicando para que serve.

### Comandos de terminal

Rodam sobre o build, então antes vem um `npm run build`. Em produção, os mesmos comandos rodam por `fly ssh console`.

| Comando | O que faz |
|---|---|
| `npm run tenants:inactive` | Lista as lojas aguardando aprovação |
| `npm run tenants:activate -- <endereço>` | Libera uma loja |
| `npm run users:reset-password -- <endereço> <e-mail>` | Gera uma senha temporária para alguém |
| `npm run demo:reset` | Recria a loja demo |

## Testes

| Comando | O que faz |
|---|---|
| `npm test` | Testes de unidade, com Jest: os casos de uso contra os repositórios em memória. Os arquivos `*.spec.ts` ficam ao lado do código |
| `npm run test:e2e` | Testes de ponta a ponta, contra um Postgres de verdade (veja abaixo) |

Os testes de ponta a ponta cobrem as rotas, a matriz de papéis, o isolamento entre lojas e a demo. O `npm run test:e2e`:

1. cria um branch temporário do Neon a partir do `dev`;
2. aplica as migrations nele;
3. roda os testes;
4. apaga o branch no fim. Se o script parar no meio, o branch expira sozinho em duas horas.

Ele precisa do CLI do Neon com login feito (`neon auth`). Os detalhes estão no P2-5 do [roadmap](docs/roadmap.md).

No GitHub, o CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) roda a cada push na `dev` e na `main`: confere o schema do Prisma, os tipos, o build e os testes de unidade, e procura falhas críticas nas dependências de produção (`npm audit`). Os testes de ponta a ponta ficam fora, porque precisam de um branch do Neon.

## Produção

- **Onde roda:** no Fly.io, em Ashburn, na Virgínia, ao lado do banco de produção no Neon, a partir do `Dockerfile` e do `fly.toml`.
- **Migrations:** cada versão nova aplica as pendentes antes de subir (`release_command`).
- **Saúde:** o Fly confere o `GET /health`.

O passo a passo do deploy, dos segredos e da liberação de lojas está em [`docs/deploy.md`](docs/deploy.md).

## Stack

- **Base:** NestJS 11, TypeScript e Node 24.
- **Dados:** Prisma 7 com o driver `pg`, e Postgres no Neon.
- **Validação e segurança:** Zod, JWT RS256 com Passport, bcrypt, Helmet e `@nestjs/throttler`.
- **Testes:** Jest e Supertest.

## Decisões

O plano das etapas e as decisões, cada uma com o porquê e as alternativas descartadas, estão em [`docs/roadmap.md`](docs/roadmap.md).

## Licença

Todos os direitos reservados. O código está aberto para leitura e avaliação, não para uso; os detalhes estão em [`LICENSE`](LICENSE). As bibliotecas de terceiros mantêm as licenças delas.
