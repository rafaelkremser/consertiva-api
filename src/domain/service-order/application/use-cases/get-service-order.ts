import { Injectable } from '@nestjs/common'
import { Either, left, right } from '@/core/either'
import { ResourceNotFoundError } from '@/core/errors/resource-not-found-error'
import { ServiceOrder } from '../../enterprise/entities/service-order'
import { ServiceOrdersRepository } from '../repositories/service-orders-repository'

interface GetServiceOrderUseCaseRequest {
  tenantId: string
  serviceOrderId: string
}

type GetServiceOrderUseCaseResponse = Either<
  ResourceNotFoundError,
  { serviceOrder: ServiceOrder }
>

@Injectable()
export class GetServiceOrderUseCase {
  constructor(private serviceOrdersRepository: ServiceOrdersRepository) {}

  async execute({
    tenantId,
    serviceOrderId,
  }: GetServiceOrderUseCaseRequest): Promise<GetServiceOrderUseCaseResponse> {
    const serviceOrder = await this.serviceOrdersRepository.findById(
      tenantId,
      serviceOrderId,
    )

    if (!serviceOrder) {
      return left(new ResourceNotFoundError())
    }

    return right({ serviceOrder })
  }
}
