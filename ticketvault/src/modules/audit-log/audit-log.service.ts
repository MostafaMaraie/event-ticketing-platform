import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { AuditLog } from './entities/audit-log.entity';

export interface AuditLogEntry {
    action: string;
    entityType: string;
    entityId?: string;
    userId?: string;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
}

@Injectable()
export class AuditLogService {
    private readonly logger = new Logger(AuditLogService.name);

    constructor(
        @InjectRepository(AuditLog)
        private readonly auditLogRepo: Repository<AuditLog>,
    ) { }

    /**
     * Fire-and-forget audit log entry.
     * Errors are caught and logged — never blocks the calling code.
     */
    log(entry: AuditLogEntry): void {
        const record = this.auditLogRepo.create({
            action: entry.action,
            entityType: entry.entityType,
            entityId: entry.entityId ?? null,
            userId: entry.userId ?? null,
            metadata: entry.metadata ?? null,
            ipAddress: entry.ipAddress ?? null,
        });

        this.auditLogRepo.save(record).catch((err) => {
            this.logger.error(`Failed to write audit log: ${err.message}`, err.stack);
        });
    }

    async findByEntity(entityType: string, entityId: string): Promise<AuditLog[]> {
        return this.auditLogRepo.find({
            where: { entityType, entityId },
            order: { createdAt: 'DESC' },
        });
    }

    async findByUser(userId: string): Promise<AuditLog[]> {
        return this.auditLogRepo.find({
            where: { userId },
            order: { createdAt: 'DESC' },
            take: 100,
        });
    }
}
