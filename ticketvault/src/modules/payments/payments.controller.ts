import {
    Controller,
    Get,
    Post,
    Param,
    Body,
    UseGuards,
    ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser, Roles } from '../../common/decorators';
import { UserRole } from '../../common/enums';

@ApiTags('Payments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('payments')
export class PaymentsController {
    constructor(private readonly paymentsService: PaymentsService) { }

    @Post()
    @ApiOperation({
        summary: 'Pay for a PENDING reservation',
        description:
            'Processes payment through the mock gateway. On success, reservation is confirmed and seats are marked SOLD. Idempotency key prevents double charges.',
    })
    async create(
        @CurrentUser() user: { id: string },
        @Body() dto: CreatePaymentDto,
    ) {
        return this.paymentsService.createPayment(user.id, dto);
    }

    @Get()
    @ApiOperation({ summary: 'List my payments' })
    async findMyPayments(@CurrentUser() user: { id: string }) {
        return this.paymentsService.findByUser(user.id);
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get payment details' })
    async findOne(
        @CurrentUser() user: { id: string; role: UserRole },
        @Param('id', ParseUUIDPipe) id: string,
    ) {
        const userId = [UserRole.ADMIN, UserRole.SUPER_ADMIN].includes(user.role)
            ? undefined
            : user.id;
        return this.paymentsService.findOne(id, userId);
    }
}
