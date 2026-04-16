import { IsString, IsInt, Min, MaxLength, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateVenueDto {
    @ApiProperty()
    @IsString()
    @MaxLength(255)
    name: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    description?: string;

    @ApiProperty()
    @IsString()
    @MaxLength(500)
    address: string;

    @ApiProperty()
    @IsString()
    @MaxLength(100)
    city: string;

    @ApiProperty()
    @IsString()
    @MaxLength(100)
    country: string;

    @ApiProperty({ minimum: 1 })
    @IsInt()
    @Min(1)
    totalCapacity: number;
}
