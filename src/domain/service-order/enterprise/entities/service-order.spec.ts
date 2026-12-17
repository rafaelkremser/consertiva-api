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
  const DAY = 24 * 60 * 60 * 1000

  it('should not start the warranty while the device is only ready', () => {
    const serviceOrder = makeServiceOrder({ status: 'IN_PROGRESS' })

    serviceOrder.status = 'COMPLETED'

    expect(serviceOrder.completedDate).toBeInstanceOf(Date)
    expect(serviceOrder.warrantyUntil).toBeNull()
  })

  it('should count the warranty days from the delivery', () => {
    const serviceOrder = makeServiceOrder({
      status: 'COMPLETED',
      warrantyDays: 30,
    })

    serviceOrder.status = 'DELIVERED'

    expect(serviceOrder.deliveredDate).toBeInstanceOf(Date)
    expect(
      serviceOrder.warrantyUntil!.getTime() -
        serviceOrder.deliveredDate!.getTime(),
    ).toBe(30 * DAY)
  })
})
