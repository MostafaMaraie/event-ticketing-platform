import {
    IsString,
    IsUUID,
    IsEnum,
    IsDateString,
    IsOptional,
    MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EventCategory } from '../../../common/enums';

export class CreateEventDto {
    @ApiProperty()
    @IsString()
    @MaxLength(255)
    title: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    description?: string;

    @ApiProperty({ enum: EventCategory })
    @IsEnum(EventCategory)
    category: EventCategory;

    @ApiProperty({ description: 'UUID of the venue' })
    @IsUUID()
    venueId: string;

    @ApiProperty({ description: 'ISO 8601 date-time' })
    @IsDateString()
    startDate: string;

    @ApiProperty({ description: 'ISO 8601 date-time' })
    @IsDateString()
    endDate: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    @MaxLength(500)
    imageUrl?: string;
}
