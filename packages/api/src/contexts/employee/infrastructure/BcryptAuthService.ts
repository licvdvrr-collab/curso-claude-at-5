import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import type { IAuthService } from '@employee/domain/IAuthService.js'
import { JWT_SECRET, JWT_EXPIRES_IN_SECONDS } from '@config/jwt.js'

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
}
