import {
    Controller,
    Get,
    Post,
    Patch,
    Param,
    Body,
    Query,
    UseGuards,
    ParseUUIDPipe,
    HttpCode,
    HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

import { ReservationsService } from './reservations.service';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { QueryReservationsDto } from './dto/query-reservations.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser, Roles } from '../../common/decorators';
import { UserRole } from '../../common/enums';

@ApiTags('Reservations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('reservations')
export class ReservationsController {
    constructor(private readonly reservationsService: ReservationsService) { }

    @Post()
    @ApiOperation({
        summary: 'Create a reservation (lock seats for 10 minutes)',
        description:
            'Acquires Redis distributed locks on requested seats, then atomically locks them in the database. Returns a PENDING reservation that must be paid within 10 minutes.',
    })
    async create(
        @CurrentUser() user: { id: string },
        @Body() dto: CreateReservationDto,
    ) {
        return this.reservationsService.create(user.id, dto);
    }

    @Get()
    @ApiOperation({ summary: 'List my reservations' })
    async findMyReservations(
        @CurrentUser() user: { id: string },
        @Query() query: QueryReservationsDto,
    ) {
        return this.reservationsService.findMyReservations(user.id, query);
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get reservation details' })
    async findOne(
        @CurrentUser() user: { id: string; role: UserRole },
        @Param('id', ParseUUIDPipe) id: string,
    ) {
        // Admins can view any reservation; users can only view their own
        const userId = [UserRole.ADMIN, UserRole.SUPER_ADMIN].includes(user.role)
            ? undefined
            : user.id;
        return this.reservationsService.findOne(id, userId);
    }

    @Patch(':id/cancel')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Cancel a PENDING reservation and release seats' })
    async cancel(
        @CurrentUser() user: { id: string },
        @Param('id', ParseUUIDPipe) id: string,
    ) {
        return this.reservationsService.cancel(id, user.id);
    }

    // ─── Admin ─────────────────────────────────────────────────────────

    @Post('expire')
    @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Manually trigger expiration of overdue reservations (admin)',
        description: 'In production this would be a BullMQ scheduled job. Exposed here for testing.',
    })
    async expireOverdue() {
        const count = await this.reservationsService.expireOverdueReservations();
        return { expired: count };
    }
}
