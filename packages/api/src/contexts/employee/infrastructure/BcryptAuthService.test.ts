import { describe, it, expect, afterEach, vi } from 'vitest'
import jwt from 'jsonwebtoken'
import { BcryptAuthService } from '@employee/infrastructure/BcryptAuthService.js'
import { JWT_SECRET, JWT_REFRESH_SECRET } from '@config/jwt.js'

describe('BcryptAuthService', () => {
    const authService = new BcryptAuthService()
    const payload = { id: 'u1', role: 'cliente', restaurantId: null }

    describe('generateToken', () => {
        it('should sign a token verifiable with the configured secret', () => {
            const token = authService.generateToken(payload)

            expect(() => jwt.verify(token, JWT_SECRET)).not.toThrow()
        })

        it('should expire one hour after being issued', () => {
            const decoded = jwt.verify(authService.generateToken(payload), JWT_SECRET) as jwt.JwtPayload

            expect(decoded.exp! - decoded.iat!).toBe(3600)
        })

        it('should include id, role and restaurantId in the payload', () => {
            const decoded = jwt.verify(authService.generateToken(payload), JWT_SECRET) as jwt.JwtPayload

            expect(decoded).toMatchObject(payload)
        })
    })

    it('should expose the access token lifetime in seconds', () => {
        expect(authService.accessTokenExpiresInSeconds).toBe(3600)
    })

    describe('refresh tokens', () => {
        afterEach(() => {
            vi.useRealTimers()
        })

        it('should verify a refresh token it generated and return only the id', () => {
            const refreshToken = authService.generateRefreshToken({ id: 'u1' })

            expect(authService.verifyRefreshToken(refreshToken)).toEqual({ id: 'u1' })
        })

        it('should expire the refresh token after 7 days', () => {
            const refreshToken = authService.generateRefreshToken({ id: 'u1' })
            const decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET) as jwt.JwtPayload

            expect(decoded.exp! - decoded.iat!).toBe(604800)
        })

        it('should sign refresh tokens with a secret different from the access token secret', () => {
            expect(JWT_REFRESH_SECRET).not.toBe(JWT_SECRET)
        })

        it('should return null for an access token', () => {
            const accessToken = authService.generateToken(payload)

            expect(authService.verifyRefreshToken(accessToken)).toBeNull()
        })

        it('should return null for an expired refresh token', () => {
            vi.useFakeTimers({ toFake: ['Date'] })
            const refreshToken = authService.generateRefreshToken({ id: 'u1' })
            vi.advanceTimersByTime((604800 + 1) * 1000)

            expect(authService.verifyRefreshToken(refreshToken)).toBeNull()
        })

        it('should return null for a garbage string', () => {
            expect(authService.verifyRefreshToken('garbage')).toBeNull()
        })
    })
})
