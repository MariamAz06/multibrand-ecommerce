import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { OrderListFilter } from '../orders/orders.service.js';
import {
  ORDER_STATUSES,
  type OrderStatus,
} from '../orders/schemas/order.schema.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { AdminService } from './admin.service.js';
import {
  AdjustVariantStockDto,
  CreateBrandDto,
  CreateCouponDto,
  CreateProductAdminDto,
  SetReviewVisibleDto,
  UpdateBrandDto,
  UpdateCouponDto,
  UpdateOrderStatusDto,
  UpdateProductAdminDto,
  UpdateUserAdminDto,
} from './dto/admin.dto.js';

function parseOrderFilter(q: Record<string, string | undefined>): OrderListFilter {
  const filter: OrderListFilter = {};
  if (q.statut) {
    if (!(ORDER_STATUSES as readonly string[]).includes(q.statut)) {
      throw new BadRequestException({ code: 'INVALID_STATUS' });
    }
    filter.statut = q.statut as OrderStatus;
  }
  if (q.from) {
    const d = new Date(q.from);
    if (Number.isNaN(d.getTime())) throw new BadRequestException({ code: 'INVALID_DATE' });
    filter.from = d;
  }
  if (q.to) {
    const d = new Date(q.to);
    if (Number.isNaN(d.getTime())) throw new BadRequestException({ code: 'INVALID_DATE' });
    // `to` = date seule → inclure toute la journée
    if (/^\d{4}-\d{2}-\d{2}$/.test(q.to)) d.setUTCHours(23, 59, 59, 999);
    filter.to = d;
  }
  if (q.q) filter.q = q.q;
  if (q.limit) {
    const n = Math.trunc(Number(q.limit));
    filter.limit = Number.isFinite(n) && n > 0 ? Math.min(n, 2000) : undefined;
  }
  return filter;
}

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  /* Dashboard & stock */

  @Get('dashboard')
  dashboard() {
    return this.adminService.dashboard();
  }

  @Get('dashboard/advanced')
  dashboardAdvanced(@Query('days') days?: string) {
    const n = days ? Number(days) : undefined;
    return this.adminService.dashboardAdvanced(
      n !== undefined && Number.isFinite(n) ? n : undefined,
    );
  }

  @Get('stock-alerts')
  stockAlerts(@Query('seuil') seuil?: string) {
    const n = seuil !== undefined && seuil !== '' ? Number(seuil) : undefined;
    return this.adminService.stockOverview(
      n !== undefined && Number.isFinite(n)
        ? Math.min(Math.max(Math.trunc(n), 0), 1000)
        : undefined,
    );
  }

  /* Orders */

  @Get('orders')
  listOrders(@Query() query: Record<string, string | undefined>) {
    return this.adminService.listOrders(parseOrderFilter(query));
  }

  @Get('orders/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="commandes.csv"')
  exportOrders(@Query() query: Record<string, string | undefined>) {
    return this.adminService.exportOrders(parseOrderFilter(query));
  }

  @Patch('orders/:numero/status')
  updateOrderStatus(
    @Param('numero') numero: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.adminService.updateOrderStatus(numero, dto);
  }

  /* Products */

  @Get('products')
  listProducts() {
    return this.adminService.listProducts();
  }

  @Post('products')
  createProduct(@Body() dto: CreateProductAdminDto) {
    return this.adminService.createProduct(dto);
  }

  @Patch('products/:id')
  updateProduct(
    @Param('id') id: string,
    @Body() dto: UpdateProductAdminDto,
  ) {
    return this.adminService.updateProduct(id, dto);
  }

  /** Réapprovisionnement / correction atomique du stock d'une variante */
  @Patch('products/:id/variants/:sku/stock')
  adjustVariantStock(
    @Param('id') id: string,
    @Param('sku') sku: string,
    @Body() dto: AdjustVariantStockDto,
  ) {
    return this.adminService.adjustVariantStock(id, sku, dto);
  }

  @Delete('products/:id')
  deleteProduct(@Param('id') id: string) {
    return this.adminService.deleteProduct(id);
  }

  /* Brands */

  @Get('brands')
  listBrands() {
    return this.adminService.listBrands();
  }

  @Post('brands')
  createBrand(@Body() dto: CreateBrandDto) {
    return this.adminService.createBrand(dto);
  }

  @Patch('brands/:id')
  updateBrand(@Param('id') id: string, @Body() dto: UpdateBrandDto) {
    return this.adminService.updateBrand(id, dto);
  }

  @Delete('brands/:id')
  deleteBrand(@Param('id') id: string) {
    return this.adminService.deleteBrand(id);
  }

  /* Coupons */

  @Get('coupons')
  listCoupons() {
    return this.adminService.listCoupons();
  }

  @Post('coupons')
  createCoupon(@Body() dto: CreateCouponDto) {
    return this.adminService.createCoupon(dto);
  }

  @Patch('coupons/:id')
  updateCoupon(@Param('id') id: string, @Body() dto: UpdateCouponDto) {
    return this.adminService.updateCoupon(id, dto);
  }

  @Delete('coupons/:id')
  deleteCoupon(@Param('id') id: string) {
    return this.adminService.deleteCoupon(id);
  }

  /* Users */

  @Get('users')
  listUsers(
    @Query('q') q?: string,
    @Query('role') role?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.listUsers({
      q,
      role,
      limit: limit && Number.isFinite(Number(limit)) ? Number(limit) : undefined,
    });
  }

  @Patch('users/:id')
  updateUser(
    @Param('id') id: string,
    @Body() dto: UpdateUserAdminDto,
    @CurrentUser() admin: UserDocument,
  ) {
    return this.adminService.updateUser(id, dto, String(admin._id));
  }

  /* Reviews */

  @Get('reviews')
  listReviews(@Query('visible') visible?: string) {
    return this.adminService.listReviews(
      visible === undefined ? undefined : visible === 'true',
    );
  }

  @Patch('reviews/:id')
  setReviewVisible(
    @Param('id') id: string,
    @Body() dto: SetReviewVisibleDto,
  ) {
    return this.adminService.setReviewVisible(id, dto.visible);
  }

  @Delete('reviews/:id')
  deleteReview(@Param('id') id: string) {
    return this.adminService.deleteReview(id);
  }
}
