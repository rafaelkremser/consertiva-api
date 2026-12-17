import {
  addDays,
  getDayInTimeZone,
  STORE_TIME_ZONE,
} from '@/core/time/time-zone'
import {
  CUSTOMER_NOTICE_STATUSES,
  ORDER_STATUSES,
} from '@/domain/service-order/enterprise/entities/service-order'
import { buildDemoDataset } from './demo-dataset'
import { DEMO_TENANT_ID } from './demo'

const DAY = 24 * 60 * 60 * 1000

describe('Demo dataset', () => {
  // A reset at 4h in Brazil, and one at any other hour (the first deploy)
  const moments = [
    new Date('2026-12-14T07:00:00Z'),
    new Date('2026-12-01T18:37:00Z'),
  ]

  const time = (date: unknown) => (date as Date).getTime()

  it.each(moments)(
    'should give the same store for the same moment (%s)',
    (now) => {
      expect(buildDemoDataset(now)).toEqual(buildDemoDataset(new Date(now)))
    },
  )

  it.each(moments)('should keep every record in the demo store (%s)', (now) => {
    const data = buildDemoDataset(now)

    expect(data.tenant.id).toBe(DEMO_TENANT_ID)
    for (const rows of [
      data.users,
      data.customers,
      data.devices,
      data.serviceOrders,
    ]) {
      expect(rows.every((row) => row.tenantId === DEMO_TENANT_ID)).toBe(true)
    }

    const orderIds = new Set(data.serviceOrders.map((order) => order.id))
    expect(data.items.every((item) => orderIds.has(item.serviceOrderId))).toBe(
      true,
    )
    expect(
      data.history.every((entry) => orderIds.has(entry.serviceOrderId)),
    ).toBe(true)

    const ids = [
      data.tenant,
      ...data.users,
      ...data.customers,
      ...data.devices,
      ...data.serviceOrders,
      ...data.items,
      ...data.history,
    ].map((row) => row.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('should have the size the demo promises', () => {
    const data = buildDemoDataset(moments[0])

    expect(data.users).toHaveLength(4)
    expect(data.customers).toHaveLength(15)
    expect(data.devices).toHaveLength(18)
    expect(data.serviceOrders).toHaveLength(30)
    expect(data.serviceOrders.map((order) => order.number)).toEqual(
      Array.from({ length: 30 }, (_, index) => index + 1),
    )
    expect(data.counter).toEqual({ tenantId: DEMO_TENANT_ID, lastNumber: 30 })
  })

  it('should use no real contact', () => {
    const data = buildDemoDataset(moments[0])
    const emails = [
      data.tenant.email,
      ...data.users.map((user) => user.email),
      ...data.customers.flatMap((customer) => customer.email ?? []),
    ]

    expect(emails.every((email) => email.endsWith('.test'))).toBe(true)
    // Area code 00 does not exist
    expect(
      data.customers.every((customer) => /^00\d{9}$/.test(customer.phone)),
    ).toBe(true)
  })

  it.each(moments)('should date everything before now (%s)', (now) => {
    const data = buildDemoDataset(now)
    const dates = [
      ...data.customers.map((customer) => customer.createdAt),
      ...data.devices.map((device) => device.createdAt),
      ...data.items.map((item) => item.createdAt),
      ...data.history.map((entry) => entry.createdAt),
      ...data.serviceOrders.flatMap((order) => [
        order.entryDate,
        order.completedDate,
        order.deliveredDate,
        order.customerNotifiedAt,
        order.updatedAt,
      ]),
    ].filter(Boolean)

    expect(dates.every((date) => time(date) <= now.getTime())).toBe(true)
    // Before the day the reset happens: the day is the visitors'
    const today = getDayInTimeZone(now, STORE_TIME_ZONE)
    expect(
      data.serviceOrders.every(
        (order) =>
          getDayInTimeZone(order.entryDate as Date, STORE_TIME_ZONE) < today,
      ),
    ).toBe(true)
  })

  it.each(moments)(
    'should tell each order story the way the API writes it (%s)',
    (now) => {
      const data = buildDemoDataset(now)

      for (const order of data.serviceOrders) {
        const entries = data.history.filter(
          (entry) => entry.serviceOrderId === order.id,
        )
        const times = entries.map((entry) => time(entry.createdAt))
        expect(times).toEqual([...times].sort((a, b) => a - b))
        expect(times.every((at) => at >= time(order.entryDate))).toBe(true)

        // Each change starts where the last one ended, from OPEN to the status
        const changes = entries.filter(
          (entry) => entry.action === 'STATUS_CHANGED',
        )
        let status = 'OPEN'
        for (const change of changes) {
          expect(change.oldValue).toBe(status)
          status = change.newValue!
        }
        expect(status).toBe(order.status)

        const done = ['COMPLETED', 'DELIVERED'].includes(order.status)
        expect(Boolean(order.completedDate)).toBe(done)
        expect(Boolean(order.solution)).toBe(done)
        expect(Boolean(order.deliveredDate)).toBe(order.status === 'DELIVERED')
        // The store's delivery day plus 90 days, kept at midnight UTC
        if (order.deliveredDate) {
          const deliveryDay = getDayInTimeZone(
            new Date(order.deliveredDate),
            STORE_TIME_ZONE,
          )
          expect(order.warrantyUntil).toEqual(
            new Date(`${addDays(deliveryDay, 90)}T00:00:00.000Z`),
          )
        } else {
          expect(order.warrantyUntil).toBeNull()
        }

        // A notice belongs to the status it was given in
        if (order.customerNotifiedAt) {
          expect(CUSTOMER_NOTICE_STATUSES).toContain(order.status)
          expect(entries[entries.length - 1]).toMatchObject({
            action: 'CUSTOMER_NOTIFIED',
            createdAt: order.customerNotifiedAt,
          })
        }

        const items = data.items.filter(
          (item) => item.serviceOrderId === order.id,
        )
        const total = items.reduce(
          (sum, item) => sum + Number(item.totalPrice),
          0,
        )
        expect(order.estimatedCost ?? 0).toBe(total)
        if (order.technicianId) {
          expect(entries[0]).toMatchObject({
            action: 'TECHNICIAN_ASSIGNED',
            newValue: order.technicianId,
          })
        }
      }
    },
  )

  it('should leave something in every status for the tour', () => {
    const now = moments[0]
    const orders = buildDemoDataset(now).serviceOrders
    const today = new Date(
      `${getDayInTimeZone(now, STORE_TIME_ZONE)}T00:00:00.000Z`,
    )
    const count = (filter: (order: (typeof orders)[number]) => boolean) =>
      orders.filter(filter).length

    for (const status of ORDER_STATUSES) {
      expect(count((order) => order.status === status)).toBeGreaterThan(0)
    }
    // To notify, assign and diagnose
    expect(
      count(
        (order) =>
          CUSTOMER_NOTICE_STATUSES.includes(order.status!) &&
          !order.customerNotifiedAt,
      ),
    ).toBeGreaterThanOrEqual(4)
    expect(
      count((order) => order.status === 'OPEN' && !order.technicianId),
    ).toBeGreaterThanOrEqual(2)
    expect(
      count((order) => order.status === 'IN_ANALYSIS' && !order.diagnosis),
    ).toBeGreaterThanOrEqual(2)
    expect(
      count(
        (order) =>
          time(order.estimatedDate) < today.getTime() &&
          !['COMPLETED', 'DELIVERED', 'CANCELLED'].includes(order.status!),
      ),
    ).toBeGreaterThanOrEqual(2)
    // Revenue on the dashboard's last 30 days
    expect(
      count(
        (order) =>
          order.status === 'DELIVERED' &&
          time(order.deliveredDate) > now.getTime() - 30 * DAY,
      ),
    ).toBeGreaterThanOrEqual(8)
  })
})
