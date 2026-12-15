import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import type { IAuthService } from '@employee/domain/IAuthService.js'
import {
    JWT_SECRET,
    JWT_EXPIRES_IN_SECONDS,
    JWT_REFRESH_SECRET,
    JWT_REFRESH_EXPIRES_IN_SECONDS
} from '@config/jwt.js'

const SALT_ROUNDS = 10

export class BcryptAuthService implements IAuthService {
    readonly accessTokenExpiresInSeconds = JWT_EXPIRES_IN_SECONDS

    async hashPassword(password: string): Promise<string> {
        return bcrypt.hash(password, SALT_ROUNDS)
    }

    async comparePasswords(provided: string, stored: string): Promise<boolean> {
        return bcrypt.compare(provided, stored)
    }

    generateToken(payload: any): string {
        return jwt.sign(payload, JWT_SECRET, { expiresIn: this.accessTokenExpiresInSeconds })
    }

    generateRefreshToken(payload: { id: string }): string {
        return jwt.sign({ id: payload.id }, JWT_REFRESH_SECRET, { expiresIn: JWT_REFRESH_EXPIRES_IN_SECONDS })
    }

    verifyRefreshToken(token: string): { id: string } | null {
        try {
            const decoded = jwt.verify(token, JWT_REFRESH_SECRET)
            if (typeof decoded !== 'object' || typeof decoded.id !== 'string') {
                return null
            }
            return { id: decoded.id }
        } catch {
            return null
        }
    }
}
