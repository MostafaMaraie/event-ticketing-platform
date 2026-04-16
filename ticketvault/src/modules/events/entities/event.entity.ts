import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    ManyToOne,
    JoinColumn,
    Index,
} from 'typeorm';
import { Venue } from '../../venues/entities/venue.entity';
import { EventStatus, EventCategory } from '../../../common/enums';

@Entity('events')
export class Event {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'varchar', length: 255 })
    title: string;

    @Column({ type: 'text', nullable: true })
    description: string | null;

    @Index()
    @Column({ type: 'enum', enum: EventCategory })
    category: EventCategory;

    @Index()
    @Column({ type: 'uuid', name: 'venue_id' })
    venueId: string;

    @ManyToOne(() => Venue, { eager: false })
    @JoinColumn({ name: 'venue_id' })
    venue: Venue;

    @Index()
    @Column({ type: 'enum', enum: EventStatus, default: EventStatus.DRAFT })
    status: EventStatus;

    @Index()
    @Column({ type: 'timestamp', name: 'start_date' })
    startDate: Date;

    @Column({ type: 'timestamp', name: 'end_date' })
    endDate: Date;

    @Column({ type: 'varchar', length: 500, name: 'image_url', nullable: true })
    imageUrl: string | null;

    @CreateDateColumn({ name: 'created_at' })
    createdAt: Date;

    @UpdateDateColumn({ name: 'updated_at' })
    updatedAt: Date;
}
