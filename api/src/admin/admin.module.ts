import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Brand, BrandSchema } from '../brands/schemas/brand.schema.js';
import { Cart, CartSchema } from '../cart/schemas/cart.schema.js';
import { CouponsModule } from '../coupons/coupons.module.js';
import { LoyaltyModule } from '../loyalty/loyalty.module.js';
import { OrdersModule } from '../orders/orders.module.js';
import { Order, OrderSchema } from '../orders/schemas/order.schema.js';
import { Product, ProductSchema } from '../products/schemas/product.schema.js';
import { ReviewsModule } from '../reviews/reviews.module.js';
import { StockAlertsModule } from '../stock-alerts/stock-alerts.module.js';
import { User, UserSchema } from '../users/schemas/user.schema.js';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Product.name, schema: ProductSchema },
      { name: Brand.name, schema: BrandSchema },
      { name: User.name, schema: UserSchema },
      { name: Order.name, schema: OrderSchema },
      { name: Cart.name, schema: CartSchema },
    ]),
    OrdersModule,
    CouponsModule,
    StockAlertsModule,
    ReviewsModule,
    LoyaltyModule,
  ],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
