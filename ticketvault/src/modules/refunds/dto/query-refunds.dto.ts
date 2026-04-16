import { IsOptional, IsEnum } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { RefundStatus } from '../../../common/enums';

export class QueryRefundsDto extends PaginationDto {
    @ApiPropertyOptional({ enum: RefundStatus })
    @IsOptional()
    @IsEnum(RefundStatus)
    status?: RefundStatus;
}
