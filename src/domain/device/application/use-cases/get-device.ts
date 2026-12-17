import { Injectable } from '@nestjs/common'
import { Either, left, right } from '@/core/either'
import { ResourceNotFoundError } from '@/core/errors/resource-not-found-error'
import { Device } from '../../enterprise/entities/device'
import { DevicesRepository } from '../repositories/devices-repository'

interface GetDeviceUseCaseRequest {
  tenantId: string
  deviceId: string
}

type GetDeviceUseCaseResponse = Either<
  ResourceNotFoundError,
  {
    device: Device
  }
>

@Injectable()
export class GetDeviceUseCase {
  constructor(private devicesRepository: DevicesRepository) {}

  async execute({
    tenantId,
    deviceId,
  }: GetDeviceUseCaseRequest): Promise<GetDeviceUseCaseResponse> {
    const device = await this.devicesRepository.findById(tenantId, deviceId)

    if (!device) {
      return left(new ResourceNotFoundError())
    }

    return right({
      device,
    })
  }
}
