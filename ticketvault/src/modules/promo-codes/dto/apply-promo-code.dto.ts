import { IsString } from 'class-validator';
import { IsUUID, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ApplyPromoCodeDto {
    @ApiProperty({ example: 'SUMMER25' })
    @IsString()
    code: string;

    @ApiPropertyOptional({ description: 'Event for scoped validation' })
    @IsOptional()
    @IsUUID()
    eventId?: string;
}
