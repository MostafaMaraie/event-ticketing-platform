import {
    Controller,
    Get,
    Post,
    Patch,
    Param,
    Body,
    Query,
    Req,
    UseGuards,
    ParseUUIDPipe,
    HttpCode,
    HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import type { Request } from 'express';

import { RefundsService } from './refunds.service';
import { RequestRefundDto } from './dto/request-refund.dto';
import { ProcessRefundDto } from './dto/process-refund.dto';
import { QueryRefundsDto } from './dto/query-refunds.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser, Roles } from '../../common/decorators';
import { UserRole } from '../../common/enums';

@ApiTags('Refunds')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('refunds')
export class RefundsController {
    constructor(private readonly refundsService: RefundsService) { }

    // ─── User endpoints ────────────────────────────────────────────────

    @Post()
    @ApiOperation({ summary: 'Request a refund for a ticket' })
    async requestRefund(
        @CurrentUser() user: { id: string },
        @Body() dto: RequestRefundDto,
        @Req() req: Request,
    ) {
        return this.refundsService.requestRefund(user.id, dto, req.ip);
    }

    @Get()
    @ApiOperation({ summary: 'List my refunds' })
    async findMyRefunds(
        @CurrentUser() user: { id: string },
        @Query() query: QueryRefundsDto,
    ) {
        return this.refundsService.findMyRefunds(user.id, query);
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get refund details' })
    async findOne(
        @CurrentUser() user: { id: string; role: UserRole },
        @Param('id', ParseUUIDPipe) id: string,
    ) {
        const userId = [UserRole.ADMIN, UserRole.SUPER_ADMIN].includes(user.role)
            ? undefined
            : user.id;
        return this.refundsService.findOne(id, userId);
    }

    // ─── Admin endpoints ──────────────────────────────────────────────

    @Get('admin/all')
    @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
    @ApiOperation({ summary: 'List all refund requests (admin)' })
    async findAll(@Query() query: QueryRefundsDto) {
        return this.refundsService.findAll(query);
    }

    @Patch(':id/process')
    @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Approve or reject a refund (admin)' })
    async processRefund(
        @CurrentUser() user: { id: string },
        @Param('id', ParseUUIDPipe) id: string,
        @Body() dto: ProcessRefundDto,
        @Req() req: Request,
    ) {
        return this.refundsService.processRefund(user.id, id, dto, req.ip);
    }
}
