import {
    IsString,
    IsInt,
    IsNumber,
    IsEnum,
    Min,
    MaxLength,
    IsUUID,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { SeatTier } from '../../../common/enums';

export class CreateSeatDto {
    @ApiProperty()
    @IsUUID()
    venueId: string;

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
