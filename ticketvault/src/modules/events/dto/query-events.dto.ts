import { IsOptional, IsEnum, IsString, IsDateString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { EventCategory, EventStatus } from '../../../common/enums';

export class QueryEventsDto extends PaginationDto {
    @ApiPropertyOptional({ description: 'Search by event title' })
    @IsOptional()
    @IsString()
    search?: string;

    @ApiPropertyOptional({ enum: EventCategory })
    @IsOptional()
    @IsEnum(EventCategory)
    category?: EventCategory;

    @ApiPropertyOptional({ enum: EventStatus })
    @IsOptional()
    @IsEnum(EventStatus)
    status?: EventStatus;

    @ApiPropertyOptional({ description: 'Events starting on or after this date (ISO 8601)' })
    @IsOptional()
    @IsDateString()
    startAfter?: string;

    @ApiPropertyOptional({ description: 'Events starting on or before this date (ISO 8601)' })
    @IsOptional()
    @IsDateString()
    startBefore?: string;
}
