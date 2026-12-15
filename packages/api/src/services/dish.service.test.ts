import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { DishService } from './dish.service.js'
import { MockDishRepository } from '@repositories/mocks/MockDishRepository.js'

describe('DishService (CRUD)', () => {
    let repo: MockDishRepository
    let service: DishService

    const validInput = {
        name: 'Paella',
        description: 'Paella valenciana',
        price: 14.5,
        category: 'principal',
        available: true,
        restaurantId: 'r1',
        ingredients: [{ ingredientId: 'i1', quantity: 0.2 }]
    }

    const validUpdate = {
        name: 'Paella mixta',
        description: 'Con marisco',
        price: 16,
        category: 'principal',
        available: true,
        ingredients: [{ ingredientId: 'i2', quantity: 0.3 }]
    }

    beforeEach(() => {
        repo = new MockDishRepository()
        service = new DishService(repo)
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    describe('create', () => {
        it('should create a dish with a generated id and timestamps', async () => {
            const dish = await service.create(validInput)

            expect(dish.id).toBeDefined()
            expect(dish.name).toBe('Paella')
            expect(dish.description).toBe('Paella valenciana')
            expect(dish.price).toBe(14.5)
            expect(dish.category).toBe('principal')
            expect(dish.available).toBe(true)
            expect(dish.restaurantId).toBe('r1')
            expect(dish.createdAt).toBe(dish.updatedAt)
            expect(new Date(dish.createdAt).toISOString()).toBe(dish.createdAt)
        })

        it('should persist the dish in the repository', async () => {
            const dish = await service.create(validInput)

            const stored = await repo.findById(dish.id)
            expect(stored).toEqual(dish)
        })

        it('should generate different ids for different dishes', async () => {
            const a = await service.create(validInput)
            const b = await service.create(validInput)
            expect(a.id).not.toBe(b.id)
        })

        it('should store the ingredients of the dish', async () => {
            const dish = await service.create(validInput)
            expect(dish.ingredients).toEqual([{ ingredientId: 'i1', quantity: 0.2 }])
        })

        it('should default ingredients to an empty list when none are given', async () => {
            const dish = await service.create({ ...validInput, ingredients: undefined as any })
            expect(dish.ingredients).toEqual([])
        })

        it('should normalize the category to lowercase', async () => {
            const dish = await service.create({ ...validInput, category: '  Postre ' })
            expect(dish.category).toBe('postre')
        })

        it('should store null description when description is null', async () => {
            const dish = await service.create({ ...validInput, description: null })
            expect(dish.description).toBeNull()
        })

        it('should throw DishNameRequiredError for empty name', async () => {
            await expect(service.create({ ...validInput, name: '' }))
                .rejects.toThrow('Dish name is required')
        })

        it('should throw DishNameRequiredError for blank name', async () => {
            await expect(service.create({ ...validInput, name: '   ' }))
                .rejects.toThrow('Dish name is required')
        })

        it('should throw InvalidPriceError for zero price', async () => {
            await expect(service.create({ ...validInput, price: 0 }))
                .rejects.toThrow('Price must be a positive number')
        })

        it('should throw InvalidPriceError for negative price', async () => {
            await expect(service.create({ ...validInput, price: -5 }))
                .rejects.toThrow('Price must be a positive number')
        })

        it('should throw RestaurantIdRequiredError for empty restaurantId', async () => {
            await expect(service.create({ ...validInput, restaurantId: '' }))
                .rejects.toThrow('Restaurant ID is required')
        })

        it('should throw InvalidCategoryError for unknown category', async () => {
            await expect(service.create({ ...validInput, category: 'sopa' }))
                .rejects.toThrow('Invalid category: sopa')
        })

        it('should throw for an ingredient without id', async () => {
            await expect(service.create({ ...validInput, ingredients: [{ ingredientId: '', quantity: 1 }] }))
                .rejects.toThrow('Ingredient ID is required')
        })

        it('should throw for an ingredient with non-positive quantity', async () => {
            await expect(service.create({ ...validInput, ingredients: [{ ingredientId: 'i1', quantity: 0 }] }))
                .rejects.toThrow('Ingredient quantity must be positive')
        })

        it('should not persist anything when validation fails', async () => {
            await expect(service.create({ ...validInput, price: 0 })).rejects.toThrow()
            const dishes = await repo.findByRestaurantId('r1')
            expect(dishes).toHaveLength(0)
        })
    })

    describe('findById', () => {
        it('should return the dish when it exists', async () => {
            const created = await service.create(validInput)

            const found = await service.findById(created.id)

            expect(found).toEqual(created)
        })

        it('should return null when the dish does not exist', async () => {
            expect(await service.findById('non-existent')).toBeNull()
        })
    })

    describe('findByRestaurantId', () => {
        it('should return only the dishes of the given restaurant', async () => {
            await service.create(validInput)
            await service.create({ ...validInput, name: 'Gazpacho' })
            await service.create({ ...validInput, restaurantId: 'r2' })

            const dishes = await service.findByRestaurantId('r1')

            expect(dishes).toHaveLength(2)
            expect(dishes.every(d => d.restaurantId === 'r1')).toBe(true)
        })

        it('should return an empty list when the restaurant has no dishes', async () => {
            expect(await service.findByRestaurantId('r-empty')).toEqual([])
        })
    })

    describe('update', () => {
        it('should update the editable fields of an existing dish', async () => {
            const created = await service.create(validInput)

            const updated = await service.update(created.id, validUpdate)

            expect(updated.name).toBe('Paella mixta')
            expect(updated.description).toBe('Con marisco')
            expect(updated.price).toBe(16)
            expect(updated.ingredients).toEqual([{ ingredientId: 'i2', quantity: 0.3 }])
        })

        it('should keep id, restaurantId and createdAt unchanged', async () => {
            const created = await service.create(validInput)

            const updated = await service.update(created.id, validUpdate)

            expect(updated.id).toBe(created.id)
            expect(updated.restaurantId).toBe(created.restaurantId)
            expect(updated.createdAt).toBe(created.createdAt)
        })

        it('should refresh updatedAt', async () => {
            vi.useFakeTimers()
            vi.setSystemTime(new Date('2026-01-01T10:00:00.000Z'))
            const created = await service.create(validInput)

            vi.setSystemTime(new Date('2026-01-02T10:00:00.000Z'))
            const updated = await service.update(created.id, validUpdate)

            expect(updated.updatedAt).toBe('2026-01-02T10:00:00.000Z')
            expect(updated.createdAt).toBe('2026-01-01T10:00:00.000Z')
        })

        it('should persist the update in the repository', async () => {
            const created = await service.create(validInput)

            await service.update(created.id, validUpdate)

            const stored = await repo.findById(created.id)
            expect(stored?.name).toBe('Paella mixta')
        })

        it('should allow switching a dish to unavailable', async () => {
            const created = await service.create(validInput)

            const updated = await service.update(created.id, { ...validUpdate, available: false })

            expect(updated.available).toBe(false)
        })

        it('should throw DishNotFoundError for non-existent id', async () => {
            await expect(service.update('non-existent', validUpdate))
                .rejects.toThrow('Dish not found')
        })

        it('should throw DishNameRequiredError when the new name is empty', async () => {
            const created = await service.create(validInput)

            await expect(service.update(created.id, { ...validUpdate, name: '' }))
                .rejects.toThrow('Dish name is required')
        })

        it('should throw InvalidPriceError when the new price is not positive', async () => {
            const created = await service.create(validInput)

            await expect(service.update(created.id, { ...validUpdate, price: 0 }))
                .rejects.toThrow('Price must be a positive number')
        })

        it('should throw InvalidCategoryError when the new category is unknown', async () => {
            const created = await service.create(validInput)

            await expect(service.update(created.id, { ...validUpdate, category: 'sopa' }))
                .rejects.toThrow('Invalid category')
        })

        it('should keep the stored dish unchanged when validation fails', async () => {
            const created = await service.create(validInput)

            await expect(service.update(created.id, { ...validUpdate, price: -1 })).rejects.toThrow()

            const stored = await repo.findById(created.id)
            expect(stored?.name).toBe('Paella')
            expect(stored?.price).toBe(14.5)
        })
    })

    describe('delete', () => {
        it('should delete an existing dish', async () => {
            const created = await service.create(validInput)

            await service.delete(created.id)

            expect(await repo.findById(created.id)).toBeNull()
        })

        it('should not affect other dishes of the same restaurant', async () => {
            const keep = await service.create({ ...validInput, name: 'Gazpacho' })
            const remove = await service.create(validInput)

            await service.delete(remove.id)

            expect(await service.findById(keep.id)).not.toBeNull()
            expect(await service.findByRestaurantId('r1')).toHaveLength(1)
        })

        it('should throw DishNotFoundError for non-existent id', async () => {
            await expect(service.delete('non-existent'))
                .rejects.toThrow('Dish not found')
        })

        it('should throw DishNotFoundError when deleting the same dish twice', async () => {
            const created = await service.create(validInput)
            await service.delete(created.id)

            await expect(service.delete(created.id)).rejects.toThrow('Dish not found')
        })
    })
})
