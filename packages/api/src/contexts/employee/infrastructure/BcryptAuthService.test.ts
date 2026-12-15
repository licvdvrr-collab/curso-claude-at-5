import { describe, it, expect } from 'vitest'
import jwt from 'jsonwebtoken'
import { BcryptAuthService } from '@employee/infrastructure/BcryptAuthService.js'
import { JWT_SECRET } from '@config/jwt.js'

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
})
