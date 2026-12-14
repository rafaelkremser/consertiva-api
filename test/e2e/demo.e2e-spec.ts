import { randomUUID } from 'node:crypto'
import { INestApplication } from '@nestjs/common'
import { PrismaService } from '@/infra/database/prisma/prisma.service'
import { DemoResetService } from '@/infra/demo/demo-reset.service'
import {
  DEMO_ACCOUNTS,
  DEMO_DELETE_LIMIT,
  DEMO_PASSWORD,
  DEMO_TENANT_ID,
  DEMO_TENANT_SLUG,
  demoId,
} from '@/infra/demo/demo'
import { createApp } from './app'
import {
  authed,
  createServiceOrder,
  http,
  openStore,
  signIn,
  signUp,
  uniqueId,
} from './api'

const DAY = 24 * 60 * 60 * 1000

// The demo store shares the database with the real stores. The other test
// files never touch it: DEMO_AUTO_RESET is off in setup-env.ts, so it exists
// only where this file recreates it
describe('Demo store', () => {
  let app: INestApplication
  let prisma: PrismaService
  let demoReset: DemoResetService
  const sessions = new Map<string, ReturnType<typeof authed>>()

  beforeAll(async () => {
    app = await createApp()
    prisma = app.get(PrismaService)
    demoReset = app.get(DemoResetService)
    await demoReset.reset()
  })

  afterAll(async () => {
    await app.close()
  })

  // Once per account: sign-in allows 10 tries a minute per IP. The ids are
  // fixed, so the sessions also go through every reset in this file
  async function signInAs(account: { email: string }) {
    let session = sessions.get(account.email)
    if (!session) {
      const { accessToken } = await signIn(app, DEMO_TENANT_SLUG, {
        email: account.email,
        password: DEMO_PASSWORD,
      })
      session = authed(app, accessToken)
      sessions.set(account.email, session)
    }
    return session
  }

  // Everything a store has, in a fixed order
  async function snapshotOf(tenantId: string) {
    const byId = { orderBy: { id: 'asc' as const } }
    return {
      tenant: await prisma.tenant.findUnique({ where: { id: tenantId } }),
      users: await prisma.user.findMany({ where: { tenantId }, ...byId }),
      customers: await prisma.customer.findMany({
        where: { tenantId },
        ...byId,
      }),
      devices: await prisma.device.findMany({ where: { tenantId }, ...byId }),
      serviceOrders: await prisma.serviceOrder.findMany({
        where: { tenantId },
        include: {
          items: { orderBy: { id: 'asc' } },
          history: { orderBy: { id: 'asc' } },
        },
        ...byId,
      }),
      counter: await prisma.serviceOrderCounter.findUnique({
        where: { tenantId },
      }),
    }
  }

  it('should open the three demo accounts with the public password', async () => {
    for (const account of Object.values(DEMO_ACCOUNTS)) {
      const response = await (await signInAs(account)).get('/user').expect(200)

      expect(response.body.user).toMatchObject({
        id: account.id,
        role: account.role,
      })
    }
  })

  it('should give each account what its role allows', async () => {
    const owner = await signInAs(DEMO_ACCOUNTS.owner)
    const technician = await signInAs(DEMO_ACCOUNTS.technician)
    const receptionist = await signInAs(DEMO_ACCOUNTS.receptionist)

    await owner.get('/metrics/revenue').expect(200)
    await technician.get('/metrics/revenue').expect(403)
    await receptionist.delete(`/customers/${demoId(2, 1)}`).expect(403)
  })

  it('should leave every other store exactly as it was', async () => {
    const store = await openStore(app)
    const { serviceOrder } = await createServiceOrder(store.as)
    await store.as
      .patch(`/service-orders/${serviceOrder.id}/status`)
      .send({ status: 'IN_ANALYSIS' })
      .expect(200)
    const before = await snapshotOf(store.tenant.id)

    await demoReset.reset()
    await demoReset.reset()

    expect(await snapshotOf(store.tenant.id)).toEqual(before)
  })

  it('should undo what visitors did', async () => {
    const pristine = await snapshotOf(DEMO_TENANT_ID)
    const owner = await signInAs(DEMO_ACCOUNTS.owner)
    const order = pristine.serviceOrders.find(
      (serviceOrder) => serviceOrder.items.length > 0,
    )!

    const { customer } = (
      await owner
        .post('/customers')
        .send({ name: 'Visitante', phone: '00900009999' })
        .expect(201)
    ).body
    await owner
      .put(`/service-orders/${order.id}`)
      .send({ problemDescription: 'Mudado por um visitante' })
      .expect(200)
    await owner
      .delete(`/service-orders/${order.id}/items/${order.items[0].id}`)
      .expect(204)

    await demoReset.reset()

    await owner.get(`/customers/${customer.id}`).expect(404)
    const after = await snapshotOf(DEMO_TENANT_ID)
    expect(after.serviceOrders).toEqual(
      // The dates are counted from the reset, which moved
      expect.arrayContaining([
        expect.objectContaining({
          id: order.id,
          problemDescription: order.problemDescription,
          items: expect.arrayContaining([
            expect.objectContaining({ id: order.items[0].id }),
          ]),
        }),
      ]),
    )
    expect(after.customers).toHaveLength(pristine.customers.length)
    expect(after.serviceOrders).toHaveLength(pristine.serviceOrders.length)
  })

  it('should keep a session working through a reset', async () => {
    const { accessToken } = await signIn(app, DEMO_TENANT_SLUG, {
      email: DEMO_ACCOUNTS.technician.email,
      password: DEMO_PASSWORD,
    })

    await demoReset.reset()

    await authed(app, accessToken).get('/user').expect(200)
  })

  it('should recreate the store only when it is from before 4h', async () => {
    expect(await demoReset.resetIfStale()).toBe(false)

    // As if the last reset had been two days ago
    await prisma.tenant.update({
      where: { id: DEMO_TENANT_ID },
      data: { createdAt: new Date(Date.now() - 2 * DAY) },
    })

    expect(await demoReset.resetIfStale()).toBe(true)
    expect(await demoReset.resetIfStale()).toBe(false)
  })

  it('should keep the demo accounts as they are', async () => {
    const owner = await signInAs(DEMO_ACCOUNTS.owner)
    const technician = await signInAs(DEMO_ACCOUNTS.technician)
    const { id } = DEMO_ACCOUNTS.receptionist

    await technician
      .patch('/user/password')
      .send({ currentPassword: DEMO_PASSWORD, newPassword: 'outra-senha' })
      .expect(403)
    await owner.patch(`/users/${id}/role`).send({ role: 'ADMIN' }).expect(403)
    await owner
      .patch(`/users/${id}/active`)
      .send({ isActive: false })
      .expect(403)

    // Someone a visitor added can be changed
    const { user } = (
      await owner
        .post('/users')
        .send({
          name: 'Pessoa nova',
          email: `${uniqueId()}@demo.consertiva.test`,
          password: 'senha-nova',
          role: 'TECHNICIAN',
        })
        .expect(201)
    ).body
    await owner
      .patch(`/users/${user.id}/active`)
      .send({ isActive: false })
      .expect(200)
  })

  it('should keep the demo address from new stores', async () => {
    const id = uniqueId()

    await http(app)
      .post('/accounts')
      .send({
        tenantName: 'Outra demo',
        tenantSlug: DEMO_TENANT_SLUG,
        tenantEmail: `loja-${id}@consertiva.test`,
        ownerName: 'Dona',
        ownerEmail: `dona-${id}@consertiva.test`,
        ownerPassword: `senha-${id}`,
      })
      .expect(400)
  })

  // An app of its own: the limits count per app, and the tests above changed
  // things in the demo
  describe('limits per IP', () => {
    let limited: INestApplication

    beforeAll(async () => {
      limited = await createApp()
    })

    afterAll(async () => {
      await limited.close()
    })

    it('should stop deletes in the demo past the limit', async () => {
      const { accessToken } = await signIn(limited, DEMO_TENANT_SLUG, {
        email: DEMO_ACCOUNTS.owner.email,
        password: DEMO_PASSWORD,
      })
      const owner = authed(limited, accessToken)

      for (let i = 0; i < DEMO_DELETE_LIMIT.limit; i++) {
        await owner.delete(`/customers/${randomUUID()}`).expect(404)
      }
      await owner.delete(`/customers/${randomUUID()}`).expect(429)
    })

    it('should not limit the other stores', async () => {
      const store = await signUp(limited)
      const { accessToken } = await signIn(limited, store.slug, store.owner)
      const owner = authed(limited, accessToken)

      for (let i = 0; i <= DEMO_DELETE_LIMIT.limit; i++) {
        await owner.delete(`/customers/${randomUUID()}`).expect(404)
      }
    })
  })
})
