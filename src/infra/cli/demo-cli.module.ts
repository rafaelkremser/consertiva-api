import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { DatabaseModule } from '../database/database.module'
import { DemoResetService } from '../demo/demo-reset.service'
import { envSchema } from '../env/env'
import { EnvModule } from '../env/env.module'

// Only what the demo command needs: no HTTP server, no auth, no scheduler
@Module({
  imports: [
    ConfigModule.forRoot({
      validate: (env) => envSchema.parse(env),
      isGlobal: true,
    }),
    EnvModule,
    DatabaseModule,
  ],
  providers: [DemoResetService],
})
export class DemoCliModule {}
