import { describe, it, expect, beforeEach, vi } from 'vitest'
import { MockEmployeeRepository, MockAuthService } from '@employee/application/mocks/MockDependencies.js'
import { RefreshTokenUseCase } from '@employee/application/RefreshTokenUseCase.js'
import { Employee } from '@employee/domain/Employee.js'
import { InvalidRefreshTokenError } from '@errors/DomainErrors.js'

function buildEmployee(role: string) {
    return Employee.create({
        id: 'u1',
        firstName: 'Juan',
        lastName: 'Pérez',
        email: 'juan@x.com',
        passwordHash: 'hashed_password123',
        role,
        restaurantId: null
    })
}

describe('RefreshTokenUseCase', () => {
    let employeeRepo: MockEmployeeRepository
    let authService: MockAuthService
    let useCase: RefreshTokenUseCase

    beforeEach(async () => {
        employeeRepo = new MockEmployeeRepository()
        authService = new MockAuthService()
        useCase = new RefreshTokenUseCase(employeeRepo, authService)
        await employeeRepo.save(buildEmployee('cliente'))
    })

    it('should return a new token pair and the employee for a valid refresh token', async () => {
        const result = await useCase.execute({ refreshToken: authService.generateRefreshToken({ id: 'u1' }) })

        expect(result).toEqual({
            token: 'fake-jwt-token-for-u1',
            refreshToken: 'fake-refresh-token-for-u1',
            expiresIn: 3600,
            employee: {
                id: 'u1',
                firstName: 'Juan',
                lastName: 'Pérez',
                email: 'juan@x.com',
                role: 'cliente',
                restaurantId: null
            }
        })
        expect(result).not.toHaveProperty('employee.passwordHash')
    })

    it('should sign the new access token with the current role stored in the database', async () => {
        const refreshToken = authService.generateRefreshToken({ id: 'u1' })
        await employeeRepo.save(buildEmployee('admin'))
        const generateToken = vi.spyOn(authService, 'generateToken')

        await useCase.execute({ refreshToken })

        expect(generateToken).toHaveBeenCalledWith({ id: 'u1', role: 'admin', restaurantId: null })
    })

    it.each([
        ['invalid', 'not-a-refresh-token'],
        ['missing', undefined]
    ])('should throw InvalidRefreshTokenError when the refresh token is %s', async (_label, refreshToken) => {
        await expect(useCase.execute({ refreshToken: refreshToken as any }))
            .rejects.toThrow(InvalidRefreshTokenError)
    })

    it('should throw InvalidRefreshTokenError when the user no longer exists', async () => {
        const refreshToken = authService.generateRefreshToken({ id: 'u1' })
        await employeeRepo.delete('u1')

        await expect(useCase.execute({ refreshToken })).rejects.toThrow(InvalidRefreshTokenError)
    })
})
