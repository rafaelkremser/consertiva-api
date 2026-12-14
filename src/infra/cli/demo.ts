import { NestFactory } from '@nestjs/core'
import { DemoResetService } from '../demo/demo-reset.service'
import { DemoCliModule } from './demo-cli.module'

// Demo store commands, run against the database in DATABASE_URL (build first):
//   npm run demo:reset   recreates the demo store now, without waiting for 4h
async function main() {
  const [command] = process.argv.slice(2)

  const app = await NestFactory.createApplicationContext(DemoCliModule, {
    logger: ['error'],
  })

  try {
    if (command === 'reset') {
      await app.get(DemoResetService).reset()
      console.log('Demo store recreated.')
    } else {
      console.error('Usage: demo reset')
      process.exitCode = 1
    }
  } finally {
    await app.close()
  }
}

main()
