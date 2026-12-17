import { BadRequestException } from '@nestjs/common'
import { z } from 'zod'
import { ZodValidationPipe } from './zod-validation-pipe'

const pipe = new ZodValidationPipe(
  z.object({
    email: z.email(),
    page: z.string().default('1').transform(Number),
  }),
)

function rejection(value: unknown) {
  try {
    pipe.transform(value)
  } catch (error) {
    return error
  }
  throw new Error('the pipe accepted the value')
}

describe('Zod validation pipe', () => {
  it('should return the parsed value, with defaults and transforms', () => {
    expect(pipe.transform({ email: 'ana@loja.test', extra: true })).toEqual({
      email: 'ana@loja.test',
      page: 1,
    })
  })

  // The body of every 400 from validation: the issues go in errors.details
  it('should answer 400 with the issues of each field', () => {
    const error = rejection({ email: 'ana', page: '2' })

    expect(error).toBeInstanceOf(BadRequestException)
    const body = JSON.parse(
      JSON.stringify((error as BadRequestException).getResponse()),
    )
    expect(body).toMatchObject({
      message: 'Validation failed',
      statusCode: 400,
      errors: {
        name: 'ZodValidationError',
        details: [{ path: ['email'], code: 'invalid_format' }],
      },
    })
    expect(body.errors.details).toHaveLength(1)
  })
})
