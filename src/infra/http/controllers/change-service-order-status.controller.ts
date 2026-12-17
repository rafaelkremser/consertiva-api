import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  NotFoundException,
  Param,
  Patch,
} from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { z } from 'zod'
import { ZodValidationPipe } from '@/infra/http/pipes/zod-validation-pipe'
import { ORDER_STATUSES } from '@/domain/service-order/enterprise/entities/service-order'
import { CurrentUser } from '@/infra/auth/current-user.decorator'
import { UserPayload } from '@/infra/auth/jwt.strategy'
import { ALL_ROLES, Roles } from '@/infra/auth/roles.decorator'
import { ChangeServiceOrderStatusUseCase } from '@/domain/service-order/application/use-cases/change-service-order-status'
import { ResourceNotFoundError } from '@/core/errors/resource-not-found-error'
import { ServiceOrderPresenter } from '../presenters/service-order-presenter'

const changeStatusBodySchema = z.object({
  status: z.enum(ORDER_STATUSES),
  notes: z.string().optional(),
})

const bodyValidationPipe = new ZodValidationPipe(changeStatusBodySchema)

type ChangeStatusBodySchema = z.infer<typeof changeStatusBodySchema>

@ApiTags('Service Orders')
@ApiBearerAuth()
@Roles(...ALL_ROLES)
@Controller('/service-orders/:id/status')
export class ChangeServiceOrderStatusController {
  constructor(
    private changeServiceOrderStatus: ChangeServiceOrderStatusUseCase,
  ) {}

  @Patch()
  @HttpCode(200)
  async handle(
    @Body(bodyValidationPipe) body: ChangeStatusBodySchema,
    @Param('id') serviceOrderId: string,
    @CurrentUser() user: UserPayload,
  ) {
    const { status, notes } = body

    const result = await this.changeServiceOrderStatus.execute({
      tenantId: user.tenantId,
      serviceOrderId,
      userId: user.sub,
      newStatus: status,
      notes,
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
      serviceOrder: ServiceOrderPresenter.toHTTP(result.value.serviceOrder),
    }
  }
}
