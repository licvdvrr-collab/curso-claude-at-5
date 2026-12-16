import { describe, it, expect, beforeEach } from 'vitest'
import express from 'express'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import { AuthController } from '@employee/infrastructure/http/AuthController.js'
import { BcryptAuthService } from '@employee/infrastructure/BcryptAuthService.js'
import { MockEmployeeRepository } from '@employee/application/mocks/MockDependencies.js'
import { LoginUseCase } from '@employee/application/LoginUseCase.js'
import { RegisterClientUseCase } from '@employee/application/RegisterClientUseCase.js'
import { RefreshTokenUseCase } from '@employee/application/RefreshTokenUseCase.js'
import { authenticate } from '@shared/infrastructure/http/middlewares.js'
import { errorHandler } from '@shared/infrastructure/http/errorHandler.js'

// Monta las mismas rutas que auth.routes.ts, pero con un repositorio en memoria
// en lugar del SqliteEmployeeRepository de dependencies.ts. El servicio de auth
// es el real para comprobar los tokens que se emiten.
function buildApp() {
    const repo = new MockEmployeeRepository()
    const authService = new BcryptAuthService()
    const controller = new AuthController(
        new LoginUseCase(repo, authService),
        new RegisterClientUseCase(repo, authService),
        new RefreshTokenUseCase(repo, authService)
    )

    const app = express()
    app.use(express.json())
    app.post('/api/v1/auth/login', controller.login)
    app.post('/api/v1/auth/register', controller.register)
    app.post('/api/v1/auth/refresh', controller.refresh)
    app.get('/protected', authenticate, (_req, res) => {
        res.status(200).json({ ok: true })
    })
    app.use(errorHandler)
    return app
}

const registerBody = {
    firstName: 'Juan',
    lastName: 'Pérez',
    email: 'juan@x.com',
    password: 'password123'
}

function expectAuthResponse(body: any) {
    expect(body).toEqual({
        token: expect.any(String),
        refreshToken: expect.any(String),
        expiresIn: 3600,
        employee: {
            id: expect.any(String),
            firstName: 'Juan',
            lastName: 'Pérez',
            email: 'juan@x.com',
            role: 'cliente',
            restaurantId: null
        }
    })
    expect(JSON.stringify(body)).not.toContain('passwordHash')
    expect(JSON.stringify(body)).not.toContain(registerBody.password)

    const decoded = jwt.decode(body.token) as jwt.JwtPayload
    expect(decoded.exp! - decoded.iat!).toBe(3600)
}

describe('Auth HTTP endpoints', () => {
    let app: express.Express

    beforeEach(() => {
        app = buildApp()
    })

    it('should register (201), login (200) and refresh (200) returning a full token pair', async () => {
        const register = await request(app).post('/api/v1/auth/register').send(registerBody)
        expect(register.status).toBe(201)
        expectAuthResponse(register.body)

        const login = await request(app)
            .post('/api/v1/auth/login')
            .send({ email: registerBody.email, password: registerBody.password })
        expect(login.status).toBe(200)
        expectAuthResponse(login.body)

        const refresh = await request(app)
            .post('/api/v1/auth/refresh')
            .send({ refreshToken: login.body.refreshToken })
        expect(refresh.status).toBe(200)
        expectAuthResponse(refresh.body)

        const protectedRes = await request(app)
            .get('/protected')
            .set('Authorization', `Bearer ${refresh.body.token}`)
        expect(protectedRes.status).toBe(200)
    })

    it.each([
        ['an invalid refresh token', { refreshToken: 'garbage' }],
        ['no refresh token', {}]
    ])('should respond 401 InvalidRefreshTokenError with %s', async (_label, body) => {
        const res = await request(app).post('/api/v1/auth/refresh').send(body)

        expect(res.status).toBe(401)
        expect(res.body.error).toBe('InvalidRefreshTokenError')
    })

    it('should respond 401 when an access token is sent to /refresh', async () => {
        const register = await request(app).post('/api/v1/auth/register').send(registerBody)

        const res = await request(app)
            .post('/api/v1/auth/refresh')
            .send({ refreshToken: register.body.token })

        expect(res.status).toBe(401)
        expect(res.body.error).toBe('InvalidRefreshTokenError')
    })

    it('should respond 401 when a refresh token is used as Bearer on a protected route', async () => {
        const register = await request(app).post('/api/v1/auth/register').send(registerBody)

        const res = await request(app)
            .get('/protected')
            .set('Authorization', `Bearer ${register.body.refreshToken}`)

        expect(res.status).toBe(401)
    })

    it.each([
        ['empty', { password: '' }, 'PasswordRequiredError'],
        ['missing', { password: undefined }, 'PasswordRequiredError'],
        ['shorter than 8 characters', { password: '1234567' }, 'WeakPasswordError']
    ])('should respond 400 when the password is %s', async (_label, override, errorName) => {
        const res = await request(app)
            .post('/api/v1/auth/register')
            .send({ ...registerBody, ...override })

        expect(res.status).toBe(400)
        expect(res.body.error).toBe(errorName)
    })

    it('should respond 400 DuplicatedEmailError when the email exists with different casing', async () => {
        await request(app).post('/api/v1/auth/register').send(registerBody)

        const res = await request(app)
            .post('/api/v1/auth/register')
            .send({ ...registerBody, email: 'JUAN@X.com' })

        expect(res.status).toBe(400)
        expect(res.body.error).toBe('DuplicatedEmailError')
    })
})
