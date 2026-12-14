import { Module } from '@nestjs/common'
import { DatabaseModule } from '@/infra/database/database.module'
import { EnvModule } from '@/infra/env/env.module'
import { DemoResetScheduler } from './demo-reset.scheduler'
import { DemoResetService } from './demo-reset.service'

// The demo store's daily reset. Its guard is in AuthModule, after the JWT
// guard it depends on
@Module({
  imports: [DatabaseModule, EnvModule],
  providers: [DemoResetService, DemoResetScheduler],
  exports: [DemoResetService],
})
export class DemoModule {}
