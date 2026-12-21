import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model } from 'mongoose';
import { Coupon, type CouponDocument } from './schemas/coupon.schema.js';

@Injectable()
export class CouponsService {
  constructor(
    @InjectModel(Coupon.name)
    private readonly couponModel: Model<CouponDocument>,
  ) {}

  async validateAndCompute(code: string | undefined, sousTotal: number) {
    if (!code?.trim()) {
      return { remise: 0, coupon: null as CouponDocument | null };
    }

    const coupon = await this.couponModel
      .findOne({ code: code.trim().toUpperCase(), actif: true })
      .exec();

    if (!coupon) {
      throw new BadRequestException({
        code: 'COUPON_INVALID',
        message: 'Code promo invalide',
      });
    }
    if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException({
        code: 'COUPON_EXPIRED',
        message: 'Code promo expiré',
      });
    }
    if (coupon.maxUses > 0 && coupon.usedCount >= coupon.maxUses) {
      throw new BadRequestException({
        code: 'COUPON_EXHAUSTED',
        message: 'Code promo épuisé',
      });
    }
    if (sousTotal < coupon.minSousTotal) {
      throw new BadRequestException({
        code: 'COUPON_MIN',
        message: 'Sous-total insuffisant pour ce code',
      });
    }

    let remise =
      coupon.type === 'percent'
        ? Math.floor((sousTotal * coupon.valeur) / 100)
        : coupon.valeur;
    remise = Math.min(remise, sousTotal);

    return { remise, coupon };
  }

  async incrementUse(couponId: string) {
    await this.couponModel
      .updateOne({ _id: couponId }, { $inc: { usedCount: 1 } })
      .exec();
  }

  async decrementUse(code: string) {
    await this.couponModel
      .updateOne(
        { code: code.toUpperCase(), usedCount: { $gt: 0 } },
        { $inc: { usedCount: -1 } },
      )
      .exec();
  }

  async listAll() {
    return this.couponModel.find().sort({ createdAt: -1 }).lean().exec();
  }

  async update(id: string, data: Partial<Coupon>) {
    const patch: Record<string, unknown> = { ...data };
    if (typeof patch.code === 'string') {
      patch.code = patch.code.toUpperCase().trim();
    }
    const coupon = await this.couponModel
      .findByIdAndUpdate(id, { $set: patch }, { new: true, runValidators: true })
      .lean()
      .exec();
    if (!coupon) {
      throw new NotFoundException({ code: 'COUPON_NOT_FOUND' });
    }
    return coupon;
  }

  async remove(id: string) {
    const res = await this.couponModel.deleteOne({ _id: id }).exec();
    if (res.deletedCount === 0) {
      throw new NotFoundException({ code: 'COUPON_NOT_FOUND' });
    }
    return { ok: true };
  }

  async create(data: Partial<Coupon>) {
    return this.couponModel.create({
      ...data,
      code: String(data.code ?? '').toUpperCase().trim(),
    });
  }
}
