import { Controller, Get, NotFoundException, Param } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { z } from 'zod'
import { ZodValidationPipe } from '@/infra/http/pipes/zod-validation-pipe'
import { CurrentUser } from '@/infra/auth/current-user.decorator'
import { UserPayload } from '@/infra/auth/jwt.strategy'
import { ALL_ROLES, Roles } from '@/infra/auth/roles.decorator'
import { GetServiceOrderByNumberUseCase } from '@/domain/service-order/application/use-cases/get-service-order-by-number'
import { ServiceOrderPresenter } from '../presenters/service-order-presenter'

// The number the store sees on the order, as in the front's addresses
// (/service-orders/30). The other routes keep taking the order's id
const numberParamSchema = z.coerce.number().int().min(1)

const numberValidationPipe = new ZodValidationPipe(numberParamSchema)

type NumberParamSchema = z.infer<typeof numberParamSchema>

@ApiTags('Service Orders')
@ApiBearerAuth()
@Roles(...ALL_ROLES)
@Controller('/service-orders/number/:number')
export class GetServiceOrderByNumberController {
  constructor(
    private getServiceOrderByNumber: GetServiceOrderByNumberUseCase,
  ) {}

  @Get()
  async handle(
    @Param('number', numberValidationPipe) number: NumberParamSchema,
    @CurrentUser() user: UserPayload,
  ) {
    const result = await this.getServiceOrderByNumber.execute({
      tenantId: user.tenantId,
      number,
    })

    if (result.isLeft()) {
      throw new NotFoundException(result.value.message)
    }

    return {
      serviceOrder: ServiceOrderPresenter.toHTTP(result.value.serviceOrder),
    }
  }
}
