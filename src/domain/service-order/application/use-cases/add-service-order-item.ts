import { Injectable } from '@nestjs/common'
import { Either, left, right } from '@/core/either'
import { ResourceNotFoundError } from '@/core/errors/resource-not-found-error'
import {
  ServiceOrderItem,
  ItemType,
} from '../../enterprise/entities/service-order-item'
import { ServiceOrdersRepository } from '../repositories/service-orders-repository'

interface AddServiceOrderItemUseCaseRequest {
  tenantId: string
  serviceOrderId: string
  type: ItemType
  description: string
  quantity: number
  unitPrice: number
}

type AddServiceOrderItemUseCaseResponse = Either<
  ResourceNotFoundError,
  { item: ServiceOrderItem }
>

@Injectable()
export class AddServiceOrderItemUseCase {
  constructor(private serviceOrdersRepository: ServiceOrdersRepository) {}

  async execute({
    tenantId,
    serviceOrderId,
    type,
    description,
    quantity,
    unitPrice,
  }: AddServiceOrderItemUseCaseRequest): Promise<AddServiceOrderItemUseCaseResponse> {
    const serviceOrder = await this.serviceOrdersRepository.findById(
      tenantId,
      serviceOrderId,
    )

    if (!serviceOrder) {
      return left(new ResourceNotFoundError())
    }

    const item = ServiceOrderItem.create({
      serviceOrderId: serviceOrder.id,
      type,
      description,
      quantity,
      unitPrice,
    })

    serviceOrder.addItem(item)

    await this.serviceOrdersRepository.save(serviceOrder)

    return right({ item })
  }
}
