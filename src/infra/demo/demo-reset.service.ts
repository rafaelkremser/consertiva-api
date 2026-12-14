import { Injectable, Logger } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '@/infra/database/prisma/prisma.service'
import { buildDemoDataset } from './demo-dataset'
import { DEMO_TENANT_ID } from './demo'
import { lastDemoResetAt } from './demo-schedule'

// Any fixed number: the lock that keeps two resets from running at once,
// even on two machines
const DEMO_RESET_LOCK = 20261214

@Injectable()
export class DemoResetService {
  private logger = new Logger(DemoResetService.name)

  constructor(private prisma: PrismaService) {}

  // Throws the demo store away, with whatever visitors did to it, and
  // creates it again as buildDemoDataset describes
  async reset(now = new Date()) {
    await this.withLock((tx) => this.recreate(tx, now))
  }

  // Recreates the store when it does not exist yet or is older than the last
  // reset time (4h in Brazil). Says whether it did
  async resetIfStale(now = new Date()) {
    return this.withLock(async (tx) => {
      const tenant = await tx.tenant.findUnique({
        where: { id: DEMO_TENANT_ID },
        select: { createdAt: true },
      })

      if (tenant && tenant.createdAt >= lastDemoResetAt(now)) return false

      await this.recreate(tx, now)
      return true
    })
  }

  // Whoever waits for the lock checks again after getting it, so a store
  // just recreated is not recreated twice
  private withLock<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${DEMO_RESET_LOCK}::bigint)`
        return work(tx)
      },
      { maxWait: 10_000, timeout: 60_000 },
    )
  }

  private async recreate(tx: Prisma.TransactionClient, now: Date) {
    const data = buildDemoDataset(now)
    const tenantId = DEMO_TENANT_ID

    // The other stores share these tables: every delete is limited to the
    // demo store. Children first, for the foreign keys
    const ofTheStore = { serviceOrder: { tenantId } }
    await tx.serviceOrderHistory.deleteMany({ where: ofTheStore })
    await tx.serviceOrderItem.deleteMany({ where: ofTheStore })
    await tx.serviceOrder.deleteMany({ where: { tenantId } })
    await tx.serviceOrderCounter.deleteMany({ where: { tenantId } })
    await tx.device.deleteMany({ where: { tenantId } })
    await tx.customer.deleteMany({ where: { tenantId } })
    await tx.user.deleteMany({ where: { tenantId } })
    await tx.tenant.deleteMany({ where: { id: tenantId } })

    await tx.tenant.createMany({ data: [data.tenant] })
    await tx.user.createMany({ data: data.users })
    await tx.customer.createMany({ data: data.customers })
    await tx.device.createMany({ data: data.devices })
    await tx.serviceOrder.createMany({ data: data.serviceOrders })
    await tx.serviceOrderItem.createMany({ data: data.items })
    await tx.serviceOrderHistory.createMany({ data: data.history })
    await tx.serviceOrderCounter.createMany({ data: [data.counter] })

    this.logger.log(`Demo store recreated as of ${now.toISOString()}`)
  }
}
