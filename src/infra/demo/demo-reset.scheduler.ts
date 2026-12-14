import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common'
import { EnvService } from '@/infra/env/env.service'
import { DemoResetService } from './demo-reset.service'
import { nextDemoResetAt } from './demo-schedule'

// Recreates the demo store every day at 4h in Brazil, from inside the API.
// The machine sleeps when nobody uses it, so it also checks when it starts:
// whoever wakes it after 4h finds the store fresh. DEMO_AUTO_RESET=false
// turns it off (the API's end-to-end tests do)
@Injectable()
export class DemoResetScheduler
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private logger = new Logger(DemoResetScheduler.name)
  private timer?: NodeJS.Timeout
  private running: Promise<void> = Promise.resolve()

  constructor(
    private demoReset: DemoResetService,
    private env: EnvService,
  ) {}

  onApplicationBootstrap() {
    if (!this.env.get('DEMO_AUTO_RESET')) return

    // Not awaited: the API takes requests while the store is recreated
    this.check()
  }

  // Lets a reset that started finish before the database connection closes
  async onModuleDestroy() {
    clearTimeout(this.timer)
    this.timer = undefined
    await this.running
  }

  private check() {
    this.running = this.demoReset
      .resetIfStale()
      .then(() => undefined)
      .catch((error: unknown) => {
        const reason = error instanceof Error ? error.message : String(error)
        this.logger.error(`Demo store reset failed: ${reason}`)
      })

    this.scheduleNext()
  }

  private scheduleNext() {
    const now = new Date()
    // A second late, so the check finds 4h already passed
    const delay = nextDemoResetAt(now).getTime() - now.getTime() + 1000

    this.timer = setTimeout(() => this.check(), delay)
    // A pending reset does not keep the process alive
    this.timer.unref()
  }
}
