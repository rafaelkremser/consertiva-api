import { randomUUID } from 'node:crypto'
import { ExecutionContext, HttpException } from '@nestjs/common'
import { ThrottlerStorage } from '@nestjs/throttler'
import {
  DEMO_ACCOUNTS,
  DEMO_DELETE_LIMIT,
  DEMO_TENANT_ID,
  DEMO_WRITE_LIMIT,
} from './demo'
import { DemoGuard } from './demo.guard'

// What ThrottlerStorageService does, without its timers
function fakeStorage(): ThrottlerStorage {
  const hits = new Map<string, number>()
  return {
    async increment(key: string, ttl: number, limit: number) {
      const totalHits = (hits.get(key) ?? 0) + 1
      hits.set(key, totalHits)
      return {
        totalHits,
        timeToExpire: ttl,
        isBlocked: totalHits > limit,
        timeToBlockExpire: 0,
      }
    },
  }
}

interface FakeRequest {
  method: string
  path: string
  params?: Record<string, string>
  tenantId?: string
  ip?: string
}

function contextFor({
  method,
  path,
  params = {},
  tenantId = DEMO_TENANT_ID,
  ip = '203.0.113.7',
}: FakeRequest) {
  const request = {
    method,
    route: { path },
    params,
    ip,
    user: { sub: randomUUID(), tenantId, role: 'OWNER', type: 'access' },
  }
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext
}

async function statusOf(guard: DemoGuard, request: FakeRequest) {
  try {
    await guard.canActivate(contextFor(request))
    return 200
  } catch (error) {
    return (error as HttpException).getStatus()
  }
}

describe('Demo guard', () => {
  let guard: DemoGuard

  beforeEach(() => {
    guard = new DemoGuard(fakeStorage())
  })

  it('should keep the password of the demo accounts', async () => {
    expect(
      await statusOf(guard, { method: 'PATCH', path: '/user/password' }),
    ).toBe(403)
  })

  it('should keep the role and access of the demo accounts', async () => {
    const id = DEMO_ACCOUNTS.technician.id

    for (const path of ['/users/:id/role', '/users/:id/active']) {
      expect(
        await statusOf(guard, { method: 'PATCH', path, params: { id } }),
      ).toBe(403)
    }
  })

  it('should let users created in the demo be changed', async () => {
    const id = randomUUID()

    for (const path of ['/users/:id/role', '/users/:id/active']) {
      expect(
        await statusOf(guard, { method: 'PATCH', path, params: { id } }),
      ).toBe(200)
    }
  })

  it('should cap deletes per IP', async () => {
    const remove = { method: 'DELETE', path: '/customers/:id' }

    for (let i = 0; i < DEMO_DELETE_LIMIT.limit; i++) {
      expect(await statusOf(guard, remove)).toBe(200)
    }
    expect(await statusOf(guard, remove)).toBe(429)
    // Another IP has its own count
    expect(await statusOf(guard, { ...remove, ip: '203.0.113.8' })).toBe(200)
  })

  it('should cap every kind of change per IP, but not reading', async () => {
    const create = { method: 'POST', path: '/customers' }

    for (let i = 0; i < DEMO_WRITE_LIMIT.limit; i++) {
      expect(await statusOf(guard, create)).toBe(200)
    }
    expect(await statusOf(guard, create)).toBe(429)
    expect(await statusOf(guard, { method: 'GET', path: '/customers' })).toBe(
      200,
    )
  })

  it('should leave the other stores alone', async () => {
    const elsewhere = { tenantId: randomUUID() }

    expect(
      await statusOf(guard, {
        method: 'PATCH',
        path: '/user/password',
        ...elsewhere,
      }),
    ).toBe(200)
    for (let i = 0; i <= DEMO_DELETE_LIMIT.limit; i++) {
      expect(
        await statusOf(guard, {
          method: 'DELETE',
          path: '/customers/:id',
          ...elsewhere,
        }),
      ).toBe(200)
    }
  })
})
