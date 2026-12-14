import { compare } from 'bcrypt'
import { z } from 'zod'
import {
  DEMO_ACCOUNTS,
  DEMO_PASSWORD,
  DEMO_PASSWORD_HASH,
  DEMO_SECOND_TECHNICIAN,
  DEMO_TENANT_ID,
  DEMO_USERS,
} from './demo'

describe('Demo store', () => {
  it('should open the demo accounts with the password on the sign-in page', async () => {
    expect(await compare(DEMO_PASSWORD, DEMO_PASSWORD_HASH)).toBe(true)
    for (const account of Object.values(DEMO_ACCOUNTS)) {
      expect(account.passwordHash).toBe(DEMO_PASSWORD_HASH)
    }
  })

  it('should not open the second technician with it', async () => {
    expect(
      await compare(DEMO_PASSWORD, DEMO_SECOND_TECHNICIAN.passwordHash),
    ).toBe(false)
  })

  it('should use ids the routes and tokens accept', () => {
    const uuid = z.string().uuid()

    expect(uuid.safeParse(DEMO_TENANT_ID).success).toBe(true)
    for (const user of DEMO_USERS) {
      expect(uuid.safeParse(user.id).success).toBe(true)
    }
  })
})
