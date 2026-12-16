import { describe, it, expect, afterEach, vi } from 'vitest'
import express from 'express'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import { authenticate, authorize, ensureBody } from '@shared/infrastructure/http/middlewares.js'
import type { AuthRequest } from '@shared/infrastructure/http/middlewares.js'
import { BcryptAuthService } from '@employee/infrastructure/BcryptAuthService.js'

function buildApp() {
    const app = express()
    app.get('/protected', authenticate, (req: AuthRequest, res) => {
        res.status(200).json({ user: req.user })
    })
    app.get('/admin', authenticate, authorize(['admin']), (_req, res) => {
        res.status(200).json({ ok: true })
    })
    return app
}

const authService = new BcryptAuthService()
const clientPayload = { id: 'u1', role: 'cliente', restaurantId: null }

describe('authenticate middleware', () => {
    afterEach(() => {
        vi.useRealTimers()
    })

    it('should respond 401 when there is no Authorization header', async () => {
        const res = await request(buildApp()).get('/protected')

        expect(res.status).toBe(401)
        expect(res.body).toEqual({ error: 'Unauthorized: No token provided' })
    })

    it('should respond 401 when the token is malformed', async () => {
        const res = await request(buildApp())
            .get('/protected')
            .set('Authorization', 'Bearer not-a-jwt')

        expect(res.status).toBe(401)
        expect(res.body).toEqual({ error: 'Unauthorized: Invalid token' })
    })

    it('should respond 401 when the signature is invalid', async () => {
        const token = jwt.sign(clientPayload, 'another-secret', { expiresIn: 3600 })

        const res = await request(buildApp())
            .get('/protected')
            .set('Authorization', `Bearer ${token}`)

        expect(res.status).toBe(401)
        expect(res.body).toEqual({ error: 'Unauthorized: Invalid token' })
    })

    it('should respond 401 with a specific message when the token has expired', async () => {
        vi.useFakeTimers({ toFake: ['Date'] })
        const token = authService.generateToken(clientPayload)
        vi.advanceTimersByTime(3601 * 1000)

        const res = await request(buildApp())
            .get('/protected')
            .set('Authorization', `Bearer ${token}`)

        expect(res.status).toBe(401)
        expect(res.body).toEqual({ error: 'Unauthorized: Token expired' })
    })

    it('should respond 401 when a refresh token is used as Bearer', async () => {
        const refreshToken = authService.generateRefreshToken({ id: 'u1' })

        const res = await request(buildApp())
            .get('/protected')
            .set('Authorization', `Bearer ${refreshToken}`)

        expect(res.status).toBe(401)
        expect(res.body).toEqual({ error: 'Unauthorized: Invalid token' })
    })

    it('should populate req.user with the token payload when the token is valid', async () => {
        const token = authService.generateToken(clientPayload)

        const res = await request(buildApp())
            .get('/protected')
            .set('Authorization', `Bearer ${token}`)

        expect(res.status).toBe(200)
        expect(res.body.user).toMatchObject(clientPayload)
    })
})

describe('authorize middleware', () => {
    it('should respond 403 when the role is not allowed', async () => {
        const token = authService.generateToken(clientPayload)

        const res = await request(buildApp())
            .get('/admin')
            .set('Authorization', `Bearer ${token}`)

        expect(res.status).toBe(403)
        expect(res.body).toEqual({ error: 'Forbidden: Insufficient permissions' })
    })

    it('should call next when the role is allowed', async () => {
        const token = authService.generateToken({ id: 'a1', role: 'admin', restaurantId: null })

        const res = await request(buildApp())
            .get('/admin')
            .set('Authorization', `Bearer ${token}`)

        expect(res.status).toBe(200)
        expect(res.body).toEqual({ ok: true })
    })
})

describe('ensureBody middleware', () => {
    const buildBodyApp = () => {
        const app = express()
        app.use(express.json())
        app.use(ensureBody)
        app.post('/echo', (req, res) => {
            const { name } = req.body
            res.status(200).json({ body: req.body, name: name ?? null })
        })
        return app
    }

    it('should default req.body to an empty object when the request has no body', async () => {
        const res = await request(buildBodyApp()).post('/echo')

        expect(res.status).toBe(200)
        expect(res.body).toEqual({ body: {}, name: null })
    })

    it('should keep the parsed JSON body when one is sent', async () => {
        const res = await request(buildBodyApp()).post('/echo').send({ name: 'Paella' })

        expect(res.status).toBe(200)
        expect(res.body).toEqual({ body: { name: 'Paella' }, name: 'Paella' })
    })
})
