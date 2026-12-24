/**
 * Seed catalogue marques internationales + i18n — npm run seed
 */
import 'dotenv/config';
import * as bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { BrandSchema } from '../brands/schemas/brand.schema.js';
import { CategorySchema } from '../categories/schemas/category.schema.js';
import { CouponSchema } from '../coupons/schemas/coupon.schema.js';
import { ProductSchema } from '../products/schemas/product.schema.js';
import { UserSchema } from '../users/schemas/user.schema.js';

const Brand = mongoose.model('Brand', BrandSchema);
const Category = mongoose.model('Category', CategorySchema);
const Product = mongoose.model('Product', ProductSchema);
const User = mongoose.model('User', UserSchema);
const Coupon = mongoose.model('Coupon', CouponSchema);

const L = (fr: string, en: string, ar: string) => ({ fr, en, ar });
const img = (id: string, w = 1200) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;

const brands = [
  {
    slug: 'zara',
    nom: L('Zara', 'Zara', 'زارا'),
    description: L(
      'Mode contemporaine femme et homme, tendances saisonnières.',
      'Contemporary womenswear and menswear, seasonal trends.',
      'أزياء معاصرة للنساء والرجال حسب الموسم.',
    ),
    coverImage: img('photo-1469334031218-e382a71b716b'),
    paysOrigine: 'Espagne',
    actif: true,
  },
  {
    slug: 'bershka',
    nom: L('Bershka', 'Bershka', 'بيرشكا'),
    description: L(
      'Streetwear jeune, coupes affirmées et pièces statement.',
      'Youth streetwear, bold cuts and statement pieces.',
      'ستريت وير شبابي وقصّات جريئة.',
    ),
    coverImage: img('photo-1515886657613-9f3515b0c78f'),
    paysOrigine: 'Espagne',
    actif: true,
  },
  {
    slug: 'mango',
    nom: L('Mango', 'Mango', 'مانجو'),
    description: L(
      'Élégance accessible : robes, manteaux et essentiels premium.',
      'Accessible elegance: dresses, coats and premium essentials.',
      'أناقة في المتناول: فساتين ومعاطف وأساسيات.',
    ),
    coverImage: img('photo-1490481651871-ab68de25d43d'),
    paysOrigine: 'Espagne',
    actif: true,
  },
  {
    slug: 'stradivarius',
    nom: L('Stradivarius', 'Stradivarius', 'ستراديفايوس'),
    description: L(
      'Looks féminins, matières fluides et silhouettes actuelles.',
      'Feminine looks, fluid fabrics and current silhouettes.',
      'إطلالات أنثوية وأقمشة انسيابية.',
    ),
    coverImage: img('photo-1483985988355-763728e1935b'),
    paysOrigine: 'Espagne',
    actif: true,
  },
  {
    slug: 'guess',
    nom: L('Guess', 'Guess', 'غيس'),
    description: L(
      'Denim iconique, logos et accessoires signature.',
      'Iconic denim, logos and signature accessories.',
      'دينم أيقوني وشعارات وإكسسوارات مميزة.',
    ),
    coverImage: img('photo-1541099649105-f69ad21f3246'),
    paysOrigine: 'États-Unis',
    actif: true,
  },
  {
    slug: 'lacoste',
    nom: L('Lacoste', 'Lacoste', 'لاكوست'),
    description: L(
      'Polo crocodile, sportswear chic et classiques intemporels.',
      'Crocodile polo, chic sportswear and timeless classics.',
      'بولو التمساح وسبورت شيك وكلاسيكيات خالدة.',
    ),
    coverImage: img('photo-1552374196-1ab2a1c593e8'),
    paysOrigine: 'France',
    actif: true,
  },
  {
    slug: 'armani',
    nom: L('Armani', 'Armani', 'أرماني'),
    description: L(
      'Tailoring italien, chemises et pièces formelles raffinées.',
      'Italian tailoring, shirts and refined formal pieces.',
      'تفصيل إيطالي وقمصان وقطع رسمية راقية.',
    ),
    coverImage: img('photo-1594938298603-c8148c4dae35'),
    paysOrigine: 'Italie',
    actif: true,
  },
  {
    slug: 'polo',
    nom: L('Polo Ralph Lauren', 'Polo Ralph Lauren', 'بولو رالف لورين'),
    description: L(
      'Preppy américain : polos, chinos et casual chic.',
      'American preppy: polos, chinos and casual chic.',
      'ستايل أمريكي: بولو وتشنو وكاجوال أنيق.',
    ),
    coverImage: img('photo-1617137968427-85924c800a22'),
    paysOrigine: 'États-Unis',
    actif: true,
  },
] as const;

const categoryDefs = [
  ['femme', 'vetements', 'Vêtements femme', 'Women clothing', 'ملابس نسائية'],
  ['femme', 'chaussures', 'Chaussures femme', 'Women shoes', 'أحذية نسائية'],
  ['femme', 'accessoires', 'Accessoires femme', 'Women accessories', 'إكسسوارات نسائية'],
  ['homme', 'vetements', 'Vêtements homme', 'Men clothing', 'ملابس رجالية'],
  ['homme', 'chaussures', 'Chaussures homme', 'Men shoes', 'أحذية رجالية'],
  ['homme', 'accessoires', 'Accessoires homme', 'Men accessories', 'إكسسوارات رجالية'],
  ['enfant', 'vetements', 'Vêtements enfant', 'Kids clothing', 'ملابس أطفال'],
  ['enfant', 'chaussures', 'Chaussures enfant', 'Kids shoes', 'أحذية أطفال'],
  ['enfant', 'accessoires', 'Accessoires enfant', 'Kids accessories', 'إكسسوارات أطفال'],
] as const;

type BrandSlug = (typeof brands)[number]['slug'];

const sizesSML = (skuBase: string, couleur: string, stocks: [number, number, number]) => [
  { taille: 'S', couleur, stock: stocks[0], sku: `${skuBase}-S` },
  { taille: 'M', couleur, stock: stocks[1], sku: `${skuBase}-M` },
  { taille: 'L', couleur, stock: stocks[2], sku: `${skuBase}-L` },
];

const products: Array<{
  titre: ReturnType<typeof L>;
  slug: string;
  description: ReturnType<typeof L>;
  brandSlug: BrandSlug;
  genre: 'femme' | 'homme' | 'enfant';
  type: 'vetements' | 'chaussures' | 'accessoires';
  sousCategorie?: string;
  prix: number;
  prixPromo?: number;
  images: string[];
  variantes: { taille: string; couleur: string; stock: number; sku: string }[];
  tags: string[];
  trancheAge?: '0-2' | '3-6' | '7-12';
  popularite: number;
}> = [
  // —— ZARA ——
  {
    titre: L('Blazer oversize noir', 'Black oversized blazer', 'بليزر أوفرسايز أسود'),
    slug: 'zara-blazer-oversize-noir',
    description: L(
      'Blazer structuré coupe oversize, épaulettes discrètes, parfait en total look.',
      'Structured oversized blazer with soft shoulders, ideal for a full look.',
      'بليزر منظم بقصة أوفرسايز مثالي لإطلالة كاملة.',
    ),
    brandSlug: 'zara',
    genre: 'femme',
    type: 'vetements',
    sousCategorie: 'blazers',
    prix: 299000,
    prixPromo: 249000,
    images: [
      img('photo-1591369822096-ffd140ec948f'),
      img('photo-1594938298603-c8148c4dae35'),
    ],
    variantes: [
      ...sizesSML('ZA-BLZ-NO', 'Noir', [6, 10, 4]),
      { taille: 'M', couleur: 'Beige', stock: 5, sku: 'ZA-BLZ-BE-M' },
    ],
    tags: ['blazer', 'bureau', 'zara'],
    popularite: 88,
  },
  {
    titre: L('Jean wide leg délavé', 'Washed wide-leg jeans', 'جينز واسع مغسول'),
    slug: 'zara-jean-wide-leg',
    description: L(
      'Jean 5 poches, coupe wide leg, denim mid-wash confortable.',
      '5-pocket wide-leg jeans in comfortable mid-wash denim.',
      'جينز بخمسة جيوب وقصة واسعة مريحة.',
    ),
    brandSlug: 'zara',
    genre: 'femme',
    type: 'vetements',
    sousCategorie: 'jeans',
    prix: 159000,
    images: [
      img('photo-1541099649105-f69ad21f3246'),
      img('photo-1582418702059-97ebafb35d09'),
    ],
    variantes: [
      { taille: '34', couleur: 'Bleu', stock: 7, sku: 'ZA-JWL-34' },
      { taille: '36', couleur: 'Bleu', stock: 12, sku: 'ZA-JWL-36' },
      { taille: '38', couleur: 'Bleu', stock: 9, sku: 'ZA-JWL-38' },
      { taille: '40', couleur: 'Bleu', stock: 3, sku: 'ZA-JWL-40' },
    ],
    tags: ['jean', 'denim', 'zara'],
    popularite: 92,
  },
  {
    titre: L('Chemise lin homme', 'Men linen shirt', 'قميص كتان رجالي'),
    slug: 'zara-chemise-lin-homme',
    description: L(
      'Chemise en lin mélangé, coupe relaxed, col italien.',
      'Blend linen shirt, relaxed fit, Italian collar.',
      'قميص من مزيج الكتان بقصة مريحة.',
    ),
    brandSlug: 'zara',
    genre: 'homme',
    type: 'vetements',
    sousCategorie: 'chemises',
    prix: 129000,
    images: [
      img('photo-1596755094514-f87e34085b2c'),
      img('photo-1602810318383-e386cc2a3ccf'),
    ],
    variantes: sizesSML('ZA-CHL-BL', 'Blanc', [8, 11, 6]),
    tags: ['chemise', 'été', 'zara'],
    popularite: 71,
  },

  // —— BERSHKA ——
  {
    titre: L('Cargo parachute kaki', 'Khaki parachute cargos', 'بناطيل كارغو كاكي'),
    slug: 'bershka-cargo-parachute',
    description: L(
      'Pantalon cargo parachute, poches latérales, taille élastique.',
      'Parachute cargo pants with side pockets and elastic waist.',
      'بنطلون كارغو بجيوب جانبية وخصر مرن.',
    ),
    brandSlug: 'bershka',
    genre: 'femme',
    type: 'vetements',
    sousCategorie: 'pantalons',
    prix: 119000,
    images: [
      img('photo-1509631179647-0177331693ae'),
      img('photo-1515886657613-9f3515b0c78f'),
    ],
    variantes: [
      { taille: 'XS', couleur: 'Kaki', stock: 5, sku: 'BE-CAR-XS' },
      { taille: 'S', couleur: 'Kaki', stock: 9, sku: 'BE-CAR-S' },
      { taille: 'M', couleur: 'Kaki', stock: 8, sku: 'BE-CAR-M' },
      { taille: 'L', couleur: 'Noir', stock: 4, sku: 'BE-CAR-L-NO' },
    ],
    tags: ['cargo', 'street', 'bershka'],
    popularite: 79,
  },
  {
    titre: L('Top corset satin', 'Satin corset top', 'توب كورسيه ساتان'),
    slug: 'bershka-top-corset-satin',
    description: L(
      'Top façon corset en satin, bretelles fines, dos laçage.',
      'Satin corset-style top with thin straps and lace-up back.',
      'توب كورسيه ساتان بأشرطة رفيعة ورباط خلفي.',
    ),
    brandSlug: 'bershka',
    genre: 'femme',
    type: 'vetements',
    sousCategorie: 'tops',
    prix: 89000,
    prixPromo: 69000,
    images: [
      img('photo-1566174053879-31528523f8ae'),
      img('photo-1515372039744-b8f02a3ae446'),
    ],
    variantes: sizesSML('BE-COR-NO', 'Noir', [7, 10, 5]),
    tags: ['top', 'soirée', 'bershka'],
    popularite: 84,
  },
  {
    titre: L('Bottines chelsea noires', 'Black chelsea boots', 'بوتات تشيلسي سوداء'),
    slug: 'bershka-bottines-chelsea',
    description: L(
      'Bottines chelsea en simili cuir, semelle track, enfilage facile.',
      'Faux-leather chelsea boots with track sole, easy slip-on.',
      'بوتات تشيلسي سهلة الارتداء بنعل سميك.',
    ),
    brandSlug: 'bershka',
    genre: 'femme',
    type: 'chaussures',
    sousCategorie: 'bottines',
    prix: 179000,
    images: [
      img('photo-1543163521-1bf539c55dd2'),
      img('photo-1608256246200-53e635b5b65f'),
    ],
    variantes: [
      { taille: '37', couleur: 'Noir', stock: 4, sku: 'BE-CH-37' },
      { taille: '38', couleur: 'Noir', stock: 8, sku: 'BE-CH-38' },
      { taille: '39', couleur: 'Noir', stock: 6, sku: 'BE-CH-39' },
      { taille: '40', couleur: 'Noir', stock: 2, sku: 'BE-CH-40' },
    ],
    tags: ['bottines', 'bershka'],
    popularite: 66,
  },

  // —— MANGO ——
  {
    titre: L('Robe midi satinée', 'Satin midi dress', 'فستان ميدي ساتان'),
    slug: 'mango-robe-midi-satin',
    description: L(
      'Robe midi fluide en satin, encolure drapée, fente latérale.',
      'Fluid satin midi dress with draped neckline and side slit.',
      'فستان ميدي ساتان بياقة منسابة وشق جانبي.',
    ),
    brandSlug: 'mango',
    genre: 'femme',
    type: 'vetements',
    sousCategorie: 'robes',
    prix: 279000,
    prixPromo: 229000,
    images: [
      img('photo-1595777457583-95e059d581b8'),
      img('photo-1572804013309-59a88b7e92f1'),
      img('photo-1594633312681-425c7b97ccd1'),
    ],
    variantes: [
      ...sizesSML('MG-RMS-BE', 'Beige', [5, 9, 4]),
      { taille: 'M', couleur: 'Noir', stock: 6, sku: 'MG-RMS-NO-M' },
      { taille: 'L', couleur: 'Noir', stock: 0, sku: 'MG-RMS-NO-L' },
    ],
    tags: ['robe', 'soirée', 'mango'],
    popularite: 95,
  },
  {
    titre: L('Manteau laine camel', 'Camel wool coat', 'معطف صوف جمل'),
    slug: 'mango-manteau-laine-camel',
    description: L(
      'Manteau long en mélange laine, col tailleur, ceinture assortie.',
      'Long wool-blend coat with notched lapels and matching belt.',
      'معطف طويل من مزيج الصوف بحزام مطابق.',
    ),
    brandSlug: 'mango',
    genre: 'femme',
    type: 'vetements',
    sousCategorie: 'manteaux',
    prix: 499000,
    images: [
      img('photo-1539533018447-63fcce2678e3'),
      img('photo-1548624313-0396c75e4b1a'),
    ],
    variantes: sizesSML('MG-MLC-CA', 'Camel', [3, 6, 3]),
    tags: ['manteau', 'hiver', 'mango'],
    popularite: 77,
  },
  {
    titre: L('Sac cabas cuir', 'Leather tote bag', 'حقيبة كاباس جلد'),
    slug: 'mango-sac-cabas-cuir',
    description: L(
      'Grand cabas en cuir grainé, anses doubles, poche intérieure zippée.',
      'Large grained-leather tote with dual handles and zip inner pocket.',
      'حقيبة كاباس كبيرة من الجلد المحبب.',
    ),
    brandSlug: 'mango',
    genre: 'femme',
    type: 'accessoires',
    sousCategorie: 'sacs',
    prix: 349000,
    images: [
      img('photo-1584917865442-de89df76afd3'),
      img('photo-1548036328-c9fa89d128fa'),
    ],
    variantes: [
      { taille: 'Unique', couleur: 'Cognac', stock: 5, sku: 'MG-CAB-CO' },
      { taille: 'Unique', couleur: 'Noir', stock: 4, sku: 'MG-CAB-NO' },
    ],
    tags: ['sac', 'cuir', 'mango'],
    popularite: 58,
  },

  // —— STRADIVARIUS ——
  {
    titre: L('Jupe plissée midi', 'Pleated midi skirt', 'تنورة ميدي مطوية'),
    slug: 'stradivarius-jupe-plissee',
    description: L(
      'Jupe midi plissée, taille haute élastique, tombé fluide.',
      'Pleated midi skirt with high elastic waist and fluid drape.',
      'تنورة ميدي مطوية بخصر مرن عالٍ.',
    ),
    brandSlug: 'stradivarius',
    genre: 'femme',
    type: 'vetements',
    sousCategorie: 'jupes',
    prix: 99000,
    images: [
      img('photo-1583496661160-fb5886a0aaaa'),
      img('photo-1496747611176-843222e1e57c'),
    ],
    variantes: [
      { taille: 'S', couleur: 'Noir', stock: 8, sku: 'ST-JP-S-NO' },
      { taille: 'M', couleur: 'Noir', stock: 10, sku: 'ST-JP-M-NO' },
      { taille: 'L', couleur: 'Beige', stock: 6, sku: 'ST-JP-L-BE' },
    ],
    tags: ['jupe', 'stradivarius'],
    popularite: 73,
  },
  {
    titre: L('Chemise fluide rayée', 'Fluid striped shirt', 'قميص مخطط انسيابي'),
    slug: 'stradivarius-chemise-rayee',
    description: L(
      'Chemise oversize en viscose, rayures verticales, manches longues.',
      'Oversized viscose shirt with vertical stripes and long sleeves.',
      'قميص أوفرسايز مخطط بأكمام طويلة.',
    ),
    brandSlug: 'stradivarius',
    genre: 'femme',
    type: 'vetements',
    sousCategorie: 'chemises',
    prix: 79000,
    prixPromo: 59000,
    images: [
      img('photo-1434389677669-e08b4cac3105'),
      img('photo-1485462537746-965f33f7f6a7'),
    ],
    variantes: sizesSML('ST-CHR-BL', 'Blanc', [9, 12, 7]),
    tags: ['chemise', 'stradivarius'],
    popularite: 68,
  },

  // —— GUESS ——
  {
    titre: L('Jean skinny stretch logo', 'Logo skinny stretch jeans', 'جينز سكيني ستريتش'),
    slug: 'guess-jean-skinny-logo',
    description: L(
      'Jean skinny stretch mid-rise, badge logo Guess, denim stretch.',
      'Mid-rise stretch skinny jeans with Guess logo badge.',
      'جينز سكيني مطاطي مع شارة غيس.',
    ),
    brandSlug: 'guess',
    genre: 'femme',
    type: 'vetements',
    sousCategorie: 'jeans',
    prix: 289000,
    images: [
      img('photo-1541099649105-f69ad21f3246'),
      img('photo-1475178626620-a4d074967452'),
    ],
    variantes: [
      { taille: '25', couleur: 'Noir', stock: 4, sku: 'GU-JS-25' },
      { taille: '26', couleur: 'Noir', stock: 7, sku: 'GU-JS-26' },
      { taille: '27', couleur: 'Bleu', stock: 8, sku: 'GU-JS-27-BL' },
      { taille: '28', couleur: 'Bleu', stock: 5, sku: 'GU-JS-28-BL' },
    ],
    tags: ['jean', 'guess', 'logo'],
    popularite: 81,
  },
  {
    titre: L('Sac bandoulière logo', 'Logo crossbody bag', 'حقيبة كتف بشعار'),
    slug: 'guess-sac-bandouliere-logo',
    description: L(
      'Sac bandoulière monogramme, bandoulière chaîne, fermoir doré.',
      'Monogram crossbody with chain strap and gold-tone clasp.',
      'حقيبة كتف مونوغرام بحزام سلسلة.',
    ),
    brandSlug: 'guess',
    genre: 'femme',
    type: 'accessoires',
    sousCategorie: 'sacs',
    prix: 399000,
    images: [
      img('photo-1566150905458-1bf1fc113f0d'),
      img('photo-1584917865442-de89df76afd3'),
    ],
    variantes: [
      { taille: 'Unique', couleur: 'Noir', stock: 6, sku: 'GU-SBL-NO' },
      { taille: 'Unique', couleur: 'Beige', stock: 3, sku: 'GU-SBL-BE' },
    ],
    tags: ['sac', 'guess'],
    popularite: 74,
  },
  {
    titre: L('T-shirt logo triangle', 'Triangle logo tee', 'تيشيرت شعار مثلث'),
    slug: 'guess-tshirt-logo-homme',
    description: L(
      'T-shirt coton jersey, logo triangle poitrine, coupe regular.',
      'Cotton jersey tee with chest triangle logo, regular fit.',
      'تيشيرت قطن بشعار مثلث على الصدر.',
    ),
    brandSlug: 'guess',
    genre: 'homme',
    type: 'vetements',
    sousCategorie: 'tshirts',
    prix: 149000,
    images: [
      img('photo-1521572163474-6864f9cf17ab'),
      img('photo-1583743814966-8936f5b7be1a'),
    ],
    variantes: [
      ...sizesSML('GU-TSH-BL', 'Blanc', [10, 14, 8]),
      { taille: 'L', couleur: 'Noir', stock: 6, sku: 'GU-TSH-NO-L' },
      { taille: 'XL', couleur: 'Noir', stock: 4, sku: 'GU-TSH-NO-XL' },
    ],
    tags: ['tshirt', 'guess'],
    popularite: 70,
  },

  // —— LACOSTE ——
  {
    titre: L('Polo classic fit crocodile', 'Classic fit crocodile polo', 'بولو كلاسيك تمساح'),
    slug: 'lacoste-polo-classic',
    description: L(
      'Polo L.12.12 en petit piqué, coupe classic, crocodile brodé.',
      'L.12.12 petit-piqué polo, classic fit, embroidered crocodile.',
      'بولو L.12.12 بقصة كلاسيك وتمساح مطرز.',
    ),
    brandSlug: 'lacoste',
    genre: 'homme',
    type: 'vetements',
    sousCategorie: 'polos',
    prix: 329000,
    images: [
      img('photo-1586363104862-3a5e2ab60d99'),
      img('photo-1618354691373-d851c5c3a990'),
    ],
    variantes: [
      { taille: 'M', couleur: 'Blanc', stock: 9, sku: 'LA-PO-M-BL' },
      { taille: 'L', couleur: 'Blanc', stock: 11, sku: 'LA-PO-L-BL' },
      { taille: 'XL', couleur: 'Marine', stock: 7, sku: 'LA-PO-XL-MA' },
      { taille: 'L', couleur: 'Vert', stock: 5, sku: 'LA-PO-L-VE' },
      { taille: 'M', couleur: 'Noir', stock: 8, sku: 'LA-PO-M-NO' },
    ],
    tags: ['polo', 'lacoste', 'classique'],
    popularite: 97,
  },
  {
    titre: L('Sweat capuche crocodile', 'Crocodile hoodie', 'هودي تمساح'),
    slug: 'lacoste-sweat-capuche',
    description: L(
      'Sweat à capuche molleton, logo crocodile poitrine, poche kangourou.',
      'Fleece hoodie with chest crocodile logo and kangaroo pocket.',
      'هودي فليس بشعار تمساح وجيب كنغر.',
    ),
    brandSlug: 'lacoste',
    genre: 'homme',
    type: 'vetements',
    sousCategorie: 'sweats',
    prix: 379000,
    images: [
      img('photo-1556821840-3a63f95609a7'),
      img('photo-1578768079052-aa76e52ff62e'),
    ],
    variantes: sizesSML('LA-SW-GR', 'Gris', [6, 9, 5]),
    tags: ['sweat', 'lacoste'],
    popularite: 82,
  },
  {
    titre: L('Baskets Court-Master', 'Court-Master sneakers', 'أحذية كورت ماستر'),
    slug: 'lacoste-baskets-court-master',
    description: L(
      'Baskets tennis en cuir, semelle caoutchouc, branding latéral.',
      'Leather tennis sneakers with rubber sole and side branding.',
      'أحذية تنس جلد بنعل مطاط وشعار جانبي.',
    ),
    brandSlug: 'lacoste',
    genre: 'homme',
    type: 'chaussures',
    sousCategorie: 'baskets',
    prix: 449000,
    images: [
      img('photo-1460353581641-37baddab0fa2'),
      img('photo-1549298916-b41d501d3772'),
    ],
    variantes: [
      { taille: '41', couleur: 'Blanc', stock: 4, sku: 'LA-CM-41' },
      { taille: '42', couleur: 'Blanc', stock: 7, sku: 'LA-CM-42' },
      { taille: '43', couleur: 'Blanc', stock: 5, sku: 'LA-CM-43' },
      { taille: '44', couleur: 'Blanc', stock: 3, sku: 'LA-CM-44' },
    ],
    tags: ['baskets', 'lacoste'],
    popularite: 76,
  },
  {
    titre: L('Polo enfant crocodile', 'Kids crocodile polo', 'بولو أطفال تمساح'),
    slug: 'lacoste-polo-enfant',
    description: L(
      'Polo enfant petit piqué, crocodile brodé, coupe regular.',
      'Kids petit-piqué polo with embroidered crocodile, regular fit.',
      'بولو أطفال بتمساح مطرز وقصة عادية.',
    ),
    brandSlug: 'lacoste',
    genre: 'enfant',
    type: 'vetements',
    sousCategorie: 'polos',
    prix: 189000,
    images: [
      img('photo-1519238263530-99bdd11df2ea'),
      img('photo-1503919545889-aef636e10ad4'),
    ],
    variantes: [
      { taille: '6A', couleur: 'Blanc', stock: 8, sku: 'LA-PE-6A' },
      { taille: '8A', couleur: 'Marine', stock: 6, sku: 'LA-PE-8A' },
      { taille: '10A', couleur: 'Vert', stock: 5, sku: 'LA-PE-10A' },
    ],
    tags: ['polo', 'enfant', 'lacoste'],
    trancheAge: '7-12',
    popularite: 63,
  },

  // —— ARMANI ——
  {
    titre: L('Chemise oxford slim', 'Slim oxford shirt', 'قميص أكسفورد سليم'),
    slug: 'armani-chemise-oxford-slim',
    description: L(
      'Chemise oxford coton, coupe slim, boutonnière contrastée.',
      'Cotton oxford shirt, slim fit, contrast placket detail.',
      'قميص أكسفورد قطن بقصة سليم.',
    ),
    brandSlug: 'armani',
    genre: 'homme',
    type: 'vetements',
    sousCategorie: 'chemises',
    prix: 459000,
    images: [
      img('photo-1602810318383-e386cc2a3ccf'),
      img('photo-1598033129183-c4f50c736f10'),
    ],
    variantes: [
      { taille: 'M', couleur: 'Blanc', stock: 6, sku: 'AR-OX-M-BL' },
      { taille: 'L', couleur: 'Blanc', stock: 8, sku: 'AR-OX-L-BL' },
      { taille: 'L', couleur: 'Bleu', stock: 5, sku: 'AR-OX-L-BE' },
      { taille: 'XL', couleur: 'Bleu', stock: 3, sku: 'AR-OX-XL-BE' },
    ],
    tags: ['chemise', 'armani', 'formel'],
    popularite: 69,
  },
  {
    titre: L('Veste costume navy', 'Navy suit jacket', 'جاكيت بدلة كحلي'),
    slug: 'armani-veste-costume-navy',
    description: L(
      'Veste de costume laine stretch, deux boutons, poche poitrine.',
      'Two-button stretch wool suit jacket with breast pocket.',
      'جاكيت بدلة صوف مطاطي بزرين.',
    ),
    brandSlug: 'armani',
    genre: 'homme',
    type: 'vetements',
    sousCategorie: 'vestes',
    prix: 1299000,
    images: [
      img('photo-1507679799987-c73779587ccf'),
      img('photo-1594938298603-c8148c4dae35'),
    ],
    variantes: [
      { taille: '48', couleur: 'Marine', stock: 2, sku: 'AR-VC-48' },
      { taille: '50', couleur: 'Marine', stock: 4, sku: 'AR-VC-50' },
      { taille: '52', couleur: 'Marine', stock: 3, sku: 'AR-VC-52' },
    ],
    tags: ['costume', 'armani', 'formel'],
    popularite: 55,
  },
  {
    titre: L('Ceinture cuir logo', 'Leather logo belt', 'حزام جلد بشعار'),
    slug: 'armani-ceinture-cuir',
    description: L(
      'Ceinture cuir pleine fleur, boucle logo dorée, largeur 3 cm.',
      'Full-grain leather belt with gold-tone logo buckle, 3 cm wide.',
      'حزام جلد كامل مع إبزيم شعار ذهبي.',
    ),
    brandSlug: 'armani',
    genre: 'homme',
    type: 'accessoires',
    sousCategorie: 'ceintures',
    prix: 289000,
    images: [
      img('photo-1614252369475-531eba835eb1'),
      img('photo-1553062407-98eeb64c6a62'),
    ],
    variantes: [
      { taille: '95', couleur: 'Noir', stock: 5, sku: 'AR-CE-95' },
      { taille: '100', couleur: 'Noir', stock: 6, sku: 'AR-CE-100' },
      { taille: '105', couleur: 'Marron', stock: 3, sku: 'AR-CE-105-MA' },
    ],
    tags: ['ceinture', 'armani'],
    popularite: 48,
  },

  // —— POLO RALPH LAUREN ——
  {
    titre: L('Polo mesh custom slim', 'Custom slim mesh polo', 'بولو ميش سليم'),
    slug: 'polo-mesh-custom-slim',
    description: L(
      'Polo mesh coton, coupe custom slim, pony brodé, ourlet fendu.',
      'Cotton mesh polo, custom slim fit, embroidered pony, vented hem.',
      'بولو ميش قطن بقصة سليم وحصان مطرز.',
    ),
    brandSlug: 'polo',
    genre: 'homme',
    type: 'vetements',
    sousCategorie: 'polos',
    prix: 359000,
    images: [
      img('photo-1581655353564-df123a1eb820'),
      img('photo-1618354691373-d851c5c3a990'),
    ],
    variantes: [
      { taille: 'M', couleur: 'Marine', stock: 8, sku: 'PO-MS-M-MA' },
      { taille: 'L', couleur: 'Marine', stock: 10, sku: 'PO-MS-L-MA' },
      { taille: 'L', couleur: 'Rouge', stock: 6, sku: 'PO-MS-L-RO' },
      { taille: 'XL', couleur: 'Blanc', stock: 5, sku: 'PO-MS-XL-BL' },
    ],
    tags: ['polo', 'ralph-lauren'],
    popularite: 90,
  },
  {
    titre: L('Chino stretch classic', 'Classic stretch chinos', 'تشينو ستريتش كلاسيك'),
    slug: 'polo-chino-stretch',
    description: L(
      'Chino coton stretch, coupe droite, taille mi-haute.',
      'Stretch cotton chinos, straight fit, mid-rise waist.',
      'تشينو قطن مطاطي بقصة مستقيمة.',
    ),
    brandSlug: 'polo',
    genre: 'homme',
    type: 'vetements',
    sousCategorie: 'pantalons',
    prix: 399000,
    images: [
      img('photo-1473966968600-fa801b869a1a'),
      img('photo-1624378439575-d8705ad7ae80'),
    ],
    variantes: [
      { taille: '30', couleur: 'Beige', stock: 5, sku: 'PO-CH-30-BE' },
      { taille: '32', couleur: 'Beige', stock: 9, sku: 'PO-CH-32-BE' },
      { taille: '34', couleur: 'Marine', stock: 7, sku: 'PO-CH-34-MA' },
      { taille: '36', couleur: 'Marine', stock: 4, sku: 'PO-CH-36-MA' },
    ],
    tags: ['chino', 'polo'],
    popularite: 72,
  },
  {
    titre: L('Casquette chino cotton', 'Chino cotton cap', 'قبعة قطن تشينو'),
    slug: 'polo-casquette-chino',
    description: L(
      'Casquette baseball coton chino, pony brodé, réglage métallique.',
      'Chino cotton baseball cap with embroidered pony and metal clasp.',
      'قبعة بيسبول قطن مع حصان مطرز.',
    ),
    brandSlug: 'polo',
    genre: 'homme',
    type: 'accessoires',
    sousCategorie: 'casquettes',
    prix: 129000,
    images: [
      img('photo-1588850561407-ed78c282e89b'),
      img('photo-1521369909029-2afed882baee'),
    ],
    variantes: [
      { taille: 'Unique', couleur: 'Marine', stock: 12, sku: 'PO-CAP-MA' },
      { taille: 'Unique', couleur: 'Noir', stock: 8, sku: 'PO-CAP-NO' },
      { taille: 'Unique', couleur: 'Beige', stock: 6, sku: 'PO-CAP-BE' },
    ],
    tags: ['casquette', 'polo'],
    popularite: 61,
  },
  {
    titre: L('Sweat pony enfant', 'Kids pony sweatshirt', 'سويت حصان للأطفال'),
    slug: 'polo-sweat-enfant',
    description: L(
      'Sweat molleton enfant, pony brodé, col rond.',
      'Kids fleece sweatshirt with embroidered pony and crew neck.',
      'سويت فليس للأطفال بحصان مطرز.',
    ),
    brandSlug: 'polo',
    genre: 'enfant',
    type: 'vetements',
    sousCategorie: 'sweats',
    prix: 219000,
    prixPromo: 189000,
    images: [
      img('photo-1503454537195-1dcabb73ffb9'),
      img('photo-1519238263530-99bdd11df2ea'),
    ],
    variantes: [
      { taille: '4A', couleur: 'Gris', stock: 7, sku: 'PO-SE-4A' },
      { taille: '6A', couleur: 'Marine', stock: 9, sku: 'PO-SE-6A' },
      { taille: '8A', couleur: 'Rouge', stock: 5, sku: 'PO-SE-8A' },
    ],
    tags: ['sweat', 'enfant', 'polo'],
    trancheAge: '3-6',
    popularite: 64,
  },
];

async function seed() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI manquant dans .env');

  // Garde-fou : le seed ne doit jamais tourner par accident sur une base de production.
  if (process.env.NODE_ENV === 'production' && process.env.SEED_FORCE !== 'true') {
    throw new Error(
      'Seed refusé avec NODE_ENV=production (définir SEED_FORCE=true pour forcer).',
    );
  }
  const reset = process.argv.includes('--reset');

  await mongoose.connect(uri);
  console.log('Connecté à MongoDB');

  // Par défaut : upsert par slug (relançable sans perdre commandes, stock, avis…).
  // `--reset` : repart d'un catalogue vierge (marques, catégories, produits).
  if (reset) {
    await Promise.all([
      Brand.deleteMany({}),
      Category.deleteMany({}),
      Product.deleteMany({}),
    ]);
    console.log('Catalogue réinitialisé (--reset)');
  }

  await Brand.bulkWrite(
    brands.map((b) => ({
      updateOne: {
        filter: { slug: b.slug },
        update: { $set: b },
        upsert: true,
      },
    })),
  );
  const insertedBrands = await Brand.find({
    slug: { $in: brands.map((b) => b.slug) },
  }).exec();
  const brandBySlug = Object.fromEntries(
    insertedBrands.map((b) => [b.slug, b]),
  );

  await Category.bulkWrite(
    categoryDefs.map(([genre, type, fr, en, ar]) => ({
      updateOne: {
        filter: { slug: `${genre}-${type}` },
        update: { $set: { nom: L(fr, en, ar), slug: `${genre}-${type}`, genre, type } },
        upsert: true,
      },
    })),
  );

  await Product.bulkWrite(
    products.map((p) => {
      const brand = brandBySlug[p.brandSlug];
      if (!brand) throw new Error(`Marque manquante: ${p.brandSlug}`);
      return {
        updateOne: {
          filter: { slug: p.slug },
          update: {
            $set: {
              titre: p.titre,
              slug: p.slug,
              description: p.description,
              brandId: brand._id,
              brandSlug: brand.slug,
              brandNom: brand.nom,
              brandActif: brand.actif !== false,
              genre: p.genre,
              type: p.type,
              sousCategorie: p.sousCategorie,
              prix: p.prix,
              prixPromo: p.prixPromo,
              images: p.images,
              tags: p.tags,
              trancheAge: p.trancheAge,
              actif: true,
            },
            // Le stock et la popularité vivent : un re-seed ne les remet pas à zéro.
            $setOnInsert: { variantes: p.variantes, popularite: p.popularite },
          },
          upsert: true,
        },
      };
    }),
  );

  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (Boolean(adminEmail) !== Boolean(adminPassword)) {
    throw new Error('ADMIN_EMAIL et ADMIN_PASSWORD doivent être définis ensemble');
  }
  if (adminEmail && adminPassword) {
    const adminHash = await bcrypt.hash(adminPassword, 10);
    await User.findOneAndUpdate(
      { email: adminEmail },
      {
        $set: {
          email: adminEmail,
          passwordHash: adminHash,
          nom: process.env.ADMIN_NAME?.trim() || 'Administrateur',
          role: 'admin',
        },
        // Ne pas écraser adresses / favoris / points d'un compte existant
        $setOnInsert: { adresses: [], favoris: [] },
      },
      { upsert: true, returnDocument: 'after' },
    );
  }

  await Coupon.findOneAndUpdate(
    { code: 'BIENVENUE10' },
    {
      $set: {
        code: 'BIENVENUE10',
        type: 'percent',
        valeur: 10,
        minSousTotal: 50000,
        maxUses: 1000,
        actif: true,
      },
      // Le compteur d'utilisations n'est jamais remis à 0 par un re-seed
      $setOnInsert: { usedCount: 0 },
    },
    { upsert: true, returnDocument: 'after' },
  );

  console.log(
    `Seed OK : ${brands.length} marques, ${categoryDefs.length} catégories, ${products.length} produits, compte admin ${adminEmail ? 'créé/mis à jour' : 'non modifié'}, coupon BIENVENUE10`,
  );
  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
