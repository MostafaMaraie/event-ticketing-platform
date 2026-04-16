import { IsUUID, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreatePaymentDto {
    @ApiProperty({ description: 'UUID of the PENDING reservation to pay for' })
    @IsUUID()
    reservationId: string;

    @ApiProperty({
        description: 'Client-generated idempotency key to prevent double charges',
        maxLength: 100,
    })
    @IsString()
    @MaxLength(100)
    idempotencyKey: string;
}
