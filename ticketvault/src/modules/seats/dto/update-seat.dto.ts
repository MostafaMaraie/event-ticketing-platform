import { IsOptional, IsNumber, IsEnum, IsBoolean, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { SeatTier } from '../../../common/enums';

export class UpdateSeatDto {
    @ApiPropertyOptional({ enum: SeatTier })
    @IsOptional()
    @IsEnum(SeatTier)
    tier?: SeatTier;

    @ApiPropertyOptional({ minimum: 0 })
    @IsOptional()
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    basePrice?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsBoolean()
    isActive?: boolean;
}
