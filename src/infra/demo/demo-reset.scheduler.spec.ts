import { Logger } from '@nestjs/common'
import { EnvService } from '@/infra/env/env.service'
import { DemoResetScheduler } from './demo-reset.scheduler'
import { DemoResetService } from './demo-reset.service'

describe('Demo reset scheduler', () => {
  function schedulerWith(autoReset: boolean, resetIfStale: jest.Mock) {
    const demoReset = { resetIfStale } as unknown as DemoResetService
    const env = { get: () => autoReset } as unknown as EnvService
    return new DemoResetScheduler(demoReset, env)
  }

  beforeEach(() => {
    jest.useFakeTimers()
    // 3h in Brazil: the next reset is an hour away
    jest.setSystemTime(new Date('2026-12-14T06:00:00Z'))
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  it('should check the store when the API starts, and again at 4h', async () => {
    const resetIfStale = jest.fn().mockResolvedValue(false)
    const scheduler = schedulerWith(true, resetIfStale)

    scheduler.onApplicationBootstrap()
    expect(resetIfStale).toHaveBeenCalledTimes(1)

    await jest.advanceTimersByTimeAsync(60 * 60 * 1000)
    expect(resetIfStale).toHaveBeenCalledTimes(1)

    await jest.advanceTimersByTimeAsync(1000)
    expect(resetIfStale).toHaveBeenCalledTimes(2)

    // And the day after
    await jest.advanceTimersByTimeAsync(24 * 60 * 60 * 1000)
    expect(resetIfStale).toHaveBeenCalledTimes(3)

    await scheduler.onModuleDestroy()
  })

  it('should do nothing with DEMO_AUTO_RESET off', async () => {
    const resetIfStale = jest.fn()
    const scheduler = schedulerWith(false, resetIfStale)

    scheduler.onApplicationBootstrap()
    await jest.advanceTimersByTimeAsync(48 * 60 * 60 * 1000)

    expect(resetIfStale).not.toHaveBeenCalled()
  })

  it('should log a failed reset and try again the next day', async () => {
    const resetIfStale = jest
      .fn()
      .mockRejectedValueOnce(new Error('database asleep'))
      .mockResolvedValue(true)
    const scheduler = schedulerWith(true, resetIfStale)

    scheduler.onApplicationBootstrap()
    await jest.advanceTimersByTimeAsync(0)

    expect(Logger.prototype.error).toHaveBeenCalledWith(
      'Demo store reset failed: database asleep',
    )

    await jest.advanceTimersByTimeAsync(60 * 60 * 1000 + 1000)
    expect(resetIfStale).toHaveBeenCalledTimes(2)

    await scheduler.onModuleDestroy()
  })

  it('should stop scheduling when the API closes', async () => {
    const resetIfStale = jest.fn().mockResolvedValue(false)
    const scheduler = schedulerWith(true, resetIfStale)

    scheduler.onApplicationBootstrap()
    await scheduler.onModuleDestroy()
    await jest.advanceTimersByTimeAsync(48 * 60 * 60 * 1000)

    expect(resetIfStale).toHaveBeenCalledTimes(1)
  })
})
