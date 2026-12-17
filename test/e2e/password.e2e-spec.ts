import { INestApplication } from '@nestjs/common'
import { createApp } from './app'
import { authed, http, signIn, signUp, uniqueId } from './api'

// A file of its own: each one starts an API with fresh sign-in limits
describe("Changing one's own password", () => {
  let app: INestApplication

  beforeAll(async () => {
    app = await createApp()
  })

  afterAll(async () => {
    await app.close()
  })

  it('should take the new password and drop the old one', async () => {
    const store = await signUp(app)
    const { accessToken } = await signIn(app, store.slug, store.owner)
    const owner = authed(app, accessToken)

    // Proving the current one first
    await owner
      .patch('/user/password')
      .send({ currentPassword: 'chute-errado', newPassword: 'nova-senha-1' })
      .expect(403)
    await owner
      .patch('/user/password')
      .send({ currentPassword: store.owner.password, newPassword: '123' })
      .expect(400)
    await owner
      .patch('/user/password')
      .send({
        currentPassword: store.owner.password,
        newPassword: 'nova-senha-1',
      })
      .expect(204)

    await http(app)
      .post('/authenticate')
      .send({ tenantSlug: store.slug, ...store.owner })
      .expect(401)
    await signIn(app, store.slug, {
      email: store.owner.email,
      password: 'nova-senha-1',
    })
  })

  it('should ask for 8 characters wherever a password is chosen', async () => {
    const id = uniqueId()
    const signUpBody = {
      tenantName: `Loja ${id}`,
      tenantSlug: `loja-${id}`,
      tenantEmail: `loja-${id}@consertiva.test`,
      ownerName: 'Dona da Loja',
      ownerEmail: `dona-${id}@consertiva.test`,
    }

    // The owner's, at sign-up
    await http(app)
      .post('/accounts')
      .send({ ...signUpBody, ownerPassword: '1234567' })
      .expect(400)
    const store = await signUp(app, { ownerPassword: '12345678' })
    const { accessToken } = await signIn(app, store.slug, store.owner)
    const owner = authed(app, accessToken)

    // A new teammate's
    const teammate = {
      name: 'Pessoa Nova',
      email: `pessoa-${id}@consertiva.test`,
      role: 'TECHNICIAN',
    }
    await owner
      .post('/users')
      .send({ ...teammate, password: '1234567' })
      .expect(400)
    await owner
      .post('/users')
      .send({ ...teammate, password: '12345678' })
      .expect(201)

    // One's own new one
    await owner
      .patch('/user/password')
      .send({ currentPassword: '12345678', newPassword: '1234567' })
      .expect(400)
    await owner
      .patch('/user/password')
      .send({ currentPassword: '12345678', newPassword: '87654321' })
      .expect(204)
  })

  it('should ask for a session', async () => {
    await http(app)
      .patch('/user/password')
      .send({ currentPassword: 'a', newPassword: 'nova-senha-1' })
      .expect(401)
  })
})
