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
import { GetDeviceUseCase } from '@/domain/device/application/use-cases/get-device'
import { ResourceNotFoundError } from '@/core/errors/resource-not-found-error'
import { DevicePresenter } from '../presenters/device-presenter'

@ApiTags('Devices')
@ApiBearerAuth()
@Roles(...ALL_ROLES)
@Controller('/devices/:id')
export class GetDeviceController {
  constructor(private getDevice: GetDeviceUseCase) {}

  @Get()
  async handle(
    @Param('id') deviceId: string,
    @CurrentUser() user: UserPayload,
  ) {
    const result = await this.getDevice.execute({
      tenantId: user.tenantId,
      deviceId,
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
      device: DevicePresenter.toHTTP(result.value.device),
    }
  }
}
