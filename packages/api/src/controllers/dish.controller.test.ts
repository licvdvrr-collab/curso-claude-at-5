import { describe, it, expect, beforeEach } from 'vitest'
import express from 'express'
import request from 'supertest'
import { DishController } from './dish.controller.js'
import { DishService } from '@services/dish.service.js'
import { MockDishRepository } from '@repositories/mocks/MockDishRepository.js'
import { errorHandler } from '@shared/infrastructure/http/errorHandler.js'

// Monta las mismas rutas que dish.routes.ts y dish.public.routes.ts, pero sin
// los middlewares authenticate/authorize (dependen de la base de datos y se
// prueban aparte) y con un repositorio en memoria.
function buildApp() {
    const repo = new MockDishRepository()
    const controller = new DishController(new DishService(repo))

    const app = express()
    app.use(express.json())

    const base = '/api/v1/restaurants/:restaurantId/dishes'
    app.post(base, controller.create)
    app.get(base, controller.getAll)
    app.get(`${base}/:id`, controller.getById)
    app.put(`${base}/:id`, controller.update)
    app.delete(`${base}/:id`, controller.delete)
    app.get('/api/v1/public/restaurants/:restaurantId/dishes', controller.getPublic)

    app.use(errorHandler)
    return { app, repo }
}

const restaurantId = 'r1'
const base = `/api/v1/restaurants/${restaurantId}/dishes`

const validBody = {
    name: 'Gazpacho',
    description: 'Frío y ligero',
    price: 7,
    category: 'entrante',
    available: true,
    ingredients: [{ ingredientId: 'i1', quantity: 0.5 }]
}

describe('DishController (HTTP CRUD)', () => {
    let app: express.Express

    beforeEach(() => {
        ({ app } = buildApp())
    })

    describe('POST /restaurants/:restaurantId/dishes', () => {
        it('should return 201 with the created dish', async () => {
            const res = await request(app).post(base).send(validBody)

            expect(res.status).toBe(201)
            expect(res.body.id).toBeDefined()
            expect(res.body).toMatchObject({
                name: 'Gazpacho',
                description: 'Frío y ligero',
                price: 7,
                category: 'entrante',
                available: true,
                restaurantId: 'r1',
                ingredients: [{ ingredientId: 'i1', quantity: 0.5 }]
            })
        })

        it('should take restaurantId from the URL, not from the body', async () => {
            const res = await request(app).post(base).send({ ...validBody, restaurantId: 'otro' })

            expect(res.status).toBe(201)
            expect(res.body.restaurantId).toBe('r1')
        })

        it('should default available to true when omitted', async () => {
            const { available: _omit, ...body } = validBody
            const res = await request(app).post(base).send(body)

            expect(res.status).toBe(201)
            expect(res.body.available).toBe(true)
        })

        it('should default description to null when omitted', async () => {
            const { description: _omit, ...body } = validBody
            const res = await request(app).post(base).send(body)

            expect(res.status).toBe(201)
            expect(res.body.description).toBeNull()
        })

        it('should return 400 DishNameRequiredError for empty name', async () => {
            const res = await request(app).post(base).send({ ...validBody, name: '' })

            expect(res.status).toBe(400)
            expect(res.body).toEqual({ error: 'DishNameRequiredError', message: 'Dish name is required' })
        })

        it('should return 400 InvalidPriceError for non-positive price', async () => {
            const res = await request(app).post(base).send({ ...validBody, price: 0 })

            expect(res.status).toBe(400)
            expect(res.body.error).toBe('InvalidPriceError')
        })

        it('should return 400 InvalidCategoryError for unknown category', async () => {
            const res = await request(app).post(base).send({ ...validBody, category: 'sopa' })

            expect(res.status).toBe(400)
            expect(res.body.error).toBe('InvalidCategoryError')
        })

        it('should not store the dish when validation fails', async () => {
            await request(app).post(base).send({ ...validBody, price: -1 })

            const res = await request(app).get(base)
            expect(res.body).toEqual([])
        })
    })

    describe('GET /restaurants/:restaurantId/dishes', () => {
        it('should return an empty array when the restaurant has no dishes', async () => {
            const res = await request(app).get(base)

            expect(res.status).toBe(200)
            expect(res.body).toEqual([])
        })

        it('should return the dishes of the restaurant only', async () => {
            await request(app).post(base).send(validBody)
            await request(app).post(base).send({ ...validBody, name: 'Sopa' })
            await request(app)
                .post('/api/v1/restaurants/r2/dishes')
                .send(validBody)

            const res = await request(app).get(base)

            expect(res.status).toBe(200)
            expect(res.body).toHaveLength(2)
            expect(res.body.every((d: { restaurantId: string }) => d.restaurantId === 'r1')).toBe(true)
        })

        it('should include unavailable dishes for staff', async () => {
            await request(app).post(base).send({ ...validBody, available: false })

            const res = await request(app).get(base)

            expect(res.body).toHaveLength(1)
            expect(res.body[0].available).toBe(false)
        })
    })

    describe('GET /restaurants/:restaurantId/dishes/:id', () => {
        it('should return 200 with the dish', async () => {
            const created = await request(app).post(base).send(validBody)

            const res = await request(app).get(`${base}/${created.body.id}`)

            expect(res.status).toBe(200)
            expect(res.body.id).toBe(created.body.id)
            expect(res.body.name).toBe('Gazpacho')
        })

        it('should return 404 DishNotFoundError for unknown id', async () => {
            const res = await request(app).get(`${base}/no-existe`)

            expect(res.status).toBe(404)
            expect(res.body).toEqual({ error: 'DishNotFoundError', message: 'Dish not found' })
        })
    })

    describe('PUT /restaurants/:restaurantId/dishes/:id', () => {
        it('should return 200 with the updated dish', async () => {
            const created = await request(app).post(base).send(validBody)

            const res = await request(app)
                .put(`${base}/${created.body.id}`)
                .send({ ...validBody, name: 'Salmorejo', price: 8 })

            expect(res.status).toBe(200)
            expect(res.body.id).toBe(created.body.id)
            expect(res.body.name).toBe('Salmorejo')
            expect(res.body.price).toBe(8)
            expect(res.body.restaurantId).toBe('r1')
        })

        it('should persist the update', async () => {
            const created = await request(app).post(base).send(validBody)

            await request(app)
                .put(`${base}/${created.body.id}`)
                .send({ ...validBody, available: false })

            const res = await request(app).get(`${base}/${created.body.id}`)
            expect(res.body.available).toBe(false)
        })

        it('should return 404 DishNotFoundError for unknown id', async () => {
            const res = await request(app).put(`${base}/no-existe`).send(validBody)

            expect(res.status).toBe(404)
            expect(res.body.error).toBe('DishNotFoundError')
        })

        it('should return 400 when the new price is invalid', async () => {
            const created = await request(app).post(base).send(validBody)

            const res = await request(app)
                .put(`${base}/${created.body.id}`)
                .send({ ...validBody, price: 0 })

            expect(res.status).toBe(400)
            expect(res.body.error).toBe('InvalidPriceError')
        })
    })

    describe('DELETE /restaurants/:restaurantId/dishes/:id', () => {
        it('should return 204 with no body', async () => {
            const created = await request(app).post(base).send(validBody)

            const res = await request(app).delete(`${base}/${created.body.id}`)

            expect(res.status).toBe(204)
            expect(res.text).toBe('')
        })

        it('should remove the dish so later GETs return 404', async () => {
            const created = await request(app).post(base).send(validBody)

            await request(app).delete(`${base}/${created.body.id}`)

            const res = await request(app).get(`${base}/${created.body.id}`)
            expect(res.status).toBe(404)
        })

        it('should return 404 DishNotFoundError for unknown id', async () => {
            const res = await request(app).delete(`${base}/no-existe`)

            expect(res.status).toBe(404)
            expect(res.body.error).toBe('DishNotFoundError')
        })
    })

    describe('GET /api/v1/public/restaurants/:restaurantId/dishes', () => {
        it('should return only the available dishes', async () => {
            await request(app).post(base).send(validBody)
            await request(app).post(base).send({ ...validBody, name: 'Sopa de ajo', available: false })

            const res = await request(app).get(`/api/v1/public/restaurants/${restaurantId}/dishes`)

            expect(res.status).toBe(200)
            expect(res.body).toHaveLength(1)
            expect(res.body[0].name).toBe('Gazpacho')
        })
    })
})
