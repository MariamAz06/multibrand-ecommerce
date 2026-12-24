/** Genres et types de catégorie du catalogue */
export type Genre = "femme" | "homme" | "enfant";
export type ProductType = "vetements" | "chaussures" | "accessoires";
export type TrancheAge = "0-2" | "3-6" | "7-12";
export type ProductSort =
  "nouveautes" | "prix_asc" | "prix_desc" | "popularite";
export type AppLang = "fr" | "en" | "ar";

export interface CartItem {
  /** Id local (uuid) — miroir de l'item serveur si sync */
  id: string;
  productId: string;
  variantSku: string;
  quantite: number;
  taille: string;
  couleur: string;
  prix: number;
  titre: string;
  slug: string;
  image?: string | null;
  genre: Genre;
  type: ProductType;
  marque: string;
  /** Stock de la variante au dernier échange avec l'API */
  stock?: number;
}

export interface CartResponse {
  sessionId?: string;
  items: Array<{
    _id: string;
    productId: string;
    variantSku: string;
    quantite: number;
    taille: string;
    couleur: string;
    stock: number;
    prix: number;
    titre: string;
    slug: string;
    image: string | null;
    genre: Genre;
    type: ProductType;
    marque: string;
    lineTotal: number;
  }>;
  sousTotal: number;
  count: number;
}

export interface UserAddress {
  label: string;
  adresse: string;
  gouvernorat: string;
  telephone?: string;
  isDefault: boolean;
}

export interface User {
  _id: string;
  email: string;
  nom: string;
  telephone: string | null;
  role: "client" | "admin";
  adresses: UserAddress[];
  favoris: string[];
  pointsFidelite?: number;
}

export interface CreateOrderPayload {
  invite: {
    nom: string;
    telephone: string;
    adresse: string;
    gouvernorat: string;
    email?: string;
    notes?: string;
  };
  items: Array<{
    productId: string;
    variantSku: string;
    quantite: number;
  }>;
  lang?: AppLang;
  couponCode?: string;
  paiement?: "cod" | "online";
  pointsUtilises?: number;
}

export interface QuotePayload {
  items: CreateOrderPayload["items"];
  gouvernorat?: string;
  couponCode?: string;
  pointsUtilises?: number;
}

export interface Quote {
  sousTotal: number;
  remise: number;
  couponCode: string | null;
  pointsUtilises: number;
  remiseFidelite: number;
  fraisLivraison: number;
  total: number;
  pointsGagnes: number;
  soldePoints: number;
}

export interface Order {
  _id: string;
  numero: string;
  userId?: string | null;
  invite: CreateOrderPayload["invite"];
  items: Array<{
    titre: string;
    slug: string;
    variantSku: string;
    taille: string;
    couleur: string;
    prix: number;
    quantite: number;
    image?: string;
  }>;
  sousTotal: number;
  remise?: number;
  couponCode?: string | null;
  fraisLivraison: number;
  total: number;
  paiement: string;
  paiementStatut?: string | null;
  paiementRef?: string | null;
  paymentUrl?: string;
  statut: string;
  transporteur?: string | null;
  suiviNumero?: string | null;
  pointsUtilises?: number;
  remiseFidelite?: number;
  pointsGagnes?: number;
  annulable?: boolean;
  historiqueStatuts?: Array<{
    statut: string;
    at?: string;
    note?: string;
  }>;
  createdAt?: string;
}

export interface AdminDashboard {
  commandes: number;
  chiffreAffaires: number;
  ruptures: number;
}

export interface AdminAdvancedStats {
  jours: number;
  periode: { ca: number; commandes: number; panierMoyen: number };
  precedente: { ca: number; commandes: number; panierMoyen: number };
  evolution: { ca: number; commandes: number; panierMoyen: number };
  serie: Array<{ date: string; ca: number; commandes: number }>;
  topProduits: Array<{
    slug: string;
    titre: string;
    image?: string;
    quantite: number;
    ca: number;
  }>;
  statuts: Record<string, number>;
  gouvernorats: Array<{ gouvernorat: string; commandes: number; ca: number }>;
  paiements: Record<string, number>;
  nouveauxClients: number;
  annulees: number;
  fidelite: { pointsUtilises: number; remiseTotale: number };
}

export interface StockOverviewItem {
  productId: string;
  slug: string;
  titre: string;
  marque: string;
  image?: string;
  sku: string;
  taille: string;
  couleur: string;
  stock: number;
  abonnes: number;
  niveau: "rupture" | "bas";
}

export interface StockOverview {
  seuil: number;
  ruptures: number;
  stockBas: number;
  abonnesEnAttente: number;
  items: StockOverviewItem[];
}

export interface AdminUser {
  _id: string;
  email: string;
  nom: string;
  telephone: string | null;
  role: "client" | "admin";
  actif: boolean;
  pointsFidelite: number;
  commandes: number;
  depense: number;
  createdAt?: string;
}

export interface AdminReview {
  _id: string;
  productSlug: string;
  productTitre: string;
  auteur: string;
  note: number;
  titre: string | null;
  commentaire: string;
  verifie: boolean;
  visible: boolean;
  createdAt?: string;
}

export interface AdminBrandPayload {
  nom: LocalizedText;
  slug?: string;
  description: LocalizedText;
  logo?: string;
  coverImage?: string;
  paysOrigine?: string;
  siteOfficiel?: string;
  actif?: boolean;
}

export interface AdminBrand {
  _id: string;
  slug: string;
  nom: LocalizedText | string;
  description: LocalizedText | string;
  logo?: string;
  coverImage?: string;
  paysOrigine?: string;
  siteOfficiel?: string;
  actif?: boolean;
}

export interface Review {
  _id: string;
  auteur: string;
  note: number;
  titre: string | null;
  commentaire: string;
  verifie: boolean;
  createdAt?: string;
}

export interface ReviewSummary {
  moyenne: number;
  total: number;
  /** Avis portant le badge « Achat vérifié » */
  verifies?: number;
  distribution: Record<string, number>;
}

export type ReviewSort = "recent" | "top";

export interface ReviewsPage {
  summary: ReviewSummary;
  items: Review[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface MyReview {
  review: {
    _id: string;
    note: number;
    titre: string | null;
    commentaire: string;
    visible: boolean;
  } | null;
  peutVerifier: boolean;
}

export interface RelatedProducts {
  similaires: ProductCard[];
  completerLook: ProductCard[];
}

export interface LoyaltySummary {
  points: number;
  valeurPoint: number;
  valeurMillimes: number;
  gainParTnd: number;
  historique: Array<{
    delta: number;
    type: "earn" | "redeem" | "refund" | "adjust";
    numero?: string;
    at: string;
  }>;
}

export interface LocalizedText {
  fr: string;
  en: string;
  ar: string;
}

export interface AdminProduct {
  _id: string;
  titre: LocalizedText | string;
  slug: string;
  description?: LocalizedText | string;
  brandId: string;
  brandSlug?: string;
  brandNom?: LocalizedText | string;
  genre: Genre;
  type: ProductType;
  prix: number;
  prixPromo?: number;
  images: string[];
  variantes: ProductVariant[];
  actif: boolean;
  updatedAt?: string;
}

export interface AdminCoupon {
  _id: string;
  code: string;
  type: "percent" | "fixed";
  valeur: number;
  minSousTotal: number;
  maxUses: number;
  usedCount: number;
  actif: boolean;
  expiresAt?: string;
}

export interface CreateAdminProductPayload {
  titre: LocalizedText;
  slug: string;
  description: LocalizedText;
  brandId: string;
  genre: Genre;
  type: ProductType;
  prix: number;
  prixPromo?: number;
  images: string[];
  variantes: ProductVariant[];
  actif?: boolean;
}

export type UpdateAdminCouponPayload = Partial<CreateAdminCouponPayload>;

export interface CreateAdminCouponPayload {
  code: string;
  type: "percent" | "fixed";
  valeur: number;
  minSousTotal?: number;
  maxUses?: number;
  actif?: boolean;
  /** Date ISO ; chaîne vide ou null pour retirer l'expiration (mise à jour) */
  expiresAt?: string | null;
}

export interface ProductVariant {
  taille: string;
  couleur: string;
  stock: number;
  sku: string;
}

export interface ProductCard {
  _id: string;
  titre: string;
  slug: string;
  prix: number;
  prixPromo?: number;
  images: string[];
  variantes?: ProductVariant[];
  couleurs?: string[];
  marque: string;
  brandSlug: string;
  brandId: string;
  genre: Genre;
  type: ProductType;
  sousCategorie?: string;
  popularite: number;
  noteMoyenne?: number;
  nbAvis?: number;
  createdAt: string;
}

export interface Product extends ProductCard {
  description: string;
  variantes: ProductVariant[];
  tags: string[];
  trancheAge?: TrancheAge;
  actif: boolean;
}

export interface Brand {
  _id: string;
  slug: string;
  nom: string;
  description: string;
  logo?: string;
  coverImage?: string;
  paysOrigine?: string;
  siteOfficiel?: string;
}

export interface Category {
  _id: string;
  nom: string;
  slug: string;
  genre: Genre;
  type: ProductType;
  sousCategorie?: string;
}

export interface PaginatedProducts {
  items: ProductCard[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface FacetOption {
  value: string;
  count: number;
}

export interface CatalogFacets {
  /** Articles correspondant à tous les filtres actifs */
  total: number;
  sousCategories: Array<FacetOption & { genre: Genre; type: ProductType }>;
  marques: Array<FacetOption & { label: string }>;
  tailles: FacetOption[];
  couleurs: FacetOption[];
  prixBounds?: { min: number | null; max: number | null };
  promoCount?: number;
  inStockCount?: number;
  ages?: FacetOption[];
  /** Nombre d'articles toutes tranches d'âge confondues */
  agesTotal?: number;
}

/** Listes séparées par des virgules pour taille, couleur, marque et sousCategorie */
export interface ProductFilters {
  genre?: Genre;
  type?: ProductType;
  tri?: ProductSort;
  taille?: string;
  couleur?: string;
  sousCategorie?: string;
  marque?: string;
  brandSlug?: string;
  prixMin?: number;
  prixMax?: number;
  promotion?: boolean;
  disponible?: boolean;
  trancheAge?: TrancheAge;
  cursor?: string;
  limit?: number;
  lang?: AppLang;
}

export const GENRES: Genre[] = ["femme", "homme", "enfant"];
export const PRODUCT_TYPES: ProductType[] = [
  "vetements",
  "chaussures",
  "accessoires",
];
