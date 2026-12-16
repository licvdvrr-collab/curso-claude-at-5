import { describe, it, expect, vi, beforeEach } from 'vitest'
import { RegisterClientUseCase } from '@employee/application/RegisterClientUseCase.js'
import type { IEmployeeRepository } from '@employee/domain/IEmployeeRepository.js'
import type { IAuthService } from '@employee/domain/IAuthService.js'
import { DuplicatedEmailError, InvalidEmailError, PasswordRequiredError, WeakPasswordError } from '@errors/DomainErrors.js'

describe('RegisterClientUseCase', () => {
    let mockEmployeeRepo: Partial<IEmployeeRepository>
    let mockAuthService: Partial<IAuthService>
    let useCase: RegisterClientUseCase

    beforeEach(() => {
        mockEmployeeRepo = {
            findByEmail: vi.fn(),
            save: vi.fn()
        }
        mockAuthService = {
            hashPassword: vi.fn().mockResolvedValue('hashedPassword'),
            generateToken: vi.fn().mockReturnValue('mockToken'),
            accessTokenExpiresInSeconds: 3600,
            generateRefreshToken: vi.fn().mockReturnValue('mockRefreshToken')
        }
        useCase = new RegisterClientUseCase(
            mockEmployeeRepo as IEmployeeRepository,
            mockAuthService as IAuthService
        )
    })

    it('should register a new client and return token + employee data', async () => {
        vi.mocked(mockEmployeeRepo.findByEmail!).mockResolvedValue(null)

        const result = await useCase.execute({
            firstName: 'John',
            lastName: 'Doe',
            email: 'john@example.com',
            password: 'password123'
        })

        expect(result.token).toBe('mockToken')
        expect(result.expiresIn).toBe(3600)
        expect(result.refreshToken).toBe('mockRefreshToken')
        expect(mockAuthService.generateRefreshToken).toHaveBeenCalledWith({ id: result.employee.id })
        expect(result.employee).toMatchObject({
            firstName: 'John',
            lastName: 'Doe',
            email: 'john@example.com',
            role: 'cliente',
            restaurantId: null
        })
        expect(mockEmployeeRepo.save).toHaveBeenCalledOnce()
    })

    it('should throw DuplicatedEmailError when email already exists', async () => {
        vi.mocked(mockEmployeeRepo.findByEmail!).mockResolvedValue({
            id: 'existing-id',
            firstName: 'Existing',
            lastName: 'User',
            email: 'john@example.com',
            passwordHash: 'hash',
            role: 'cliente',
            restaurantId: null
        } as any)

        await expect(useCase.execute({
            firstName: 'John',
            lastName: 'Doe',
            email: 'john@example.com',
            password: 'password123'
        })).rejects.toThrow(DuplicatedEmailError)

        expect(mockEmployeeRepo.save).not.toHaveBeenCalled()
    })

    describe('email normalization', () => {
        it('should trim and lowercase the email before looking it up and saving it', async () => {
            vi.mocked(mockEmployeeRepo.findByEmail!).mockResolvedValue(null)

            const result = await useCase.execute({
                firstName: 'Juan',
                lastName: 'Pérez',
                email: '  Juan@X.com ',
                password: 'password123'
            })

            expect(mockEmployeeRepo.findByEmail).toHaveBeenCalledWith('juan@x.com')
            const saved = vi.mocked(mockEmployeeRepo.save!).mock.calls[0]![0]
            expect(saved.email).toBe('juan@x.com')
            expect(result.employee.email).toBe('juan@x.com')
        })

        it('should throw InvalidEmailError (not a TypeError) when email is missing', async () => {
            vi.mocked(mockEmployeeRepo.findByEmail!).mockResolvedValue(null)

            await expect(useCase.execute({
                firstName: 'Juan',
                lastName: 'Pérez',
                email: undefined as any,
                password: 'password123'
            })).rejects.toThrow(InvalidEmailError)
        })
    })

    describe('password validation', () => {
        const baseDto = { firstName: 'John', lastName: 'Doe', email: 'john@example.com' }

        beforeEach(() => {
            vi.mocked(mockEmployeeRepo.findByEmail!).mockResolvedValue(null)
        })

        it.each([
            ['empty', ''],
            ['undefined', undefined]
        ])('should throw PasswordRequiredError when password is %s', async (_label, password) => {
            await expect(useCase.execute({ ...baseDto, password: password as any }))
                .rejects.toThrow(PasswordRequiredError)

            expect(mockAuthService.hashPassword).not.toHaveBeenCalled()
            expect(mockEmployeeRepo.save).not.toHaveBeenCalled()
        })

        it('should throw WeakPasswordError when password has fewer than 8 characters', async () => {
            await expect(useCase.execute({ ...baseDto, password: '1234567' }))
                .rejects.toThrow(WeakPasswordError)

            expect(mockAuthService.hashPassword).not.toHaveBeenCalled()
            expect(mockEmployeeRepo.save).not.toHaveBeenCalled()
        })

        it('should accept a password of exactly 8 characters', async () => {
            await useCase.execute({ ...baseDto, password: '12345678' })

            expect(mockAuthService.hashPassword).toHaveBeenCalledWith('12345678')
            expect(mockEmployeeRepo.save).toHaveBeenCalledOnce()
        })
    })
})
