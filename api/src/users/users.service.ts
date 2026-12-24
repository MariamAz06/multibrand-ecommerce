import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { DEFAULT_LOCALE, resolveLocalized, type Locale } from '../common/locale.js';
import { normalizeTunisianPhone } from '../common/phone.js';
import {
  Product,
  type ProductDocument,
} from '../products/schemas/product.schema.js';
import { User, type UserDocument } from './schemas/user.schema.js';
import type { AddAddressDto, UpdateAddressDto } from './dto/user.dto.js';

const CARD_FIELDS =
  'titre slug prix prixPromo images variantes brandId brandSlug brandNom genre type sousCategorie popularite noteMoyenne nbAvis createdAt';

function assertIndex(index: number, length: number) {
  if (!Number.isInteger(index) || index < 0 || index >= length) {
    throw new BadRequestException({ code: 'ADDRESS_NOT_FOUND' });
  }
}

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
  ) {}

  async addAddress(userId: string, dto: AddAddressDto) {
    const user = await this.userModel.findById(userId).exec();
    if (!user) throw new NotFoundException({ code: 'USER_NOT_FOUND' });

    const makeDefault = dto.isDefault ?? user.adresses.length === 0;
    if (makeDefault) {
      user.adresses.forEach((a) => {
        a.isDefault = false;
      });
    }
    user.adresses.push({
      label: dto.label.trim(),
      adresse: dto.adresse.trim(),
      gouvernorat: dto.gouvernorat.trim(),
      telephone: dto.telephone?.trim()
        ? normalizeTunisianPhone(dto.telephone)
        : undefined,
      isDefault: makeDefault,
    });
    this.ensureOneDefault(user);
    await user.save();
    return { adresses: user.adresses };
  }

  async removeAddress(userId: string, index: number) {
    const user = await this.userModel.findById(userId).exec();
    if (!user) throw new NotFoundException({ code: 'USER_NOT_FOUND' });
    assertIndex(index, user.adresses.length);

    user.adresses.splice(index, 1);
    this.ensureOneDefault(user);
    await user.save();
    return { adresses: user.adresses };
  }

  async updateAddress(userId: string, index: number, dto: UpdateAddressDto) {
    const user = await this.userModel.findById(userId).exec();
    if (!user) throw new NotFoundException({ code: 'USER_NOT_FOUND' });
    assertIndex(index, user.adresses.length);

    const current = user.adresses[index];
    if (dto.label !== undefined) current.label = dto.label.trim();
    if (dto.adresse !== undefined) current.adresse = dto.adresse.trim();
    if (dto.gouvernorat !== undefined) {
      current.gouvernorat = dto.gouvernorat.trim();
    }
    if (dto.telephone !== undefined) {
      const cleaned = dto.telephone.trim();
      current.telephone = cleaned ? normalizeTunisianPhone(cleaned) : undefined;
    }
    if (dto.isDefault === true) {
      user.adresses.forEach((a, i) => {
        a.isDefault = i === index;
      });
    } else if (dto.isDefault === false) {
      current.isDefault = false;
    }
    this.ensureOneDefault(user);

    await user.save();
    return { adresses: user.adresses };
  }

  /** Tant qu'il existe des adresses, exactement une est « par défaut ». */
  private ensureOneDefault(user: UserDocument) {
    if (user.adresses.length === 0) return;
    const firstDefault = user.adresses.findIndex((a) => a.isDefault);
    const keep = firstDefault >= 0 ? firstDefault : 0;
    user.adresses.forEach((a, i) => {
      a.isDefault = i === keep;
    });
  }

  /** Bascule atomique : pas de doublons ni de VersionError sur double clic. */
  async toggleFavorite(userId: string, productId: string) {
    if (!Types.ObjectId.isValid(productId)) {
      throw new BadRequestException({ code: 'INVALID_PRODUCT' });
    }
    const oid = new Types.ObjectId(productId);
    const uid = new Types.ObjectId(userId);

    const removed = await this.userModel
      .findOneAndUpdate(
        { _id: uid, favoris: oid },
        { $pull: { favoris: oid } },
        { returnDocument: 'after' },
      )
      .select('favoris')
      .lean()
      .exec();
    if (removed) {
      return { favoris: (removed.favoris ?? []).map((id) => String(id)) };
    }

    const product = await this.productModel.exists({ _id: oid, actif: true });
    if (!product) throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND' });

    const added = await this.userModel
      .findOneAndUpdate(
        { _id: uid },
        { $addToSet: { favoris: oid } },
        { returnDocument: 'after' },
      )
      .select('favoris')
      .lean()
      .exec();
    if (!added) throw new NotFoundException({ code: 'USER_NOT_FOUND' });
    return { favoris: (added.favoris ?? []).map((id) => String(id)) };
  }

  /** Cartes produit complètes (variantes, couleurs, notes…), du plus récent favori au plus ancien. */
  async listFavorites(userId: string, lang: Locale = DEFAULT_LOCALE) {
    const user = await this.userModel
      .findById(userId)
      .select('favoris')
      .lean()
      .exec();
    if (!user) throw new NotFoundException({ code: 'USER_NOT_FOUND' });

    const ids = [...(user.favoris ?? [])].reverse();
    if (ids.length === 0) return [];

    const products = await this.productModel
      .find({ _id: { $in: ids }, actif: true })
      .select(CARD_FIELDS)
      .lean()
      .exec();
    const byId = new Map(products.map((p) => [String(p._id), p]));

    return ids
      .map((id) => byId.get(String(id)))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .map((p) => {
        const variantes = p.variantes ?? [];
        return {
          _id: String(p._id),
          titre: resolveLocalized(p.titre, lang),
          slug: p.slug,
          prix: p.prix,
          prixPromo: p.prixPromo,
          images: p.images,
          variantes,
          couleurs: [...new Set(variantes.map((v) => v.couleur).filter(Boolean))],
          marque: resolveLocalized(p.brandNom, lang),
          brandSlug: p.brandSlug,
          brandId: String(p.brandId),
          genre: p.genre,
          type: p.type,
          sousCategorie: p.sousCategorie,
          popularite: p.popularite ?? 0,
          noteMoyenne: p.noteMoyenne ?? 0,
          nbAvis: p.nbAvis ?? 0,
          createdAt: (p as { createdAt?: Date }).createdAt,
        };
      });
  }
}
