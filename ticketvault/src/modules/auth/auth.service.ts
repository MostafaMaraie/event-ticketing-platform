import {
    Injectable,
    UnauthorizedException,
    ConflictException,
    BadRequestException,
    ForbiddenException,
    Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';

import { User } from '../users/entities/user.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

@Injectable()
export class AuthService {
    private readonly logger = new Logger(AuthService.name);
    private readonly BCRYPT_ROUNDS = 12;

    constructor(
        @InjectRepository(User)
        private readonly userRepo: Repository<User>,
        @InjectRepository(RefreshToken)
        private readonly refreshTokenRepo: Repository<RefreshToken>,
        private readonly jwtService: JwtService,
        private readonly config: ConfigService,
    ) { }

    async register(dto: RegisterDto) {
        const existing = await this.userRepo.findOne({ where: { email: dto.email } });
        if (existing) {
            throw new ConflictException('Email already registered');
        }

        const passwordHash = await bcrypt.hash(dto.password, this.BCRYPT_ROUNDS);
        const verifyToken = crypto.randomBytes(32).toString('hex');
        const autoVerify = this.config.get<string>('NODE_ENV') !== 'production';

        const user = this.userRepo.create({
            email: dto.email,
            passwordHash,
            firstName: dto.firstName,
            lastName: dto.lastName,
            verifyToken: autoVerify ? null : verifyToken,
            isVerified: autoVerify,
        });
        await this.userRepo.save(user);

        // TODO: Enqueue email verification job via BullMQ
        this.logger.log(`Verification token for ${dto.email}: ${verifyToken}`);

        return {
            message: autoVerify
                ? 'Registration successful. Your account is ready to use.'
                : 'Registration successful. Please check your email to verify your account.',
        };
    }

    async login(dto: LoginDto) {
        const user = await this.userRepo.findOne({ where: { email: dto.email } });
        if (!user) {
            throw new UnauthorizedException('Invalid credentials');
        }

        const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
        if (!passwordValid) {
            throw new UnauthorizedException('Invalid credentials');
        }

        if (!user.isVerified) {
            throw new ForbiddenException('Please verify your email before logging in');
        }

        if (!user.isActive) {
            throw new ForbiddenException('Account has been deactivated');
        }

        const tokens = await this.generateTokens(user);
        return tokens;
    }

    /**
     * Refresh token format: `tokenId.secretPart`
     * DB stores: { id: tokenId, secretHash: bcrypt(secretPart), familyId, userId }
     * Lookup: parse tokenId → find by PK → bcrypt.compare secretPart
     */
    async refresh(dto: RefreshTokenDto) {
        const { tokenId, secret } = this.parseRefreshToken(dto.refreshToken);

        const storedToken = await this.refreshTokenRepo.findOne({ where: { id: tokenId } });
        if (!storedToken) {
            throw new UnauthorizedException('Invalid refresh token');
        }

        // Token reuse detection: if this token was already revoked, revoke entire family
        if (storedToken.isRevoked) {
            this.logger.warn(`Refresh token reuse detected for family ${storedToken.familyId}`);
            await this.revokeFamily(storedToken.familyId);
            throw new UnauthorizedException('Session compromised. Please re-login.');
        }

        // Check expiration
        if (storedToken.expiresAt < new Date()) {
            throw new UnauthorizedException('Refresh token expired');
        }

        // Verify the secret
        const secretValid = await bcrypt.compare(secret, storedToken.secretHash);
        if (!secretValid) {
            throw new UnauthorizedException('Invalid refresh token');
        }

        // Revoke old token
        storedToken.isRevoked = true;
        await this.refreshTokenRepo.save(storedToken);

        // Load user
        const user = await this.userRepo.findOne({ where: { id: storedToken.userId } });
        if (!user || !user.isActive) {
            throw new UnauthorizedException('User not found or deactivated');
        }

        // Issue new tokens in the same family
        const tokens = await this.generateTokens(user, storedToken.familyId);
        return tokens;
    }

    async logout(dto: RefreshTokenDto) {
        const { tokenId, secret } = this.parseRefreshToken(dto.refreshToken);
        const storedToken = await this.refreshTokenRepo.findOne({ where: { id: tokenId } });

        if (storedToken && !storedToken.isRevoked) {
            const secretValid = await bcrypt.compare(secret, storedToken.secretHash);
            if (secretValid) {
                storedToken.isRevoked = true;
                await this.refreshTokenRepo.save(storedToken);
            }
        }

        return { message: 'Logged out successfully' };
    }

    async verifyEmail(dto: VerifyEmailDto) {
        const user = await this.userRepo.findOne({ where: { verifyToken: dto.token } });
        if (!user) {
            throw new BadRequestException('Invalid or expired verification token');
        }

        user.isVerified = true;
        user.verifyToken = null;
        await this.userRepo.save(user);

        return { message: 'Email verified successfully' };
    }

    async forgotPassword(dto: ForgotPasswordDto) {
        const user = await this.userRepo.findOne({ where: { email: dto.email } });

        // Always return success to prevent email enumeration
        if (user) {
            const resetToken = crypto.randomBytes(32).toString('hex');
            const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');

            user.resetToken = resetTokenHash;
            user.resetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
            await this.userRepo.save(user);

            // TODO: Enqueue password reset email job
            this.logger.log(`Reset token for ${dto.email}: ${resetToken}`);
        }

        return { message: 'If that email exists, a password reset link has been sent.' };
    }

    async resetPassword(dto: ResetPasswordDto) {
        const tokenHash = crypto.createHash('sha256').update(dto.token).digest('hex');

        const user = await this.userRepo
            .createQueryBuilder('user')
            .where('user.resetToken = :tokenHash', { tokenHash })
            .andWhere('user.resetExpires > :now', { now: new Date() })
            .getOne();

        if (!user) {
            throw new BadRequestException('Invalid or expired reset token');
        }

        user.passwordHash = await bcrypt.hash(dto.newPassword, this.BCRYPT_ROUNDS);
        user.resetToken = null;
        user.resetExpires = null;
        await this.userRepo.save(user);

        // Revoke all refresh tokens for this user (force re-login everywhere)
        await this.refreshTokenRepo.update({ userId: user.id }, { isRevoked: true });

        return { message: 'Password reset successful. Please log in with your new password.' };
    }

    async getProfile(userId: string) {
        const user = await this.userRepo.findOne({ where: { id: userId } });
        if (!user) {
            throw new UnauthorizedException('User not found');
        }
        // Return safe fields only
        const { passwordHash, verifyToken, resetToken, resetExpires, ...profile } = user;
        return profile;
    }

    // ─── Private helpers ───────────────────────────────────────────────

    private async generateTokens(user: User, familyId?: string) {
        const payload = { sub: user.id, email: user.email, role: user.role };

        const accessToken = this.jwtService.sign(payload, {
            secret: this.config.get('jwt.accessSecret'),
            expiresIn: this.config.get('jwt.accessExpiry'),
        });

        // Create refresh token: tokenId.secretPart
        const secret = crypto.randomBytes(48).toString('hex');
        const secretHash = await bcrypt.hash(secret, this.BCRYPT_ROUNDS);

        const refreshTokenEntity = this.refreshTokenRepo.create({
            userId: user.id,
            secretHash,
            familyId: familyId || uuidv4(),
            isRevoked: false,
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
        });
        const savedToken = await this.refreshTokenRepo.save(refreshTokenEntity);

        const refreshToken = `${savedToken.id}.${secret}`;

        return {
            accessToken,
            refreshToken,
            expiresIn: 900, // 15 minutes in seconds
        };
    }

    private parseRefreshToken(raw: string): { tokenId: string; secret: string } {
        const dotIndex = raw.indexOf('.');
        if (dotIndex === -1) {
            throw new UnauthorizedException('Malformed refresh token');
        }
        return {
            tokenId: raw.substring(0, dotIndex),
            secret: raw.substring(dotIndex + 1),
        };
    }

    private async revokeFamily(familyId: string) {
        await this.refreshTokenRepo.update({ familyId }, { isRevoked: true });
    }
}
