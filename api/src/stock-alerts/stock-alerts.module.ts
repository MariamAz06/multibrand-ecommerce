import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Product, ProductSchema } from '../products/schemas/product.schema.js';
import { StockAlertsController } from './stock-alerts.controller.js';
import { StockAlertsService } from './stock-alerts.service.js';
import {
  StockSubscription,
  StockSubscriptionSchema,
} from './schemas/stock-subscription.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: StockSubscription.name, schema: StockSubscriptionSchema },
      { name: Product.name, schema: ProductSchema },
    ]),
  ],
  controllers: [StockAlertsController],
  providers: [StockAlertsService],
  exports: [StockAlertsService],
})
export class StockAlertsModule {}
