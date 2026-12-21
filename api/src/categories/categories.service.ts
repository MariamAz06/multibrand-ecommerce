import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { Genre, ProductType } from '../common/enums.js';
import {
  DEFAULT_LOCALE,
  resolveLocalized,
  type Locale,
  type LocalizedString,
} from '../common/locale.js';
import { Category, type CategoryDocument } from './schemas/category.schema.js';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectModel(Category.name)
    private readonly categoryModel: Model<CategoryDocument>,
  ) {}

  async findAll(genre?: Genre, type?: ProductType, lang: Locale = DEFAULT_LOCALE) {
    const filter: Record<string, string> = {};
    if (genre) filter.genre = genre;
    if (type) filter.type = type;
    const items = await this.categoryModel
      .find(filter)
      .sort({ 'nom.fr': 1 })
      .lean()
      .exec();
    return items.map((c) => this.toPublic(c, lang));
  }

  async findBySlug(slug: string, lang: Locale = DEFAULT_LOCALE) {
    const category = await this.categoryModel.findOne({ slug }).lean().exec();
    if (!category) {
      throw new NotFoundException({
        code: 'CATEGORY_NOT_FOUND',
        message: `Catégorie « ${slug} » introuvable`,
      });
    }
    return this.toPublic(category, lang);
  }

  private toPublic(
    category: {
      _id: unknown;
      nom: LocalizedString;
      slug: string;
      genre: string;
      type: string;
      sousCategorie?: string;
    },
    lang: Locale,
  ) {
    return {
      _id: String(category._id),
      nom: resolveLocalized(category.nom, lang),
      slug: category.slug,
      genre: category.genre,
      type: category.type,
      sousCategorie: category.sousCategorie,
    };
  }
}
