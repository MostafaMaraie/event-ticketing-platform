import {
    Injectable,
    NotFoundException,
    ForbiddenException,
    Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { User } from './entities/user.entity';
import { RefreshToken } from '../auth/entities/refresh-token.entity';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { AdminUpdateUserDto } from './dto/admin-update-user.dto';
import { QueryUsersDto } from './dto/query-users.dto';
import { PaginatedResult, paginate } from '../../common/interfaces/paginated-result.interface';

@Injectable()
export class UsersService {
    private readonly logger = new Logger(UsersService.name);

    constructor(
        @InjectRepository(User)
        private readonly userRepo: Repository<User>,
        @InjectRepository(RefreshToken)
        private readonly refreshTokenRepo: Repository<RefreshToken>,
    ) { }

    // ─── Self-service ──────────────────────────────────────────────────

    async findById(id: string): Promise<User> {
        const user = await this.userRepo.findOne({ where: { id } });
        if (!user) {
            throw new NotFoundException('User not found');
        }
        return user;
    }

    async updateProfile(userId: string, dto: UpdateProfileDto): Promise<User> {
        const user = await this.findById(userId);
        Object.assign(user, dto);
        return this.userRepo.save(user);
    }

    // ─── Admin operations ─────────────────────────────────────────────

    async findAll(query: QueryUsersDto): Promise<PaginatedResult<User>> {
        const { page, limit, search, role, isActive, isVerified } = query;
        const qb = this.userRepo.createQueryBuilder('user');

        if (search) {
            qb.andWhere(
                '(user.email ILIKE :search OR user.firstName ILIKE :search OR user.lastName ILIKE :search)',
                { search: `%${search}%` },
            );
        }

        if (role !== undefined) {
            qb.andWhere('user.role = :role', { role });
        }

        if (isActive !== undefined) {
            qb.andWhere('user.isActive = :isActive', { isActive });
        }

        if (isVerified !== undefined) {
            qb.andWhere('user.isVerified = :isVerified', { isVerified });
        }

        qb.orderBy('user.createdAt', 'DESC');
        qb.skip((page - 1) * limit).take(limit);

        const [data, total] = await qb.getManyAndCount();
        return paginate(data, total, page, limit);
    }

    async adminFindOne(userId: string): Promise<User> {
        return this.findById(userId);
    }

    async adminUpdate(
        adminId: string,
        targetUserId: string,
        dto: AdminUpdateUserDto,
    ): Promise<User> {
        if (adminId === targetUserId) {
            // Prevent self-demotion
            if (dto.role !== undefined) {
                throw new ForbiddenException('Cannot change your own role');
            }
            // Prevent self-deactivation
            if (dto.isActive === false) {
                throw new ForbiddenException('Cannot deactivate your own account');
            }
        }

        const target = await this.findById(targetUserId);

        const wasActive = target.isActive;
        Object.assign(target, dto);
        const saved = await this.userRepo.save(target);

        // If user was deactivated, revoke all their refresh tokens
        if (wasActive && saved.isActive === false) {
            await this.revokeAllRefreshTokens(targetUserId);
            this.logger.log(`All refresh tokens revoked for deactivated user ${targetUserId}`);
        }

        return saved;
    }

    // ─── Helpers ───────────────────────────────────────────────────────

    private async revokeAllRefreshTokens(userId: string): Promise<void> {
        await this.refreshTokenRepo.update(
            { userId, isRevoked: false },
            { isRevoked: true },
        );
    }
}
