import { minutes } from '@nestjs/throttler'
import { UserRole } from '@/domain/account/enterprise/entities/user'

// The public demo store, for anyone to try the system at
// demo.consertiva.com.br. It lives in the same database as the real stores,
// so everything here touches only rows of this tenant

export const DEMO_TENANT_SLUG = 'demo'

// Readable, valid UUIDs (version 4, variant 8): d3e30000-0000-4000-8GGG-IIIIIIIIIIII,
// with a group (G) per kind of record and an index (I) in it
export function demoId(group: number, index: number) {
  const g = group.toString(16).padStart(3, '0')
  const i = index.toString(16).padStart(12, '0')
  return `d3e30000-0000-4000-8${g}-${i}`
}

// Fixed, so a session taken before a reset still finds its store and person
export const DEMO_TENANT_ID = demoId(0, 1)

// Shown on the demo's sign-in page: it opens the three accounts below
export const DEMO_PASSWORD = 'consertiva-demo'

// bcrypt (cost 12) of DEMO_PASSWORD, so a reset hashes nothing; demo.spec.ts
// checks that they match
export const DEMO_PASSWORD_HASH =
  '$2b$12$cbg0VgFjr8uSxPBH3vsYYeOFybZA.tsWIeLUfJb/MjcojP8PSrTlu'

// bcrypt of a random password nobody kept: the account exists, nobody signs in
const NO_SIGN_IN_HASH =
  '$2b$12$SezH.PkPpyUlQuX5mub8UOoajh33xWd18/I7MyoPND.zXiFXD2wXq'

interface DemoUser {
  id: string
  name: string
  email: string
  role: UserRole
  passwordHash: string
}

// One account per role the demo shows; the admin role is left out
export const DEMO_ACCOUNTS = {
  owner: {
    id: demoId(1, 1),
    name: 'Marina Duarte',
    email: 'dono@demo.consertiva.test',
    role: 'OWNER',
    passwordHash: DEMO_PASSWORD_HASH,
  },
  technician: {
    id: demoId(1, 2),
    name: 'Diego Ramos',
    email: 'tecnico@demo.consertiva.test',
    role: 'TECHNICIAN',
    passwordHash: DEMO_PASSWORD_HASH,
  },
  receptionist: {
    id: demoId(1, 3),
    name: 'Paula Nogueira',
    email: 'atendente@demo.consertiva.test',
    role: 'RECEPTIONIST',
    passwordHash: DEMO_PASSWORD_HASH,
  },
} satisfies Record<string, DemoUser>

// A second technician, so the numbers per technician compare people
export const DEMO_SECOND_TECHNICIAN: DemoUser = {
  id: demoId(1, 4),
  name: 'Lucas Prado',
  email: 'lucas@demo.consertiva.test',
  role: 'TECHNICIAN',
  passwordHash: NO_SIGN_IN_HASH,
}

export const DEMO_USERS: DemoUser[] = [
  ...Object.values(DEMO_ACCOUNTS),
  DEMO_SECOND_TECHNICIAN,
]

// Nobody changes the role of these, deactivates them or changes a password
// in the demo: the next visitor would find the store broken
export const DEMO_USER_IDS = new Set(DEMO_USERS.map((user) => user.id))

// The store is recreated every day at this hour, in Brazil
export const DEMO_RESET_HOUR = 4

// Per client IP, for requests with a demo token: enough to try everything,
// too little to empty the store for the next visitor
export const DEMO_DELETE_LIMIT = { limit: 10, ttl: minutes(10) }
export const DEMO_WRITE_LIMIT = { limit: 60, ttl: minutes(10) }
