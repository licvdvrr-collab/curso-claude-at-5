import type { IEmployeeRepository } from '@employee/domain/IEmployeeRepository.js'
import type { IAuthService } from '@employee/domain/IAuthService.js'
import type { LoginResponse } from '@employee/application/LoginUseCase.js'
import { InvalidRefreshTokenError } from '@errors/DomainErrors.js'

export interface RefreshTokenDTO {
    refreshToken: string
}

export type RefreshTokenResponse = LoginResponse

export class RefreshTokenUseCase {
    constructor(
        private readonly employeeRepository: IEmployeeRepository,
        private readonly authService: IAuthService
    ) {}

    async execute(dto: RefreshTokenDTO): Promise<RefreshTokenResponse> {
        const payload = dto.refreshToken ? this.authService.verifyRefreshToken(dto.refreshToken) : null
        if (!payload) {
            throw new InvalidRefreshTokenError()
        }

        // Se relee al usuario para que el nuevo token refleje su rol actual
        // y para rechazar la renovación si el usuario ya no existe.
        const employee = await this.employeeRepository.findById(payload.id)
        if (!employee) {
            throw new InvalidRefreshTokenError()
        }

        const token = this.authService.generateToken({
            id: employee.id,
            role: employee.role,
            restaurantId: employee.restaurantId
        })
        const refreshToken = this.authService.generateRefreshToken({ id: employee.id })

        return {
            token,
            refreshToken,
            expiresIn: this.authService.accessTokenExpiresInSeconds,
            employee: {
                id: employee.id,
                firstName: employee.firstName,
                lastName: employee.lastName,
                email: employee.email,
                role: employee.role,
                restaurantId: employee.restaurantId
            }
        }
    }
}
