import { makeServiceOrder } from 'test/factories/make-service-order'

describe('Service Order customer notice', () => {
  it('should need a notice when the device is ready or the quote is waiting', () => {
    expect(makeServiceOrder({ status: 'COMPLETED' }).needsCustomerNotice).toBe(
      true,
    )
    expect(
      makeServiceOrder({ status: 'WAITING_APPROVAL' }).needsCustomerNotice,
    ).toBe(true)
    expect(
      makeServiceOrder({ status: 'IN_PROGRESS' }).needsCustomerNotice,
    ).toBe(false)
  })

  it('should stop needing a notice once the customer is told', () => {
    const serviceOrder = makeServiceOrder({ status: 'COMPLETED' })

    serviceOrder.registerCustomerNotice()

    expect(serviceOrder.customerNotifiedAt).toBeInstanceOf(Date)
    expect(serviceOrder.needsCustomerNotice).toBe(false)
  })

  it('should need a new notice after the status changes', () => {
    const serviceOrder = makeServiceOrder({ status: 'WAITING_APPROVAL' })
    serviceOrder.registerCustomerNotice()

    serviceOrder.status = 'APPROVED'
    serviceOrder.status = 'COMPLETED'

    expect(serviceOrder.customerNotifiedAt).toBeNull()
    expect(serviceOrder.needsCustomerNotice).toBe(true)
  })

  it('should keep the notice when the status is set to the same one', () => {
    const serviceOrder = makeServiceOrder({ status: 'COMPLETED' })
    serviceOrder.registerCustomerNotice()

    serviceOrder.status = 'COMPLETED'

    expect(serviceOrder.needsCustomerNotice).toBe(false)
  })
})

describe('Service Order warranty', () => {
  afterEach(() => {
    jest.useRealTimers()
  })

  function deliverAt(instant: string, warrantyDays = 90) {
    jest.useFakeTimers({ now: new Date(instant) })
    const serviceOrder = makeServiceOrder({ status: 'COMPLETED', warrantyDays })

    serviceOrder.status = 'DELIVERED'

    return serviceOrder
  }

  it('should not start the warranty while the device is only ready', () => {
    const serviceOrder = makeServiceOrder({ status: 'IN_PROGRESS' })

    serviceOrder.status = 'COMPLETED'

    expect(serviceOrder.completedDate).toBeInstanceOf(Date)
    expect(serviceOrder.warrantyUntil).toBeNull()
  })

  // Kept as a day, midnight UTC, like the estimated date
  it('should end the warranty the given days after the delivery day', () => {
    const serviceOrder = deliverAt('2026-12-17T14:00:00-03:00', 30)

    expect(serviceOrder.deliveredDate).toEqual(
      new Date('2026-12-17T17:00:00.000Z'),
    )
    expect(serviceOrder.warrantyUntil).toEqual(
      new Date('2027-01-16T00:00:00.000Z'),
    )
  })

  // 23h30 in Brazil is already the next day in UTC
  it('should count from the store day for a delivery late at night', () => {
    const serviceOrder = deliverAt('2026-12-17T23:30:00-03:00')

    expect(serviceOrder.warrantyUntil).toEqual(
      new Date('2027-03-17T00:00:00.000Z'),
    )
  })
})
