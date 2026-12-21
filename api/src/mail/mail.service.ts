import { Injectable, Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import type { Locale } from '../common/locale.js';
import { formatTnd, renderEmail, type EmailKind } from './mail.templates.js';

export interface SendMailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

/**
 * Envoi d'emails transactionnels.
 * Si SMTP_HOST n'est pas défini (dev), l'email est simplement journalisé.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;
  private readonly from: string;

  constructor() {
    this.from = process.env.MAIL_FROM ?? 'Boutique <no-reply@boutique.tn>';
    if (process.env.SMTP_HOST) {
      this.transporter = createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT ?? 587),
        secure: process.env.SMTP_SECURE === 'true',
        auth: process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
      });
    } else {
      this.logger.warn(
        'SMTP_HOST non défini : les emails sont journalisés, pas envoyés.',
      );
    }
  }

  get clientUrl(): string {
    return (process.env.CLIENT_URL ?? 'http://localhost:5173')
      .split(',')[0]
      .trim()
      .replace(/\/$/, '');
  }

  /** Envoi « fire and forget » : n'échoue jamais côté appelant. */
  async send(input: SendMailInput): Promise<boolean> {
    if (!input.to) return false;
    if (!this.transporter) {
      this.logger.log(`[mail:dry-run] to=${input.to} subject="${input.subject}"`);
      return true;
    }
    try {
      await this.transporter.sendMail({ from: this.from, ...input });
      return true;
    } catch (err) {
      this.logger.error(
        `Échec d'envoi email à ${input.to}: ${(err as Error).message}`,
      );
      return false;
    }
  }

  async sendTemplate(
    kind: EmailKind,
    to: string | undefined,
    lang: Locale,
    vars: Record<string, string | number | undefined>,
  ): Promise<boolean> {
    if (!to) return false;
    const rendered = renderEmail(kind, lang, {
      ...vars,
      clientUrl: this.clientUrl,
    });
    return this.send({ to, ...rendered });
  }
}

export { formatTnd };
