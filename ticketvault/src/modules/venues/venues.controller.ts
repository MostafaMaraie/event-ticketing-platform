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

import { VenuesService } from './venues.service';
import { CreateVenueDto } from './dto/create-venue.dto';
import { UpdateVenueDto } from './dto/update-venue.dto';
import { QueryVenuesDto } from './dto/query-venues.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Public } from '../../common/decorators';
import { UserRole } from '../../common/enums';

@ApiTags('Venues')
@Controller('venues')
export class VenuesController {
    constructor(private readonly venuesService: VenuesService) { }

    // ─── Public ────────────────────────────────────────────────────────

    @Public()
    @Get()
    @ApiOperation({ summary: 'List all active venues' })
    async findAll(@Query() query: QueryVenuesDto) {
        return this.venuesService.findAll(query);
    }

    @Public()
    @Get(':id')
    @ApiOperation({ summary: 'Get venue details' })
    async findOne(@Param('id', ParseUUIDPipe) id: string) {
        return this.venuesService.findOne(id);
    }

    // ─── Admin ─────────────────────────────────────────────────────────

    @Post()
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Create a new venue (admin)' })
    async create(@Body() dto: CreateVenueDto) {
        return this.venuesService.create(dto);
    }

    @Patch(':id')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Update a venue (admin)' })
    async update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() dto: UpdateVenueDto,
    ) {
        return this.venuesService.update(id, dto);
    }
}
