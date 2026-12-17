import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
} from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '@/infra/auth/current-user.decorator'
import { UserPayload } from '@/infra/auth/jwt.strategy'
import { ALL_ROLES, Roles } from '@/infra/auth/roles.decorator'
import { GetCustomerUseCase } from '@/domain/customer/application/use-cases/get-customer'
import { ResourceNotFoundError } from '@/core/errors/resource-not-found-error'
import { CustomerPresenter } from '../presenters/customer-presenter'

@ApiTags('Customers')
@ApiBearerAuth()
@Roles(...ALL_ROLES)
@Controller('/customers/:id')
export class GetCustomerController {
  constructor(private getCustomer: GetCustomerUseCase) {}

  @Get()
  async handle(
    @Param('id') customerId: string,
    @CurrentUser() user: UserPayload,
  ) {
    const result = await this.getCustomer.execute({
      tenantId: user.tenantId,
      customerId,
    })

    if (result.isLeft()) {
      const error = result.value

      switch (error.constructor) {
        case ResourceNotFoundError:
          throw new NotFoundException(error.message)
        default:
          throw new BadRequestException(error.message)
      }
    }

    return {
      customer: CustomerPresenter.toHTTP(result.value.customer),
    }
  }
}
