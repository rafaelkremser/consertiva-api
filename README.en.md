# Consertiva API

[![CI](https://github.com/rafaelkremser/consertiva-api/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/rafaelkremser/consertiva-api/actions/workflows/ci.yml)

[Português](README.md) · **English**

Consertiva is a service order system for repair shops. With it, a shop:

- checks in the device and opens a service order;
- follows the repair step by step;
- lets the customer know;
- sees how much it earned.

Many shops use the same system, each at its own address (`yourshop.consertiva.com.br`) and with its own data. The app's interface is in Brazilian Portuguese.

This repository is the API, in NestJS. The front end, in React, is in [consertiva-web](https://github.com/rafaelkremser/consertiva-web).

## Try it

The demo shop is at **[demo.consertiva.com.br](https://demo.consertiva.com.br)**:

- **Signing in:** choose to sign in as the owner, a technician or a receptionist, and a tour shows what each role does.
- **Data:** it is fictional, and the API recreates the shop every day at 4 a.m. (Brasília time).
- **First visit:** the API sleeps when nobody is using it, so the first visit may take a few seconds.

![The start of the owner's tour in the demo shop: the shop's numbers, the customer notice and the delivery that counts towards revenue](docs/images/tour.gif)

The demo accounts and more screens are in the [front end's README](https://github.com/rafaelkremser/consertiva-web/blob/main/README.en.md#try-it).

## Architecture

Clean Architecture with DDD, in three layers:

| Folder | What it holds |
|---|---|
| `src/core` | What depends on nothing: `Either`, entity, aggregate, watched list (`WatchedList`), domain events and the common errors |
| `src/domain/<context>` | The rules, with no NestJS or Prisma. `enterprise` holds the entities; `application` holds the use cases and the repository interfaces. The contexts are `account` (shops and users), `customer`, `device` and `service-order` |
| `src/infra` | What connects the rules to the world: the HTTP controllers, Prisma, JWT, bcrypt, the terminal commands and the demo shop |

A few rules hold across the code:

- **Errors:** use cases never throw. They return `Either<Error, Result>`, and the controller translates:
  - `NotAllowedError` becomes 403;
  - `ResourceNotFoundError` becomes 404;
  - the "already exists" errors become 409.
- **Repositories:** each one is an abstract class in the domain, which doubles as the injection token. Nest provides the Prisma implementation, and the unit tests use an in-memory one.
- **Responses:** an entity never goes straight into a response. A mapper converts it from and to Prisma, and a presenter builds the JSON.
- **Validation:** with Zod, in each controller (`ZodValidationPipe`).
- **Transactions:** `TransactionManager.run(...)` opens the transaction in an `AsyncLocalStorage`, and the repositories join it on their own, without being handed the database client. A service order and its items are saved together, as an aggregate.
- **Migrations:** written by hand and checked against `schema.prisma`.

## Many shops in one database

- **Every table has a `tenantId`.** The shop comes from the JWT, never from the request body.
- **Signing in includes the shop's address** (`tenantSlug`). This way the same email can exist in two shops without anyone landing in the wrong one.
- **Service order numbers are counted per shop.** Each shop sees its own order no. 1, no. 2, no. 3.
- **Isolation lives in the query itself:** every lookup by id also takes the requester's shop (`findById(tenantId, id)`), and lists filter by shop. Another shop's record is simply not found, and a new use case does not compile without the shop. There is no Row-Level Security in Postgres; the decision and its cost are in the roadmap.
- **An end-to-end test proves it.** In [`test/e2e/tenant-isolation.e2e-spec.ts`](test/e2e/tenant-isolation.e2e-spec.ts), one shop tries to read, edit and delete another shop's records through every route that takes an id or a number, and must get 404, as if the record did not exist. Every new route joins that list.

## Roles

There are four: owner, admin, technician and receptionist.

- **Authorization is closed by default.** A global `RolesGuard` refuses any route without `@Public()` or `@Roles(...)`, and a test fails if one is left unmarked.
- **Rules that depend on the person** (an admin cannot touch the owner, for example) live in the domain and read the user from the database, not from the token.

| Action | Owner | Admin | Technician | Receptionist |
|---|:-:|:-:|:-:|:-:|
| Customers and devices: add, view and edit | ✓ | ✓ | ✓ | ✓ |
| Customers and devices: delete | ✓ | ✓ | | |
| Service orders: open, view, change the status and record the notice | ✓ | ✓ | ✓ | ✓ |
| Service orders: edit, add and remove parts and services | ✓ | ✓ | ✓ | |
| Service orders: assign the technician | ✓ | ✓ | | |
| Team: create, deactivate and change the role | ✓ | ✓ (technicians and receptionists only) | | |
| Operations numbers | ✓ | ✓ | ✓ | ✓ |
| Revenue, numbers per technician and time in each stage | ✓ | ✓ | | |

The full matrix is in the [roadmap's Decisions](docs/roadmap.md#matriz-de-papéis) (in Portuguese).

## Sessions

- **Tokens:** JWTs signed with RS256. The access token lasts 15 minutes, and the refresh token lasts 7 days from sign-in. Both go in the response body.
- **Refreshing:** `POST /refresh` reads the database. So deactivating someone, deactivating the shop or changing a role takes effect within 15 minutes.
- **No revocation yet:** signing out is the front end deleting the tokens. Persisting them with rotation is P3-1 in the roadmap.
- **Limits:** sign-in, sign-up, password change and refresh are rate limited per IP (`@nestjs/throttler`).

## The demo shop

It lives in [`src/infra/demo/`](src/infra/demo).

- **The data:** the `demo` shop has 3 public accounts, 15 customers, 18 devices and 30 service orders over the last 60 days, in every status. Dates are relative to the day of the reset, so the dashboard always has numbers.
- **The reset:**
  - at startup, and again at 4 a.m. Brasília time, the API checks whether the demo is older than the last 4 a.m. and, if so, recreates the shop in a transaction with an advisory lock;
  - it deletes only the demo shop's rows, by its fixed id;
  - an end-to-end test fills another shop with data and proves the reset leaves it identical;
  - `npm run demo:reset` recreates the shop by hand.
- **The safeguards, in the demo shop only:**
  - the 3 accounts cannot change their password, change their role or be deactivated (403);
  - each IP is capped at 10 deletions and 60 writes every 10 minutes (429).

## Routes

"Everyone" means the shop's four roles.

| Route | Who | What for |
|---|---|---|
| `POST /accounts` | Public | Signs up the shop and its owner. By default, the shop starts out awaiting approval (`TENANT_AUTO_APPROVAL`) |
| `POST /authenticate` | Public | Signs in to a shop (`tenantSlug`, email and password) |
| `POST /refresh` | Public | A new access token |
| `GET /health` | Public | 200 when the database answers, 503 when it does not |
| `GET /user` · `PATCH /user/password` | Everyone | The current user; changing one's own password |
| `GET /tenant` | Everyone | The shop |
| `GET /users` | Everyone | The team |
| `POST /users` · `PATCH /users/:id/role` · `PATCH /users/:id/active` | Owner and admin | Create, change the role, deactivate and reactivate |
| `GET` and `POST /customers` · `GET` and `PUT /customers/:id` | Everyone | Customers |
| `DELETE /customers/:id` | Owner and admin | Delete a customer |
| `GET /customers/:customerId/devices` | Everyone | A customer's devices |
| `POST /devices` · `GET` and `PUT /devices/:id` | Everyone | Devices |
| `DELETE /devices/:id` | Owner and admin | Delete a device |
| `GET /service-orders` | Everyone | The list, filtered by status, technician, number and "pending notice", in pages |
| `POST /service-orders` | Everyone | Open a service order |
| `GET /service-orders/:id` · `GET /service-orders/number/:number` | Everyone | A service order, by id or by the number the shop sees |
| `PUT /service-orders/:id` | All but receptionists | Edit, including amounts and discount |
| `PATCH /service-orders/:id/status` | Everyone | Change the status, with an optional note |
| `PATCH /service-orders/:id/technician` | Owner and admin | Assign the technician |
| `POST /service-orders/:id/items` · `DELETE /service-orders/:serviceOrderId/items/:itemId` | All but receptionists | Parts and services |
| `POST /service-orders/:id/notices` | Everyone | Record that the customer was notified |
| `GET /service-orders/:id/history` | Everyone | The order's history |
| `GET /metrics/operations` | Everyone | Orders by status, late and awaiting a notice |
| `GET /metrics/revenue` · `/metrics/technicians` · `/metrics/stage-times` | Owner and admin | Revenue, numbers per technician and time in each stage |

### Service order statuses

| Status | On screen |
|---|---|
| `OPEN` | Aberta (open) |
| `IN_ANALYSIS` | Em análise (being diagnosed) |
| `WAITING_APPROVAL` | Aguardando aprovação (waiting for the customer to approve the quote) |
| `APPROVED` | Aprovada (approved) |
| `IN_PROGRESS` | Em reparo (being repaired) |
| `WAITING_PARTS` | Aguardando peças (waiting for parts) |
| `COMPLETED` | Pronta (ready for pickup) |
| `DELIVERED` | Entregue (delivered) |
| `CANCELLED` | Cancelada (cancelled) |

What happens on each status change:

- **History:** the change goes into the history, with who made it and when.
- **Customer notice:** the recorded notice no longer counts, because it was about the old status.
- **Ready for pickup:** records the date the device was ready.
- **Delivered:** records the delivery date, which is the day the order counts towards revenue and the start of the warranty (90 days, unless the order says otherwise).

## Running locally

Requirements:

- Node 24, the version in the `Dockerfile`.
- A Postgres database. The project uses Neon branches, but any Postgres works.

```bash
npm install
cp .env.example .env
npm run gen:keys        # paste the two lines it prints into .env
# in .env, point DATABASE_URL and DATABASE_URL_UNPOOLED at your database
npm run prisma:migrate
npm run dev
```

- **Address:** the API starts at `http://localhost:3333`.
- **Swagger:** the interactive docs are at `/api/docs` when `SWAGGER_ENABLED=true`. `.env.example` turns it on, and production leaves it off.
- **Shops to test with:**
  - at startup, the API creates the demo shop, which opens at `http://demo.localhost:5173` with the front end running;
  - `npm run seed:dev` creates another test shop, going through the API itself.

Each variable in `.env.example` has a comment (in Portuguese) explaining what it is for.

### Terminal commands

They run on the build, so run `npm run build` first. In production, the same commands run through `fly ssh console`.

| Command | What it does |
|---|---|
| `npm run tenants:inactive` | Lists the shops awaiting approval |
| `npm run tenants:activate -- <address>` | Approves a shop |
| `npm run users:reset-password -- <address> <email>` | Generates a temporary password for someone |
| `npm run demo:reset` | Recreates the demo shop |

## Tests

| Command | What it does |
|---|---|
| `npm test` | Unit tests, with Jest: the use cases against the in-memory repositories. The `*.spec.ts` files sit next to the code |
| `npm run test:e2e` | End-to-end tests, against a real Postgres (see below) |

The end-to-end tests cover the routes, the role matrix, the isolation between shops and the demo. `npm run test:e2e`:

1. creates a temporary Neon branch from `dev`;
2. applies the migrations to it;
3. runs the tests;
4. deletes the branch at the end. If the script stops halfway, the branch expires on its own after two hours.

It needs the Neon CLI, signed in (`neon auth`). The details are in P2-5 of the [roadmap](docs/roadmap.md).

On GitHub, CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs on every push to `dev` and `main`: it checks the Prisma schema, the types, the build and the unit tests, and looks for critical flaws in the production dependencies (`npm audit`). The end-to-end tests stay out, because they need a Neon branch.

## Production

- **Where it runs:** on Fly.io, in Ashburn, Virginia, next to the production database on Neon, built from the `Dockerfile` and `fly.toml`.
- **Migrations:** each new version applies the pending ones before it starts (`release_command`).
- **Health:** Fly checks `GET /health`.

The step-by-step guide to deploying, secrets and approving shops is in [`docs/deploy.md`](docs/deploy.md) (in Portuguese).

## Stack

- **Base:** NestJS 11, TypeScript and Node 24.
- **Data:** Prisma 7 with the `pg` driver, and Postgres on Neon.
- **Validation and security:** Zod, RS256 JWTs with Passport, bcrypt, Helmet and `@nestjs/throttler`.
- **Tests:** Jest and Supertest.

## Decisions

The plan and the decisions, each with its reasoning and the alternatives that were ruled out, are in [`docs/roadmap.md`](docs/roadmap.md) (in Portuguese).

## License

All rights reserved. The code is open for reading and evaluation, not for use; the details are in [`LICENSE`](LICENSE). Third-party libraries keep their own licenses.
