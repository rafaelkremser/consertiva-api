import { InMemoryServiceOrdersRepository } from 'test/repositories/in-memory-service-orders-repository'
import { InMemoryServiceOrderItemsRepository } from 'test/repositories/in-memory-service-order-items-repository'
import { makeServiceOrder } from 'test/factories/make-service-order'
import { UniqueEntityID } from '@/core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@/core/errors/resource-not-found-error'
import { GetServiceOrderByNumberUseCase } from './get-service-order-by-number'

let serviceOrdersRepository: InMemoryServiceOrdersRepository
let sut: GetServiceOrderByNumberUseCase

const tenantId = new UniqueEntityID()
const otherTenantId = new UniqueEntityID()

describe('Get Service Order By Number', () => {
  beforeEach(() => {
    serviceOrdersRepository = new InMemoryServiceOrdersRepository(
      new InMemoryServiceOrderItemsRepository(),
    )
    sut = new GetServiceOrderByNumberUseCase(serviceOrdersRepository)
  })

  it("should find the order with that number in the store's own orders", async () => {
    const first = makeServiceOrder({ tenantId, number: 1 })
    const second = makeServiceOrder({ tenantId, number: 2 })
    serviceOrdersRepository.items.push(first, second)

    const result = await sut.execute({
      tenantId: tenantId.toString(),
      number: 2,
    })

    expect(result.isRight()).toBe(true)
    expect(result.value).toEqual({ serviceOrder: second })
  })

  it("should pick the store's order when another store uses the same number", async () => {
    const othersOrder = makeServiceOrder({ tenantId: otherTenantId, number: 1 })
    const ownOrder = makeServiceOrder({ tenantId, number: 1 })
    serviceOrdersRepository.items.push(othersOrder, ownOrder)

    const result = await sut.execute({
      tenantId: tenantId.toString(),
      number: 1,
    })

    expect(result.value).toEqual({ serviceOrder: ownOrder })
  })

  it('should not find a number that only another store has', async () => {
    serviceOrdersRepository.items.push(
      makeServiceOrder({ tenantId: otherTenantId, number: 7 }),
    )

    const result = await sut.execute({
      tenantId: tenantId.toString(),
      number: 7,
    })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
