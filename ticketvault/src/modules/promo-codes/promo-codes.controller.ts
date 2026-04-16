import {
    Controller,
    Get,
    Post,
    Patch,
    Delete,
    Param,
    Body,
    UseGuards,
    ParseUUIDPipe,
    HttpCode,
    HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

import { PromoCodesService } from './promo-codes.service';
import { CreatePromoCodeDto } from './dto/create-promo-code.dto';
import { UpdatePromoCodeDto } from './dto/update-promo-code.dto';
import { ApplyPromoCodeDto } from './dto/apply-promo-code.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser, Roles } from '../../common/decorators';
import { UserRole } from '../../common/enums';

@ApiTags('Promo Codes')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('promo-codes')
export class PromoCodesController {
    constructor(private readonly promoCodesService: PromoCodesService) { }

    // ─── Admin endpoints ──────────────────────────────────────────────

    @Post()
    @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
    @ApiOperation({ summary: 'Create a promo code (admin)' })
    async create(
        @CurrentUser() user: { id: string },
        @Body() dto: CreatePromoCodeDto,
    ) {
        return this.promoCodesService.create(dto, user.id);
    }

    @Get()
    @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
    @ApiOperation({ summary: 'List all promo codes (admin)' })
    async findAll() {
        return this.promoCodesService.findAll();
    }

    @Get(':id')
    @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
    @ApiOperation({ summary: 'Get promo code details (admin)' })
    async findOne(@Param('id', ParseUUIDPipe) id: string) {
        return this.promoCodesService.findOne(id);
    }

    @Patch(':id')
    @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
    @ApiOperation({ summary: 'Update a promo code (admin)' })
    async update(
        @CurrentUser() user: { id: string },
        @Param('id', ParseUUIDPipe) id: string,
        @Body() dto: UpdatePromoCodeDto,
    ) {
        return this.promoCodesService.update(id, dto, user.id);
    }

    @Delete(':id')
    @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Delete a promo code (admin)' })
    async remove(
        @CurrentUser() user: { id: string },
        @Param('id', ParseUUIDPipe) id: string,
    ) {
        await this.promoCodesService.remove(id, user.id);
    }

    // ─── User endpoint ────────────────────────────────────────────────

    @Post('apply')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Validate and preview a promo code discount',
        description:
            'Returns the discount amount and final price for a given code and original amount. Does NOT increment usage — that happens at payment time.',
    })
    async apply(@Body() dto: ApplyPromoCodeDto) {
        // Preview with a sample amount (real integration hooks into reservation total)
        return this.promoCodesService.apply(dto, 0);
    }
}
