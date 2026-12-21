import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import {
  DEFAULT_LOCALE,
  resolveLocalized,
  type Locale,
} from '../common/locale.js';
import {
  Product,
  type ProductDocument,
} from '../products/schemas/product.schema.js';
import { User, type UserDocument } from './schemas/user.schema.js';
import type { AddAddressDto, UpdateAddressDto } from './dto/user.dto.js';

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

    if (dto.isDefault) {
      user.adresses.forEach((a) => {
        a.isDefault = false;
      });
    }
    user.adresses.push({
      label: dto.label.trim(),
      adresse: dto.adresse.trim(),
      gouvernorat: dto.gouvernorat.trim(),
      telephone: dto.telephone?.trim(),
      isDefault: dto.isDefault ?? user.adresses.length === 0,
    });
    await user.save();
    return user.adresses;
  }

  async removeAddress(userId: string, index: number) {
    const user = await this.userModel.findById(userId).exec();
    if (!user) throw new NotFoundException({ code: 'USER_NOT_FOUND' });
    if (index < 0 || index >= user.adresses.length) {
      throw new BadRequestException({ code: 'ADDRESS_NOT_FOUND' });
    }
    const wasDefault = user.adresses[index]?.isDefault;
    user.adresses.splice(index, 1);
    if (wasDefault && user.adresses.length > 0) {
      user.adresses[0].isDefault = true;
    }
    await user.save();
    return user.adresses;
  }

  async updateAddress(
    userId: string,
    index: number,
    dto: UpdateAddressDto,
  ) {
    const user = await this.userModel.findById(userId).exec();
    if (!user) throw new NotFoundException({ code: 'USER_NOT_FOUND' });
    if (index < 0 || index >= user.adresses.length) {
      throw new BadRequestException({ code: 'ADDRESS_NOT_FOUND' });
    }

    const current = user.adresses[index];
    if (dto.label !== undefined) current.label = dto.label.trim();
    if (dto.adresse !== undefined) current.adresse = dto.adresse.trim();
    if (dto.gouvernorat !== undefined) {
      current.gouvernorat = dto.gouvernorat.trim();
    }
    if (dto.telephone !== undefined) {
      current.telephone = dto.telephone.trim() || undefined;
    }
    if (dto.isDefault === true) {
      user.adresses.forEach((a, i) => {
        a.isDefault = i === index;
      });
    } else if (dto.isDefault === false) {
      current.isDefault = false;
    }

    await user.save();
    return user.adresses;
  }

  async toggleFavorite(userId: string, productId: string) {
    if (!Types.ObjectId.isValid(productId)) {
      throw new BadRequestException({ code: 'INVALID_PRODUCT' });
    }
    const user = await this.userModel.findById(userId).exec();
    if (!user) throw new NotFoundException({ code: 'USER_NOT_FOUND' });

    const oid = new Types.ObjectId(productId);
    const idx = user.favoris.findIndex((id) => String(id) === productId);
    if (idx >= 0) {
      user.favoris.splice(idx, 1);
    } else {
      const product = await this.productModel.exists({ _id: oid, actif: true });
      if (!product) throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND' });
      user.favoris.push(oid);
    }
    await user.save();
    return { favoris: user.favoris.map((id) => String(id)) };
  }

  async listFavorites(userId: string, lang: Locale = DEFAULT_LOCALE) {
    const user = await this.userModel.findById(userId).lean().exec();
    if (!user) throw new NotFoundException({ code: 'USER_NOT_FOUND' });

    const products = await this.productModel
      .find({ _id: { $in: user.favoris }, actif: true })
      .lean()
      .exec();

    return products.map((p) => ({
      _id: String(p._id),
      titre: resolveLocalized(p.titre, lang),
      slug: p.slug,
      prix: p.prix,
      prixPromo: p.prixPromo,
      images: p.images,
      marque: resolveLocalized(p.brandNom, lang),
      brandSlug: p.brandSlug,
      genre: p.genre,
      type: p.type,
    }));
  }
}
