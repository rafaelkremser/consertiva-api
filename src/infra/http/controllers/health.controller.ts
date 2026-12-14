import {
  Controller,
  Get,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { Public } from '@/infra/auth/public'
import { PrismaService } from '@/infra/database/prisma/prisma.service'

// Neon wakes a suspended database in well under a second; a query that takes
// longer than this means the API cannot serve anyone
export const HEALTH_CHECK_TIMEOUT_MS = 3000

// For Fly.io's checks (fly.toml): 200 when the API reaches the database, 503
// when it does not. Public, so the response says nothing about the error; the
// log does
@ApiTags('Health')
@Controller('/health')
@Public()
export class HealthController {
  private logger = new Logger(HealthController.name)

  constructor(private prisma: PrismaService) {}

  @Get()
  async handle() {
    try {
      await withTimeout(
        this.prisma.$queryRaw`SELECT 1`,
        HEALTH_CHECK_TIMEOUT_MS,
      )
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      this.logger.warn(`Database check failed: ${reason}`)

      throw new ServiceUnavailableException()
    }

    return { status: 'ok' }
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined

  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`no answer in ${ms} ms`)), ms)
  })

  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}
