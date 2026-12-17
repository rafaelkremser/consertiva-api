import { Injectable } from '@nestjs/common'
import { Either, left, right } from '@/core/either'
import { ResourceNotFoundError } from '@/core/errors/resource-not-found-error'
import { Customer } from '../../enterprise/entities/customer'
import { CustomersRepository } from '../repositories/customers-repository'

interface GetCustomerUseCaseRequest {
  tenantId: string
  customerId: string
}

type GetCustomerUseCaseResponse = Either<
  ResourceNotFoundError,
  {
    customer: Customer
  }
>

@Injectable()
export class GetCustomerUseCase {
  constructor(private customersRepository: CustomersRepository) {}

  async execute({
    tenantId,
    customerId,
  }: GetCustomerUseCaseRequest): Promise<GetCustomerUseCaseResponse> {
    const customer = await this.customersRepository.findById(
      tenantId,
      customerId,
    )

    if (!customer) {
      return left(new ResourceNotFoundError())
    }

    return right({
      customer,
    })
  }
}
