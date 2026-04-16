import { IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ValidateTicketDto {
    @ApiProperty({
        description: 'QR payload string or ticket number to validate at the gate',
    })
    @IsString()
    @MaxLength(500)
    payload: string;
}
