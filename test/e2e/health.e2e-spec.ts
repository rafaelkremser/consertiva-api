import { INestApplication } from '@nestjs/common'
import { createApp } from './app'
import { http } from './api'

// What Fly.io calls to know the API is up. The 503 cases are in
// src/infra/http/controllers/health.controller.spec.ts
describe('Health check', () => {
  let app: INestApplication

  beforeAll(async () => {
    app = await createApp()
  })

  afterAll(async () => {
    await app.close()
  })

  it('should answer ok without a token when the database answers', async () => {
    const response = await http(app).get('/health').expect(200)

    expect(response.body).toEqual({ status: 'ok' })
  })
})
