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
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

import { SeatsService } from './seats.service';
import { CreateSeatDto } from './dto/create-seat.dto';
import { BulkCreateSeatsDto } from './dto/bulk-create-seats.dto';
import { UpdateSeatDto } from './dto/update-seat.dto';
import { QuerySeatsDto } from './dto/query-seats.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Public } from '../../common/decorators';
import { UserRole } from '../../common/enums';

@ApiTags('Seats')
@Controller('seats')
export class SeatsController {
    constructor(private readonly seatsService: SeatsService) { }

    // ─── Public ────────────────────────────────────────────────────────

    @Public()
    @Get()
    @ApiOperation({ summary: 'List seats with optional filters' })
    async findAll(@Query() query: QuerySeatsDto) {
        return this.seatsService.findAll(query);
    }

    @Public()
    @Get('venue/:venueId')
    @ApiOperation({ summary: 'List all active seats for a venue' })
    async findAllByVenue(@Param('venueId', ParseUUIDPipe) venueId: string) {
        return this.seatsService.findAllByVenue(venueId);
    }

    @Public()
    @Get(':id')
    @ApiOperation({ summary: 'Get seat details' })
    async findOne(@Param('id', ParseUUIDPipe) id: string) {
        return this.seatsService.findOne(id);
    }

    // ─── Admin ─────────────────────────────────────────────────────────

    @Post()
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Create a single seat (admin)' })
    async create(@Body() dto: CreateSeatDto) {
        return this.seatsService.create(dto);
    }

    @Post('bulk')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Bulk create seats for a venue (admin, max 500)' })
    async bulkCreate(@Body() dto: BulkCreateSeatsDto) {
        return this.seatsService.bulkCreate(dto);
    }

    @Patch(':id')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Update a seat (admin)' })
    async update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() dto: UpdateSeatDto,
    ) {
        return this.seatsService.update(id, dto);
    }
}
