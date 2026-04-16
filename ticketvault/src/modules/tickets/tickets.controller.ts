import {
    Controller,
    Get,
    Post,
    Param,
    Body,
    UseGuards,
    ParseUUIDPipe,
    HttpCode,
    HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

import { TicketsService } from './tickets.service';
import { ValidateTicketDto } from './dto/validate-ticket.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser, Roles } from '../../common/decorators';
import { UserRole } from '../../common/enums';

@ApiTags('Tickets')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('tickets')
export class TicketsController {
    constructor(private readonly ticketsService: TicketsService) { }

    @Get()
    @ApiOperation({ summary: 'List my tickets' })
    async findMyTickets(@CurrentUser() user: { id: string }) {
        return this.ticketsService.findByUser(user.id);
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get ticket details' })
    async findOne(
        @CurrentUser() user: { id: string; role: UserRole },
        @Param('id', ParseUUIDPipe) id: string,
    ) {
        const userId = [UserRole.ADMIN, UserRole.SUPER_ADMIN].includes(user.role)
            ? undefined
            : user.id;
        return this.ticketsService.findOne(id, userId);
    }

    // ─── Admin ─────────────────────────────────────────────────────────

    @Get('event/:eventId')
    @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
    @ApiOperation({ summary: 'List all tickets for an event (admin)' })
    async findByEvent(@Param('eventId', ParseUUIDPipe) eventId: string) {
        return this.ticketsService.findByEvent(eventId);
    }

    @Post('validate')
    @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Validate a ticket at the gate (admin)',
        description:
            'Accepts a QR payload or ticket number. Returns validation result and marks ticket as USED on success.',
    })
    async validate(@Body() dto: ValidateTicketDto) {
        return this.ticketsService.validate(dto);
    }
}
