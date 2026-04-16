import { IsUUID, IsArray, ArrayMinSize, ArrayMaxSize } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateReservationDto {
    @ApiProperty({ description: 'UUID of the event' })
    @IsUUID()
    eventId: string;

    @ApiProperty({
        description: 'Array of EventSeat UUIDs to reserve (1-10 seats per reservation)',
        type: [String],
    })
    @IsArray()
    @ArrayMinSize(1)
    @ArrayMaxSize(10)
    @IsUUID('4', { each: true })
    eventSeatIds: string[];
}
