import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import {
  resolveLocalized,
  type Locale,
} from '../common/locale.js';
import { Brand, type BrandDocument } from './schemas/brand.schema.js';

@Injectable()
export class BrandsService {
  constructor(
    @InjectModel(Brand.name)
    private readonly brandModel: Model<BrandDocument>,
  ) {}

  async findAll(lang: Locale) {
    const brands = await this.brandModel
      .find({ actif: true })
      .sort({ 'nom.fr': 1 })
      .lean()
      .exec();

    return brands.map((b) => this.toPublic(b, lang));
  }

  async findBySlug(slug: string, lang: Locale) {
    const brand = await this.brandModel
      .findOne({ slug, actif: true })
      .lean()
      .exec();
    if (!brand) {
      throw new NotFoundException({
        code: 'BRAND_NOT_FOUND',
        message: `Marque « ${slug} » introuvable`,
      });
    }
    return this.toPublic(brand, lang);
  }

  async findIdBySlug(slug: string) {
    const brand = await this.brandModel
      .findOne({ slug, actif: true })
      .select('_id slug')
      .lean()
      .exec();
    return brand;
  }

  private toPublic(
    brand: {
      _id: unknown;
      nom: Parameters<typeof resolveLocalized>[0];
      slug: string;
      logo?: string;
      description: Parameters<typeof resolveLocalized>[0];
      coverImage?: string;
      paysOrigine?: string;
      siteOfficiel?: string;
      actif?: boolean;
    },
    lang: Locale,
  ) {
    return {
      _id: String(brand._id),
      slug: brand.slug,
      nom: resolveLocalized(brand.nom, lang),
      description: resolveLocalized(brand.description, lang),
      logo: brand.logo,
      coverImage: brand.coverImage,
      paysOrigine: brand.paysOrigine,
      siteOfficiel: brand.siteOfficiel,
    };
  }
}
