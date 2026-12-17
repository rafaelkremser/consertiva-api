import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  HttpCode,
  Post,
} from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { z } from 'zod'
import { ZodValidationPipe } from '@/infra/http/pipes/zod-validation-pipe'
import { CurrentUser } from '@/infra/auth/current-user.decorator'
import { UserPayload } from '@/infra/auth/jwt.strategy'
import { Roles } from '@/infra/auth/roles.decorator'
import { CreateUserUseCase } from '@/domain/account/application/use-cases/create-user'
import { UserAlreadyExistsError } from '@/domain/account/application/use-cases/errors/user-already-exists-error'
import { NotAllowedError } from '@/core/errors/not-allowed-error'
import { UserPresenter } from '../presenters/user-presenter'
import { newPasswordSchema } from '@/infra/http/schemas/password'

const createUserBodySchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: newPasswordSchema,
  role: z.enum(['ADMIN', 'TECHNICIAN', 'RECEPTIONIST']).optional(),
})

const bodyValidationPipe = new ZodValidationPipe(createUserBodySchema)

type CreateUserBodySchema = z.infer<typeof createUserBodySchema>

@ApiTags('Account')
@ApiBearerAuth()
@Roles('OWNER', 'ADMIN')
@Controller('/users')
export class CreateUserController {
  constructor(private createUser: CreateUserUseCase) {}

  @Post()
  @HttpCode(201)
  async handle(
    @Body(bodyValidationPipe) body: CreateUserBodySchema,
    @CurrentUser() user: UserPayload,
  ) {
    const { name, email, password, role } = body

    const result = await this.createUser.execute({
      tenantId: user.tenantId,
      creatorId: user.sub,
      name,
      email,
      password,
      role,
    })

    if (result.isLeft()) {
      const error = result.value

      switch (error.constructor) {
        case UserAlreadyExistsError:
          throw new ConflictException(error.message)
        case NotAllowedError:
          throw new ForbiddenException(error.message)
        default:
          throw new BadRequestException(error.message)
      }
    }

    return {
      user: UserPresenter.toHTTP(result.value.user),
    }
  }
}
