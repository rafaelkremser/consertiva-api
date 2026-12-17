import { newPasswordSchema } from './password'

describe('New password', () => {
  it('should take 8 characters or more', () => {
    expect(newPasswordSchema.safeParse('12345678').success).toBe(true)
    expect(newPasswordSchema.safeParse('uma senha longa').success).toBe(true)
  })

  it('should refuse fewer than 8 characters', () => {
    expect(newPasswordSchema.safeParse('1234567').success).toBe(false)
    expect(newPasswordSchema.safeParse('').success).toBe(false)
  })
})
