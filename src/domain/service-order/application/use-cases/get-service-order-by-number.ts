import { Injectable } from '@nestjs/common'
import { Either, left, right } from '@/core/either'
import { ResourceNotFoundError } from '@/core/errors/resource-not-found-error'
import { ServiceOrder } from '../../enterprise/entities/service-order'
import { ServiceOrdersRepository } from '../repositories/service-orders-repository'

interface GetServiceOrderByNumberUseCaseRequest {
  tenantId: string
  number: number
}

type GetServiceOrderByNumberUseCaseResponse = Either<
  ResourceNotFoundError,
  { serviceOrder: ServiceOrder }
>

// Each store numbers its orders from 1, so the number is looked up only among
// the store's own orders: another store's order with the same number is
// neither found nor revealed
@Injectable()
export class GetServiceOrderByNumberUseCase {
  constructor(private serviceOrdersRepository: ServiceOrdersRepository) {}

  async execute({
    tenantId,
    number,
  }: GetServiceOrderByNumberUseCaseRequest): Promise<GetServiceOrderByNumberUseCaseResponse> {
    const serviceOrder = await this.serviceOrdersRepository.findByNumber(
      tenantId,
      number,
    )

    if (!serviceOrder) {
      return left(new ResourceNotFoundError())
    }

    return right({ serviceOrder })
  }
}
