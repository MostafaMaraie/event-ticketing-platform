import {
    Controller,
    Get,
    Post,
    Delete,
    Param,
    Body,
    Query,
    UseGuards,
    ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

import { WaitlistService } from './waitlist.service';
import { JoinWaitlistDto } from './dto/join-waitlist.dto';
import { QueryWaitlistDto } from './dto/query-waitlist.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser, Roles } from '../../common/decorators';
import { UserRole } from '../../common/enums';

@ApiTags('Waitlist')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('waitlist')
export class WaitlistController {
    constructor(private readonly waitlistService: WaitlistService) { }

    // ─── User endpoints ────────────────────────────────────────────────

    @Post()
    @ApiOperation({ summary: 'Join the waitlist for an event + tier' })
    async join(
        @CurrentUser() user: { id: string },
        @Body() dto: JoinWaitlistDto,
    ) {
        return this.waitlistService.join(user.id, dto);
    }

    @Get()
    @ApiOperation({ summary: 'List my waitlist entries' })
    async findMyEntries(
        @CurrentUser() user: { id: string },
        @Query() query: QueryWaitlistDto,
    ) {
        return this.waitlistService.findMyEntries(user.id, query);
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Leave the waitlist' })
    async leave(
        @CurrentUser() user: { id: string },
        @Param('id', ParseUUIDPipe) id: string,
    ) {
        return this.waitlistService.leave(user.id, id);
    }

    // ─── Admin endpoints ──────────────────────────────────────────────

    @Get('event/:eventId')
    @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
    @ApiOperation({ summary: 'List waitlist entries for an event (admin)' })
    async findByEvent(
        @Param('eventId', ParseUUIDPipe) eventId: string,
        @Query() query: QueryWaitlistDto,
    ) {
        return this.waitlistService.findByEvent(eventId, query);
    }

    @Post('admin/expire-stale')
    @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
    @ApiOperation({ summary: 'Expire stale waitlist offers (admin)' })
    async expireStale() {
        const count = await this.waitlistService.expireStaleOffers();
        return { expired: count };
    }
}
