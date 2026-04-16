import {
    IsString,
    IsEnum,
    IsNumber,
    IsOptional,
    IsUUID,
    IsInt,
    IsBoolean,
    IsDateString,
    Min,
    Max,
    MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DiscountType } from '../../../common/enums';

export class CreatePromoCodeDto {
    @ApiProperty({ example: 'SUMMER25' })
    @IsString()
    @MaxLength(50)
    code: string;

    @ApiProperty({ enum: DiscountType })
    @IsEnum(DiscountType)
    discountType: DiscountType;

    @ApiProperty({ description: 'Percentage (0-100) or fixed dollar amount' })
    @IsNumber()
    @Min(0)
    @Max(100000)
    discountValue: number;

    @ApiPropertyOptional({ description: 'Scope to a specific event (null = global)' })
    @IsOptional()
    @IsUUID()
    eventId?: string;

    @ApiPropertyOptional({ default: 0, description: '0 = unlimited' })
    @IsOptional()
    @IsInt()
    @Min(0)
    maxUses?: number;

    @ApiPropertyOptional({ default: true })
    @IsOptional()
    @IsBoolean()
    isActive?: boolean;

    @ApiPropertyOptional()
    @IsOptional()
    @IsDateString()
    validFrom?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsDateString()
    validUntil?: string;
}
