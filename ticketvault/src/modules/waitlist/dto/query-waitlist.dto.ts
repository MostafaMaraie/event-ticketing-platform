import { IsOptional, IsEnum, IsUUID } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { WaitlistStatus, SeatTier } from '../../../common/enums';

export class QueryWaitlistDto extends PaginationDto {
    @ApiPropertyOptional({ enum: WaitlistStatus })
    @IsOptional()
    @IsEnum(WaitlistStatus)
    status?: WaitlistStatus;

    @ApiPropertyOptional({ enum: SeatTier })
    @IsOptional()
    @IsEnum(SeatTier)
    tier?: SeatTier;

    @ApiPropertyOptional()
    @IsOptional()
    @IsUUID()
    eventId?: string;
}
