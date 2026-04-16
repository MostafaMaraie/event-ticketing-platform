import {
    IsString,
    IsEnum,
    IsDateString,
    IsOptional,
    MaxLength,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { EventStatus, EventCategory } from '../../../common/enums';

export class UpdateEventDto {
    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    @MaxLength(255)
    title?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    description?: string;

    @ApiPropertyOptional({ enum: EventCategory })
    @IsOptional()
    @IsEnum(EventCategory)
    category?: EventCategory;

    @ApiPropertyOptional({
        enum: EventStatus,
        description: 'Allowed transitions: DRAFT→PUBLISHED, PUBLISHED→SOLD_OUT/CANCELLED, SOLD_OUT→CANCELLED, any→COMPLETED',
    })
    @IsOptional()
    @IsEnum(EventStatus)
    status?: EventStatus;

    @ApiPropertyOptional()
    @IsOptional()
    @IsDateString()
    startDate?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsDateString()
    endDate?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    @MaxLength(500)
    imageUrl?: string;
}
