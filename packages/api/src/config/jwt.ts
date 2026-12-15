export const JWT_SECRET: string = process.env.JWT_SECRET || 'super-secret-resttek-key'
export const JWT_EXPIRES_IN_SECONDS = 3600

export const JWT_REFRESH_SECRET: string = process.env.JWT_REFRESH_SECRET || 'super-secret-resttek-refresh-key'
export const JWT_REFRESH_EXPIRES_IN_SECONDS = 7 * 24 * 3600
