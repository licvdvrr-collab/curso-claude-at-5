import { describe, it, expect } from 'vitest'
import express from 'express'
import request from 'supertest'
import { ensureBody } from '@shared/infrastructure/http/middlewares.js'

const buildApp = () => {
    const app = express()
    app.use(express.json())
    app.use(ensureBody)
    app.post('/echo', (req, res) => {
        const { name } = req.body
        res.status(200).json({ body: req.body, name: name ?? null })
    })
    return app
}

describe('ensureBody middleware', () => {
    it('should default req.body to an empty object when the request has no body', async () => {
        const res = await request(buildApp()).post('/echo')

        expect(res.status).toBe(200)
        expect(res.body).toEqual({ body: {}, name: null })
    })

    it('should keep the parsed JSON body when one is sent', async () => {
        const res = await request(buildApp()).post('/echo').send({ name: 'Paella' })

        expect(res.status).toBe(200)
        expect(res.body).toEqual({ body: { name: 'Paella' }, name: 'Paella' })
    })
})
