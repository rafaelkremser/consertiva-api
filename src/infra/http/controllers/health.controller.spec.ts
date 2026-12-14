import { Logger, ServiceUnavailableException } from '@nestjs/common'
import { PrismaService } from '@/infra/database/prisma/prisma.service'
import { HEALTH_CHECK_TIMEOUT_MS, HealthController } from './health.controller'

// The 200 against a real database is in test/e2e/health.e2e-spec.ts
describe('Health check', () => {
  function controllerWith(queryRaw: jest.Mock) {
    return new HealthController({
      $queryRaw: queryRaw,
    } as unknown as PrismaService)
  }

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    jest.restoreAllMocks()
    jest.useRealTimers()
  })

  it('should answer ok when the database answers', async () => {
    const controller = controllerWith(jest.fn().mockResolvedValue([1]))

    await expect(controller.handle()).resolves.toEqual({ status: 'ok' })
  })

  it('should answer 503 when the database fails', async () => {
    const controller = controllerWith(
      jest.fn().mockRejectedValue(new Error('connection refused')),
    )

    await expect(controller.handle()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    )
    expect(Logger.prototype.warn).toHaveBeenCalledWith(
      'Database check failed: connection refused',
    )
  })

  it('should answer 503 when the database takes too long', async () => {
    jest.useFakeTimers()
    const controller = controllerWith(
      jest.fn().mockReturnValue(new Promise(() => {})),
    )

    const response = controller.handle()
    jest.advanceTimersByTime(HEALTH_CHECK_TIMEOUT_MS)

    await expect(response).rejects.toBeInstanceOf(ServiceUnavailableException)
  })
})
