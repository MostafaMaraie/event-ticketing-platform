import { IsOptional, IsEnum } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { ReservationStatus } from '../../../common/enums';

export class QueryReservationsDto extends PaginationDto {
    @ApiPropertyOptional({ enum: ReservationStatus })
    @IsOptional()
    @IsEnum(ReservationStatus)
    status?: ReservationStatus;
}
