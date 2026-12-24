import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type ClientSession, type Model } from 'mongoose';
import { Coupon, type CouponDocument } from './schemas/coupon.schema.js';

function isDuplicateKey(err: unknown): boolean {
  return (err as { code?: number } | null)?.code === 11000;
}

function assertCouponValue(type: string | undefined, valeur: number | undefined) {
  if (type === 'percent' && valeur !== undefined && (valeur < 1 || valeur > 100)) {
    throw new BadRequestException({
      code: 'COUPON_VALUE_INVALID',
      message: 'Un pourcentage doit être compris entre 1 et 100',
    });
  }
}

@Injectable()
export class CouponsService {
  constructor(
    @InjectModel(Coupon.name)
    private readonly couponModel: Model<CouponDocument>,
  ) {}

  async validateAndCompute(
    code: string | undefined,
    sousTotal: number,
    session?: ClientSession,
  ) {
    if (!code?.trim()) {
      return { remise: 0, coupon: null as CouponDocument | null };
    }

    const coupon = await this.couponModel
      .findOne({ code: code.trim().toUpperCase(), actif: true })
      .session(session ?? null)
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
        ? Math.floor((sousTotal * Math.min(coupon.valeur, 100)) / 100)
        : coupon.valeur;
    remise = Math.max(0, Math.min(remise, sousTotal));

    return { remise, coupon };
  }

  /**
   * Consomme une utilisation de façon atomique (dans la transaction de commande) :
   * deux commandes concurrentes ne peuvent pas dépasser `maxUses`.
   */
  async claimForOrder(couponId: string, session?: ClientSession) {
    const res = await this.couponModel
      .updateOne(
        {
          _id: new Types.ObjectId(couponId),
          actif: true,
          $or: [
            { maxUses: { $lte: 0 } },
            { $expr: { $lt: ['$usedCount', '$maxUses'] } },
          ],
        },
        { $inc: { usedCount: 1 } },
        { session },
      )
      .exec();
    if (res.modifiedCount !== 1) {
      throw new BadRequestException({
        code: 'COUPON_EXHAUSTED',
        message: 'Code promo épuisé',
      });
    }
  }

  async decrementUse(code: string, session?: ClientSession) {
    await this.couponModel
      .updateOne(
        { code: code.toUpperCase(), usedCount: { $gt: 0 } },
        { $inc: { usedCount: -1 } },
        { session },
      )
      .exec();
  }

  async listAll() {
    return this.couponModel.find().sort({ createdAt: -1 }).lean().exec();
  }

  /**
   * `expiresAt: null` supprime l'expiration ; les autres champs `undefined` sont ignorés.
   */
  async update(
    id: string,
    data: Partial<Omit<Coupon, 'expiresAt'>> & { expiresAt?: Date | null },
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException({ code: 'COUPON_NOT_FOUND' });
    }
    const { expiresAt, ...rest } = data;
    if (rest.type !== undefined || rest.valeur !== undefined) {
      const current = await this.couponModel
        .findById(id)
        .select('type valeur')
        .lean()
        .exec();
      if (!current) throw new NotFoundException({ code: 'COUPON_NOT_FOUND' });
      assertCouponValue(rest.type ?? current.type, rest.valeur ?? current.valeur);
    }
    const $set: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rest)) {
      if (v !== undefined) $set[k] = v;
    }
    if (typeof $set.code === 'string') {
      $set.code = $set.code.toUpperCase().trim();
    }
    const update: Record<string, unknown> = {};
    if (expiresAt instanceof Date) $set.expiresAt = expiresAt;
    if (Object.keys($set).length) update.$set = $set;
    if (expiresAt === null) update.$unset = { expiresAt: '' };

    try {
      const coupon = await this.couponModel
        .findByIdAndUpdate(id, update, {
          returnDocument: 'after',
          runValidators: true,
        })
        .lean()
        .exec();
      if (!coupon) {
        throw new NotFoundException({ code: 'COUPON_NOT_FOUND' });
      }
      return coupon;
    } catch (err) {
      if (isDuplicateKey(err)) {
        throw new ConflictException({ code: 'COUPON_TAKEN' });
      }
      throw err;
    }
  }

  async remove(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException({ code: 'COUPON_NOT_FOUND' });
    }
    const res = await this.couponModel.deleteOne({ _id: id }).exec();
    if (res.deletedCount === 0) {
      throw new NotFoundException({ code: 'COUPON_NOT_FOUND' });
    }
    return { ok: true };
  }

  async create(data: Partial<Coupon>) {
    assertCouponValue(data.type, data.valeur);
    try {
      return await this.couponModel.create({
        ...data,
        code: String(data.code ?? '').toUpperCase().trim(),
      });
    } catch (err) {
      if (isDuplicateKey(err)) {
        throw new ConflictException({ code: 'COUPON_TAKEN' });
      }
      throw err;
    }
  }
}
