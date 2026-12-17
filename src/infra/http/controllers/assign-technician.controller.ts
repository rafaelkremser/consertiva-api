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
import { CurrentUser } from '@/infra/auth/current-user.decorator'
import { UserPayload } from '@/infra/auth/jwt.strategy'
import { Roles } from '@/infra/auth/roles.decorator'
import { AssignTechnicianUseCase } from '@/domain/service-order/application/use-cases/assign-technician'
import { ResourceNotFoundError } from '@/core/errors/resource-not-found-error'
import { ServiceOrderPresenter } from '../presenters/service-order-presenter'

const assignTechnicianBodySchema = z.object({
  technicianId: z.string().uuid(),
})

const bodyValidationPipe = new ZodValidationPipe(assignTechnicianBodySchema)

type AssignTechnicianBodySchema = z.infer<typeof assignTechnicianBodySchema>

@ApiTags('Service Orders')
@ApiBearerAuth()
@Roles('OWNER', 'ADMIN')
@Controller('/service-orders/:id/technician')
export class AssignTechnicianController {
  constructor(private assignTechnician: AssignTechnicianUseCase) {}

  @Patch()
  @HttpCode(200)
  async handle(
    @Body(bodyValidationPipe) body: AssignTechnicianBodySchema,
    @Param('id') serviceOrderId: string,
    @CurrentUser() user: UserPayload,
  ) {
    const { technicianId } = body

    const result = await this.assignTechnician.execute({
      tenantId: user.tenantId,
      serviceOrderId,
      technicianId,
      assignedById: user.sub,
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
