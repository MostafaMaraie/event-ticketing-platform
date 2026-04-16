import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    Index,
} from 'typeorm';

@Entity('audit_logs')
export class AuditLog {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Index()
    @Column({ type: 'varchar', length: 100 })
    action: string;

    @Index()
    @Column({ type: 'varchar', length: 100, name: 'entity_type' })
    entityType: string;

    @Index()
    @Column({ type: 'uuid', name: 'entity_id', nullable: true })
    entityId: string | null;

    @Index()
    @Column({ type: 'uuid', name: 'user_id', nullable: true })
    userId: string | null;

    @Column({ type: 'jsonb', nullable: true })
    metadata: Record<string, unknown> | null;

    @Column({ type: 'varchar', name: 'ip_address', nullable: true })
    ipAddress: string | null;

    @Index()
    @CreateDateColumn({ name: 'created_at' })
    createdAt: Date;
}
