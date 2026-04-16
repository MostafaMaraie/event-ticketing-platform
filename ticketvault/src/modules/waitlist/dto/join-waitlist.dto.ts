import { IsUUID, IsEnum, IsInt, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SeatTier } from '../../../common/enums';

export class JoinWaitlistDto {
    @ApiProperty({ description: 'Event to join the waitlist for' })
    @IsUUID()
    eventId: string;

    @ApiProperty({ enum: SeatTier, description: 'Desired seat tier' })
    @IsEnum(SeatTier)
    tier: SeatTier;

    @ApiPropertyOptional({ default: 1, minimum: 1, maximum: 6 })
    @IsInt()
    @Min(1)
    @Max(6)
    quantity: number = 1;
}
