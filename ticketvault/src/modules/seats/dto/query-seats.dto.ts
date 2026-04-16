import { IsOptional, IsEnum, IsUUID } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { SeatTier } from '../../../common/enums';

export class QuerySeatsDto extends PaginationDto {
    @ApiPropertyOptional()
    @IsOptional()
    @IsUUID()
    venueId?: string;

    @ApiPropertyOptional({ enum: SeatTier })
    @IsOptional()
    @IsEnum(SeatTier)
    tier?: SeatTier;
}
