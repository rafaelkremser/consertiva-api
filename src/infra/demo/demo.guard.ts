import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common'
import { ThrottlerStorage } from '@nestjs/throttler'
import type { Request } from 'express'
import type { UserPayload } from '@/infra/auth/jwt.strategy'
import {
  DEMO_DELETE_LIMIT,
  DEMO_TENANT_ID,
  DEMO_USER_IDS,
  DEMO_WRITE_LIMIT,
} from './demo'

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

// The demo store is open to anyone with the password on the sign-in page.
// For requests made in it (and only in it), this keeps one visitor from
// breaking it for the next: the demo accounts keep their password, role and
// access, and each IP has a ceiling of changes. Runs after the JWT guard,
// which tells whose request it is
@Injectable()
export class DemoGuard implements CanActivate {
  constructor(@Inject(ThrottlerStorage) private storage: ThrottlerStorage) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>()
    const user = request.user as UserPayload | undefined

    if (user?.tenantId !== DEMO_TENANT_ID) return true

    const route = `${request.method} ${request.route?.path}`

    if (route === 'PATCH /user/password') {
      throw new ForbiddenException(
        'The demo accounts keep their password; create a user to try this',
      )
    }

    if (
      (route === 'PATCH /users/:id/role' ||
        route === 'PATCH /users/:id/active') &&
      DEMO_USER_IDS.has(request.params.id as string)
    ) {
      throw new ForbiddenException(
        'The demo accounts cannot be changed; create a user to try this',
      )
    }

    if (WRITE_METHODS.has(request.method)) {
      if (request.method === 'DELETE') {
        await this.count('demo-deletes', request.ip, DEMO_DELETE_LIMIT)
      }
      await this.count('demo-writes', request.ip, DEMO_WRITE_LIMIT)
    }

    return true
  }

  private async count(
    name: string,
    ip: string | undefined,
    { limit, ttl }: { limit: number; ttl: number },
  ) {
    const { isBlocked } = await this.storage.increment(
      `${name}:${ip}`,
      ttl,
      limit,
      ttl,
      name,
    )

    if (isBlocked) {
      throw new HttpException(
        'Too many changes in the demo store; try again in a few minutes',
        HttpStatus.TOO_MANY_REQUESTS,
      )
    }
  }
}
