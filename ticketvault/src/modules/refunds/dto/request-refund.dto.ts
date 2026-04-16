import { IsUUID, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RequestRefundDto {
    @ApiProperty({ description: 'UUID of the ticket to refund' })
    @IsUUID()
    ticketId: string;

    @ApiPropertyOptional({ description: 'Reason for requesting the refund' })
    @IsOptional()
    @IsString()
    @MaxLength(1000)
    reason?: string;
}
