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
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';

import { EventsService } from './events.service';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { QueryEventsDto } from './dto/query-events.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Public } from '../../common/decorators';
import { UserRole, EventSeatStatus } from '../../common/enums';

@ApiTags('Events')
@Controller('events')
export class EventsController {
    constructor(private readonly eventsService: EventsService) { }

    // ─── Public ────────────────────────────────────────────────────────

    @Public()
    @Get()
    @ApiOperation({ summary: 'List events (published/sold-out by default)' })
    async findAll(@Query() query: QueryEventsDto) {
        return this.eventsService.findAll(query);
    }

    @Public()
    @Get(':id')
    @ApiOperation({ summary: 'Get event details with venue' })
    async findOne(@Param('id', ParseUUIDPipe) id: string) {
        return this.eventsService.findOne(id);
    }

    @Public()
    @Get(':id/seats')
    @ApiOperation({ summary: 'List seats for an event, optionally filtered by status' })
    @ApiQuery({ name: 'status', enum: EventSeatStatus, required: false })
    async getEventSeats(
        @Param('id', ParseUUIDPipe) id: string,
        @Query('status') status?: EventSeatStatus,
    ) {
        return this.eventsService.getEventSeats(id, status);
    }

    @Public()
    @Get(':id/seats/count')
    @ApiOperation({ summary: 'Get count of available seats for an event' })
    async getAvailableSeatsCount(@Param('id', ParseUUIDPipe) id: string) {
        const count = await this.eventsService.getAvailableSeatsCount(id);
        return { availableSeats: count };
    }

    // ─── Admin ─────────────────────────────────────────────────────────

    @Post()
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Create a new event in DRAFT status (admin)' })
    async create(@Body() dto: CreateEventDto) {
        return this.eventsService.create(dto);
    }

    @Patch(':id')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Update event details or change status (admin)' })
    async update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() dto: UpdateEventDto,
    ) {
        return this.eventsService.update(id, dto);
    }
}
