import {
    IsString,
    IsInt,
    IsNumber,
    IsEnum,
    IsUUID,
    IsArray,
    ValidateNested,
    ArrayMinSize,
    ArrayMaxSize,
    Min,
    MaxLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { SeatTier } from '../../../common/enums';

export class BulkSeatItemDto {
    @ApiProperty()
    @IsString()
    @MaxLength(50)
    section: string;

    @ApiProperty()
    @IsString()
    @MaxLength(10)
    row: string;

    @ApiProperty()
    @IsInt()
    @Min(1)
    number: number;

    @ApiProperty({ enum: SeatTier })
    @IsEnum(SeatTier)
    tier: SeatTier;

    @ApiProperty({ minimum: 0 })
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    basePrice: number;
}

export class BulkCreateSeatsDto {
    @ApiProperty()
    @IsUUID()
    venueId: string;

    @ApiProperty({ type: [BulkSeatItemDto] })
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => BulkSeatItemDto)
    @ArrayMinSize(1)
    @ArrayMaxSize(500)
    seats: BulkSeatItemDto[];
}
