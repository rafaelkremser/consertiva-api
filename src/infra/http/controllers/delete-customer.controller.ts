import {
  BadRequestException,
  ConflictException,
  Controller,
  Delete,
  HttpCode,
  NotFoundException,
  Param,
} from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '@/infra/auth/current-user.decorator'
import { UserPayload } from '@/infra/auth/jwt.strategy'
import { Roles } from '@/infra/auth/roles.decorator'
import { DeleteCustomerUseCase } from '@/domain/customer/application/use-cases/delete-customer'
import { ResourceNotFoundError } from '@/core/errors/resource-not-found-error'
import { CustomerHasServiceOrdersError } from '@/domain/customer/application/use-cases/errors/customer-has-service-orders-error'

@ApiTags('Customers')
@ApiBearerAuth()
@Roles('OWNER', 'ADMIN')
@Controller('/customers/:id')
export class DeleteCustomerController {
  constructor(private deleteCustomer: DeleteCustomerUseCase) {}

  @Delete()
  @HttpCode(204)
  async handle(
    @Param('id') customerId: string,
    @CurrentUser() user: UserPayload,
  ) {
    const result = await this.deleteCustomer.execute({
      tenantId: user.tenantId,
      customerId,
    })

    if (result.isLeft()) {
      const error = result.value

      switch (error.constructor) {
        case ResourceNotFoundError:
          throw new NotFoundException(error.message)
        case CustomerHasServiceOrdersError:
          throw new ConflictException(error.message)
        default:
          throw new BadRequestException(error.message)
      }
    }
  }
}
