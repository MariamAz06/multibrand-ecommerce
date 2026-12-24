import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

const DEFAULT_MESSAGES: Record<string, string> = {
  ACCOUNT_DISABLED: 'Ce compte est désactivé',
  ADDRESS_NOT_FOUND: 'Adresse introuvable',
  BRAND_HAS_PRODUCTS: 'Cette marque possède encore des produits liés',
  BRAND_NOT_FOUND: 'Marque introuvable',
  CANNOT_EDIT_SELF: 'Modification non autorisée sur votre propre compte',
  CART_ITEM_NOT_FOUND: 'Article introuvable dans le panier',
  COUPON_EXHAUSTED: 'Code promo épuisé',
  COUPON_EXPIRED: 'Code promo expiré',
  COUPON_INVALID: 'Code promo invalide',
  COUPON_MIN: 'Sous-total insuffisant pour ce code',
  COUPON_NOT_FOUND: 'Code promo introuvable',
  COUPON_TAKEN: 'Ce code promo existe déjà',
  EMAIL_TAKEN: 'Cet email est déjà utilisé',
  INVALID_CREDENTIALS: 'Email ou mot de passe incorrect',
  INVALID_DATE: 'Date invalide',
  INVALID_ID: 'Identifiant invalide',
  INVALID_JSON: 'Corps de requête JSON invalide',
  INVALID_PRICE: 'Prix invalide',
  INVALID_PRODUCT: 'Produit invalide',
  INVALID_STATUS: 'Statut de commande invalide',
  LOYALTY_INSUFFICIENT: 'Solde de points insuffisant',
  NOT_ONLINE: 'Cette commande n’est pas en paiement en ligne',
  ORDER_CANCELLED: 'Cette commande est annulée',
  ORDER_NOT_CANCELLABLE: 'Cette commande ne peut plus être annulée',
  ORDER_NOT_FOUND: 'Commande introuvable',
  OUT_OF_STOCK: 'Stock insuffisant',
  PAYLOAD_TOO_LARGE: 'Requête ou image trop volumineuse (max 5 Mo)',
  PAYMENT_STUB_DISABLED: 'Simulation de paiement désactivée',
  PRODUCT_NOT_FOUND: 'Produit introuvable',
  RESET_INVALID: 'Lien de réinitialisation invalide ou expiré',
  REVIEW_NOT_FOUND: 'Avis introuvable',
  SESSION_REQUIRED: 'Header X-Session-Id requis',
  SLUG_INVALID: 'Slug invalide',
  SLUG_TAKEN: 'Slug déjà utilisé',
  USER_NOT_FOUND: 'Utilisateur introuvable',
  VARIANT_NOT_FOUND: 'Variante introuvable',
};

function firstText(fallback: string, ...values: unknown[]): string {
  for (const v of values) {
    if (typeof v === 'string' && v.trim()) return v;
    if (typeof v === 'number') return String(v);
  }
  return fallback;
}

function normalizeCode(raw: string): string {
  return raw.trim().replace(/\s+/g, '_').toUpperCase();
}

/** Format d'erreur uniforme : { error: { code, message } } */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'Une erreur interne est survenue';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();

      // Préserver le format Terminus (/health en 503)
      if (
        typeof body === 'object' &&
        body !== null &&
        'status' in body &&
        ('info' in body || 'details' in body)
      ) {
        response.status(status).json(body);
        return;
      }

      const statusName = HttpStatus[status] ?? code;
      if (typeof body === 'string') {
        code = normalizeCode(statusName);
        message = body;
      } else if (typeof body === 'object' && body !== null) {
        const obj = body as Record<string, unknown>;
        const rawCode = firstText(statusName, obj.code, obj.error, statusName);
        code = normalizeCode(rawCode);
        const defaultMsg =
          DEFAULT_MESSAGES[code] || exception.message || statusName;
        message = Array.isArray(obj.message)
          ? obj.message.join(', ')
          : firstText(defaultMsg, obj.message);
      }

      if (status >= 500) {
        this.logger.error(
          `${code}: ${message}`,
          exception instanceof Error ? exception.stack : undefined,
        );
      }
    } else if (typeof exception === 'object' && exception !== null) {
      const err = exception as {
        name?: string;
        type?: string;
        status?: number;
        statusCode?: number;
        code?: number | string;
        message?: string;
        stack?: string;
      };

      if (err.type === 'entity.too.large' || err.status === 413 || err.statusCode === 413) {
        status = HttpStatus.PAYLOAD_TOO_LARGE;
        code = 'PAYLOAD_TOO_LARGE';
        message = DEFAULT_MESSAGES.PAYLOAD_TOO_LARGE;
      } else if (err.type === 'entity.parse.failed') {
        status = HttpStatus.BAD_REQUEST;
        code = 'INVALID_JSON';
        message = DEFAULT_MESSAGES.INVALID_JSON;
      } else if (err.name === 'CastError') {
        status = HttpStatus.BAD_REQUEST;
        code = 'INVALID_ID';
        message = DEFAULT_MESSAGES.INVALID_ID;
      } else if (err.name === 'ValidationError') {
        status = HttpStatus.BAD_REQUEST;
        code = 'VALIDATION_ERROR';
        message = err.message || 'Données invalides';
      } else if (err.code === 11000) {
        status = HttpStatus.CONFLICT;
        code = 'CONFLICT';
        message = 'Cette ressource existe déjà';
      } else {
        this.logger.error(
          err.message ?? 'Unhandled exception',
          err.stack,
        );
      }
    } else {
      this.logger.error(`Unhandled exception: ${String(exception)}`);
    }

    response.status(status).json({
      error: { code, message },
    });
  }
}
