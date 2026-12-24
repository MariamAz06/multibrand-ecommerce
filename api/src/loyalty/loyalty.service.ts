import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type ClientSession, type Model } from 'mongoose';
import { User, type UserDocument } from '../users/schemas/user.schema.js';

/** 1 point gagné par tranche de 1 TND (1000 millimes) dépensée */
export const EARN_STEP_MILLIMES = 1000;
/** 1 point = 50 millimes de remise (100 points = 5 TND) */
export const POINT_VALUE_MILLIMES = 50;

export function pointsEarnedFor(amountMillimes: number): number {
  return Math.max(0, Math.floor(amountMillimes / EARN_STEP_MILLIMES));
}

@Injectable()
export class LoyaltyService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  /**
   * Calcule combien de points peuvent être utilisés.
   * @param maxAmount montant maximal remisable (millimes)
   */
  async previewRedeem(
    userId: string | undefined,
    requested: number | undefined,
    maxAmount: number,
  ) {
    if (!userId || !requested || requested <= 0) {
      return { points: 0, remise: 0, solde: await this.balance(userId) };
    }
    const solde = await this.balance(userId);
    const maxPoints = Math.floor(maxAmount / POINT_VALUE_MILLIMES);
    const points = Math.max(0, Math.min(requested, solde, maxPoints));
    return { points, remise: points * POINT_VALUE_MILLIMES, solde };
  }

  async balance(userId?: string): Promise<number> {
    if (!userId) return 0;
    const user = await this.userModel
      .findById(userId)
      .select('pointsFidelite')
      .lean()
      .exec();
    return user?.pointsFidelite ?? 0;
  }

  /** Débit atomique ; échoue si le solde est insuffisant. */
  async redeem(
    userId: string,
    points: number,
    numero: string,
    session?: ClientSession,
  ) {
    if (points <= 0) return;
    const res = await this.userModel
      .updateOne(
        { _id: new Types.ObjectId(userId), pointsFidelite: { $gte: points } },
        {
          $inc: { pointsFidelite: -points },
          $push: {
            fideliteHistorique: {
              delta: -points,
              type: 'redeem',
              numero,
              at: new Date(),
            },
          },
        },
        { session },
      )
      .exec();
    if (res.modifiedCount !== 1) {
      throw new BadRequestException({
        code: 'LOYALTY_INSUFFICIENT',
        message: 'Solde de points insuffisant',
      });
    }
  }

  async credit(
    userId: string,
    points: number,
    type: 'earn' | 'refund' | 'adjust',
    numero?: string,
    session?: ClientSession,
  ) {
    if (points === 0) return;
    await this.userModel
      .updateOne(
        {
          _id: new Types.ObjectId(userId),
          // Un débit (points < 0) ne peut jamais rendre le solde négatif.
          ...(points < 0 ? { pointsFidelite: { $gte: -points } } : {}),
        },
        {
          $inc: { pointsFidelite: points },
          $push: {
            fideliteHistorique: { delta: points, type, numero, at: new Date() },
          },
        },
        { session },
      )
      .exec();
  }

  async summary(userId: string) {
    const user = await this.userModel
      .findById(userId)
      .select('pointsFidelite fideliteHistorique')
      .lean()
      .exec();
    const historique = [...(user?.fideliteHistorique ?? [])]
      .sort((a, b) => +new Date(b.at) - +new Date(a.at))
      .slice(0, 50);
    return {
      points: user?.pointsFidelite ?? 0,
      valeurPoint: POINT_VALUE_MILLIMES,
      valeurMillimes: (user?.pointsFidelite ?? 0) * POINT_VALUE_MILLIMES,
      gainParTnd: 1,
      historique,
    };
  }
}
