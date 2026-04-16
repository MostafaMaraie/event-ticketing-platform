import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum RefundDecision {
    APPROVE = 'APPROVE',
    REJECT = 'REJECT',
}

export class ProcessRefundDto {
    @ApiProperty({ enum: RefundDecision })
    @IsEnum(RefundDecision)
    decision: RefundDecision;

    @ApiPropertyOptional({ description: 'Admin note explaining the decision' })
    @IsOptional()
    @IsString()
    @MaxLength(1000)
    adminNote?: string;
}
