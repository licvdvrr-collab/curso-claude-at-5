export interface IAuthService {
    readonly accessTokenExpiresInSeconds: number
    hashPassword(password: string): Promise<string>
    comparePasswords(provided: string, stored: string): Promise<boolean>
    generateToken(payload: any): string
    generateRefreshToken(payload: { id: string }): string
    verifyRefreshToken(token: string): { id: string } | null
}
