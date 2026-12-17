import { INestApplication } from '@nestjs/common'
import {
  addDays,
  getDayInTimeZone,
  STORE_TIME_ZONE,
} from '@/core/time/time-zone'
import { createApp } from './app'
import { addTeamMember, createServiceOrder, openStore } from './api'

describe('A service order from check-in to delivery', () => {
  let app: INestApplication

  beforeAll(async () => {
    app = await createApp()
  })

  afterAll(async () => {
    await app.close()
  })

  it('should number orders per store', async () => {
    const store = await openStore(app)
    const otherStore = await openStore(app)

    const first = await createServiceOrder(store.as)
    const second = await createServiceOrder(store.as)
    const otherFirst = await createServiceOrder(otherStore.as)

    expect(first.serviceOrder.number).toBe(1)
    expect(second.serviceOrder.number).toBe(2)
    expect(otherFirst.serviceOrder.number).toBe(1)
  })

  // The front's address for an order carries its number, not its id
  it('should find an order by its number in the store', async () => {
    const store = await openStore(app)
    await createServiceOrder(store.as)
    const second = await createServiceOrder(store.as)

    const byNumber = (
      await store.as.get('/service-orders/number/2').expect(200)
    ).body
    const byId = (
      await store.as
        .get(`/service-orders/${second.serviceOrder.id}`)
        .expect(200)
    ).body

    expect(byNumber).toEqual(byId)
    expect(byNumber.serviceOrder.number).toBe(2)
    await store.as.get('/service-orders/number/3').expect(404)
    await store.as.get('/service-orders/number/0').expect(400)
    await store.as.get('/service-orders/number/abc').expect(400)
  })

  // "Não liga" says it all; only an empty description is refused
  it('should take a short description of the problem, but not a blank one', async () => {
    const store = await openStore(app)
    const { customer, device, serviceOrder } = await createServiceOrder(
      store.as,
    )
    const order = { customerId: customer.id, deviceId: device.id }
    const path = `/service-orders/${serviceOrder.id}`

    const { body } = await store.as
      .post('/service-orders')
      .send({ ...order, problemDescription: '  Não liga  ' })
      .expect(201)
    expect(body.serviceOrder.problemDescription).toBe('Não liga')
    await store.as
      .post('/service-orders')
      .send({ ...order, problemDescription: '   ' })
      .expect(400)

    await store.as.put(path).send({ problemDescription: 'Sem som' }).expect(200)
    await store.as.put(path).send({ problemDescription: ' ' }).expect(400)
  })

  // Decimal(10, 2) holds up to 99,999,999.99, and the quantity is an Int:
  // anything else would make the write fail with a 500
  it('should refuse amounts the database cannot hold', async () => {
    const store = await openStore(app)
    const { serviceOrder } = await createServiceOrder(store.as)
    const path = `/service-orders/${serviceOrder.id}`
    const item = { type: 'PART', description: 'Tela' }

    await store.as
      .post(`${path}/items`)
      .send({ ...item, quantity: 1.5, unitPrice: 100 })
      .expect(400)
    await store.as
      .post(`${path}/items`)
      .send({ ...item, quantity: 1, unitPrice: 100_000_000 })
      .expect(400)
    await store.as
      .post(`${path}/items`)
      .send({ ...item, quantity: 3, unitPrice: 33_333_333.34 })
      .expect(400)
    await store.as
      .post(`${path}/items`)
      .send({ ...item, quantity: 3, unitPrice: 33_333_333.33 })
      .expect(201)

    await store.as.put(path).send({ estimatedCost: 100_000_000 }).expect(400)
    await store.as.put(path).send({ discount: -10 }).expect(400)
    await store.as.put(path).send({ finalCost: 99_999_999.99 }).expect(200)

    const { body } = await store.as.get(path).expect(200)
    expect(body.serviceOrder.items).toHaveLength(1)
    expect(body.serviceOrder.items[0].totalPrice).toBe(99_999_999.99)
    expect(body.serviceOrder.estimatedCost).toBeNull()
    expect(body.serviceOrder.discount).toBe(0)
    expect(body.serviceOrder.finalCost).toBe(99_999_999.99)
  })

  it('should go through items, technician, notices and delivery', async () => {
    const store = await openStore(app)
    const technician = await addTeamMember(app, store, 'TECHNICIAN')
    const { serviceOrder } = await createServiceOrder(store.as)
    const path = `/service-orders/${serviceOrder.id}`

    // Items: 150 + 2 × 100, one removed and added again, minus 50 off
    await store.as
      .post(`${path}/items`)
      .send({
        type: 'SERVICE',
        description: 'Troca de tela',
        quantity: 1,
        unitPrice: 150,
      })
      .expect(201)
    const { item } = (
      await store.as
        .post(`${path}/items`)
        .send({
          type: 'PART',
          description: 'Tela',
          quantity: 2,
          unitPrice: 100,
        })
        .expect(201)
    ).body
    await store.as.delete(`${path}/items/${item.id}`).expect(204)
    await store.as
      .post(`${path}/items`)
      .send({ type: 'PART', description: 'Tela', quantity: 2, unitPrice: 100 })
      .expect(201)
    await store.as.put(path).send({ discount: 50 }).expect(200)

    await store.as
      .patch(`${path}/technician`)
      .send({ technicianId: technician.user.id })
      .expect(200)
    // The technician edits the order assigned to them
    await technician.as
      .put(path)
      .send({ diagnosis: 'Tela quebrada' })
      .expect(200)

    // The quote is ready: the customer has to be told
    await store.as
      .patch(`${path}/status`)
      .send({ status: 'WAITING_APPROVAL' })
      .expect(200)
    let order = (await store.as.get(path).expect(200)).body.serviceOrder
    expect(order.needsCustomerNotice).toBe(true)

    await store.as
      .post(`${path}/notices`)
      .send({ channel: 'WHATSAPP' })
      .expect(201)
    order = (await store.as.get(path).expect(200)).body.serviceOrder
    expect(order.needsCustomerNotice).toBe(false)

    // A new status asks for a new notice
    await store.as
      .patch(`${path}/status`)
      .send({ status: 'COMPLETED' })
      .expect(200)
    const waiting = (
      await store.as.get('/service-orders?needsCustomerNotice=true').expect(200)
    ).body.serviceOrders
    expect(waiting.map((s: { id: string }) => s.id)).toEqual([serviceOrder.id])
    // The warranty only starts when the customer takes the device back
    order = (await store.as.get(path).expect(200)).body.serviceOrder
    expect(order.warrantyUntil).toBeNull()

    await store.as
      .post(`${path}/notices`)
      .send({ channel: 'PHONE', notes: 'Vem buscar amanhã' })
      .expect(201)
    await store.as
      .patch(`${path}/status`)
      .send({ status: 'DELIVERED' })
      .expect(200)

    order = (await store.as.get(path).expect(200)).body.serviceOrder
    expect(order).toMatchObject({
      status: 'DELIVERED',
      technicianId: technician.user.id,
      diagnosis: 'Tela quebrada',
      totalItemsCost: 350,
      totalWithDiscount: 300,
    })
    expect(order.items).toHaveLength(2)
    expect(order.completedDate).not.toBeNull()
    expect(order.deliveredDate).not.toBeNull()
    // The store's delivery day plus 90 days, as a day (midnight UTC)
    const deliveryDay = getDayInTimeZone(
      new Date(order.deliveredDate),
      STORE_TIME_ZONE,
    )
    expect(order.warrantyUntil).toBe(
      `${addDays(deliveryDay, 90)}T00:00:00.000Z`,
    )

    // Newest first
    const { history } = (await store.as.get(`${path}/history`).expect(200)).body
    expect(history.map((entry: { action: string }) => entry.action)).toEqual([
      'STATUS_CHANGED',
      'CUSTOMER_NOTIFIED',
      'STATUS_CHANGED',
      'CUSTOMER_NOTIFIED',
      'STATUS_CHANGED',
      'TECHNICIAN_ASSIGNED',
    ])

    // Delivered this month, so it counts in the dashboard
    const revenue = (await store.as.get('/metrics/revenue').expect(200)).body
      .metrics
    expect(revenue.currentMonth).toEqual({ delivered: 1, revenue: 300 })

    const { technicians } = (
      await store.as.get('/metrics/technicians').expect(200)
    ).body.metrics
    expect(
      technicians.find(
        (row: { technicianId: string }) =>
          row.technicianId === technician.user.id,
      ),
    ).toMatchObject({
      active: 0,
      late: 0,
      completed: 1,
      delivered: 1,
      revenue: 300,
    })
  })
})
