import {
  BadRequestException,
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
import { RemoveServiceOrderItemUseCase } from '@/domain/service-order/application/use-cases/remove-service-order-item'
import { ResourceNotFoundError } from '@/core/errors/resource-not-found-error'

@ApiTags('Service Orders')
@ApiBearerAuth()
@Roles('OWNER', 'ADMIN', 'TECHNICIAN')
@Controller('/service-orders/:serviceOrderId/items/:itemId')
export class RemoveServiceOrderItemController {
  constructor(private removeServiceOrderItem: RemoveServiceOrderItemUseCase) {}

  @Delete()
  @HttpCode(204)
  async handle(
    @Param('serviceOrderId') serviceOrderId: string,
    @Param('itemId') itemId: string,
    @CurrentUser() user: UserPayload,
  ) {
    const result = await this.removeServiceOrderItem.execute({
      tenantId: user.tenantId,
      serviceOrderId,
      itemId,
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
  }
}
