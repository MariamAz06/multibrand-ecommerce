import type { Locale } from '../common/locale.js';

export type EmailKind =
  | 'order_created'
  | 'order_confirmed'
  | 'order_shipped'
  | 'order_delivered'
  | 'order_cancelled'
  | 'password_reset'
  | 'back_in_stock';

type Vars = Record<string, string | number | undefined>;

/** Millimes → « 12,500 TND » */
export function formatTnd(millimes: number): string {
  return `${(millimes / 1000).toFixed(3).replace('.', ',')} TND`;
}

function esc(value: string | number | undefined | null): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/** Lien de suivi : la page de confirmation exige le téléphone (`?tel=`) pour les invités. */
function orderLink(v: Vars, lang: Locale): string {
  const tel = v.tel ? `?tel=${encodeURIComponent(String(v.tel))}` : '';
  return `${v.clientUrl}/${lang}/commande/${v.numero}${tel}`;
}

interface Copy {
  subject: (v: Vars) => string;
  title: (v: Vars) => string;
  body: (v: Vars) => string;
  cta?: (v: Vars) => { label: string; href: string };
}

const COPY: Record<EmailKind, Record<Locale, Copy>> = {
  order_created: {
    fr: {
      subject: (v) => `Commande ${v.numero} reçue`,
      title: () => 'Merci pour votre commande !',
      body: (v) =>
        `Nous avons bien reçu votre commande <strong>${esc(v.numero)}</strong> d'un montant de <strong>${esc(v.total)}</strong>. Nous vous tiendrons informé(e) à chaque étape.`,
      cta: (v) => ({
        label: 'Suivre ma commande',
        href: orderLink(v, 'fr'),
      }),
    },
    en: {
      subject: (v) => `Order ${v.numero} received`,
      title: () => 'Thank you for your order!',
      body: (v) =>
        `We received your order <strong>${esc(v.numero)}</strong> totalling <strong>${esc(v.total)}</strong>. We will keep you posted at every step.`,
      cta: (v) => ({
        label: 'Track my order',
        href: orderLink(v, 'en'),
      }),
    },
    ar: {
      subject: (v) => `تم استلام الطلب ${v.numero}`,
      title: () => 'شكرًا على طلبك!',
      body: (v) =>
        `لقد استلمنا طلبك <strong>${esc(v.numero)}</strong> بقيمة <strong>${esc(v.total)}</strong>. سنوافيك بكل مرحلة.`,
      cta: (v) => ({
        label: 'تتبع طلبي',
        href: orderLink(v, 'ar'),
      }),
    },
  },
  order_confirmed: {
    fr: {
      subject: (v) => `Commande ${v.numero} confirmée`,
      title: () => 'Votre commande est confirmée',
      body: (v) =>
        `Votre commande <strong>${esc(v.numero)}</strong> est confirmée et en cours de préparation.`,
    },
    en: {
      subject: (v) => `Order ${v.numero} confirmed`,
      title: () => 'Your order is confirmed',
      body: (v) =>
        `Your order <strong>${esc(v.numero)}</strong> is confirmed and being prepared.`,
    },
    ar: {
      subject: (v) => `تم تأكيد الطلب ${v.numero}`,
      title: () => 'تم تأكيد طلبك',
      body: (v) => `تم تأكيد طلبك <strong>${esc(v.numero)}</strong> وهو قيد التحضير.`,
    },
  },
  order_shipped: {
    fr: {
      subject: (v) => `Commande ${v.numero} expédiée`,
      title: () => 'Votre commande est en route',
      body: (v) =>
        `Votre commande <strong>${esc(v.numero)}</strong> a été expédiée.${
          v.suiviNumero
            ? ` Transporteur : <strong>${esc(v.transporteur ?? '—')}</strong> — n° de suivi : <strong>${esc(v.suiviNumero)}</strong>.`
            : ''
        }`,
      cta: (v) => ({
        label: 'Suivre ma commande',
        href: orderLink(v, 'fr'),
      }),
    },
    en: {
      subject: (v) => `Order ${v.numero} shipped`,
      title: () => 'Your order is on its way',
      body: (v) =>
        `Your order <strong>${esc(v.numero)}</strong> has shipped.${
          v.suiviNumero
            ? ` Carrier: <strong>${esc(v.transporteur ?? '—')}</strong> — tracking no.: <strong>${esc(v.suiviNumero)}</strong>.`
            : ''
        }`,
      cta: (v) => ({
        label: 'Track my order',
        href: orderLink(v, 'en'),
      }),
    },
    ar: {
      subject: (v) => `تم شحن الطلب ${v.numero}`,
      title: () => 'طلبك في الطريق',
      body: (v) =>
        `تم شحن طلبك <strong>${esc(v.numero)}</strong>.${
          v.suiviNumero
            ? ` شركة التوصيل: <strong>${esc(v.transporteur ?? '—')}</strong> — رقم التتبع: <strong>${esc(v.suiviNumero)}</strong>.`
            : ''
        }`,
      cta: (v) => ({
        label: 'تتبع طلبي',
        href: orderLink(v, 'ar'),
      }),
    },
  },
  order_delivered: {
    fr: {
      subject: (v) => `Commande ${v.numero} livrée`,
      title: () => 'Votre commande est livrée',
      body: (v) =>
        `Votre commande <strong>${esc(v.numero)}</strong> a été livrée.${
          Number(v.points) > 0
            ? ` Vous avez gagné <strong>${esc(v.points)} points</strong> de fidélité.`
            : ''
        } Un avis sur vos articles nous aiderait beaucoup !`,
    },
    en: {
      subject: (v) => `Order ${v.numero} delivered`,
      title: () => 'Your order has been delivered',
      body: (v) =>
        `Your order <strong>${esc(v.numero)}</strong> was delivered.${
          Number(v.points) > 0
            ? ` You earned <strong>${esc(v.points)} loyalty points</strong>.`
            : ''
        } A review of your items would help us a lot!`,
    },
    ar: {
      subject: (v) => `تم تسليم الطلب ${v.numero}`,
      title: () => 'تم تسليم طلبك',
      body: (v) =>
        `تم تسليم طلبك <strong>${esc(v.numero)}</strong>.${
          Number(v.points) > 0
            ? ` لقد ربحت <strong>${esc(v.points)} نقطة</strong> ولاء.`
            : ''
        } رأيك في المنتجات يهمنا!`,
    },
  },
  order_cancelled: {
    fr: {
      subject: (v) => `Commande ${v.numero} annulée`,
      title: () => 'Votre commande a été annulée',
      body: (v) => `Votre commande <strong>${esc(v.numero)}</strong> a été annulée.`,
    },
    en: {
      subject: (v) => `Order ${v.numero} cancelled`,
      title: () => 'Your order was cancelled',
      body: (v) => `Your order <strong>${esc(v.numero)}</strong> was cancelled.`,
    },
    ar: {
      subject: (v) => `تم إلغاء الطلب ${v.numero}`,
      title: () => 'تم إلغاء طلبك',
      body: (v) => `تم إلغاء طلبك <strong>${esc(v.numero)}</strong>.`,
    },
  },
  password_reset: {
    fr: {
      subject: () => 'Réinitialisation de votre mot de passe',
      title: () => 'Réinitialiser votre mot de passe',
      body: () =>
        'Cliquez sur le bouton ci-dessous pour choisir un nouveau mot de passe. Ce lien expire dans 1 heure. Si vous n’êtes pas à l’origine de cette demande, ignorez cet email.',
      cta: (v) => ({
        label: 'Choisir un nouveau mot de passe',
        href: `${v.clientUrl}/fr/reinitialiser-mot-de-passe?token=${v.token}`,
      }),
    },
    en: {
      subject: () => 'Reset your password',
      title: () => 'Reset your password',
      body: () =>
        'Click the button below to choose a new password. This link expires in 1 hour. If you did not request this, ignore this email.',
      cta: (v) => ({
        label: 'Choose a new password',
        href: `${v.clientUrl}/en/reinitialiser-mot-de-passe?token=${v.token}`,
      }),
    },
    ar: {
      subject: () => 'إعادة تعيين كلمة المرور',
      title: () => 'إعادة تعيين كلمة المرور',
      body: () =>
        'انقر على الزر أدناه لاختيار كلمة مرور جديدة. تنتهي صلاحية الرابط خلال ساعة. إن لم تطلب ذلك فتجاهل هذه الرسالة.',
      cta: (v) => ({
        label: 'اختيار كلمة مرور جديدة',
        href: `${v.clientUrl}/ar/reinitialiser-mot-de-passe?token=${v.token}`,
      }),
    },
  },
  back_in_stock: {
    fr: {
      subject: (v) => `De retour en stock : ${v.titre}`,
      title: () => 'Il est de retour !',
      body: (v) =>
        `Bonne nouvelle : <strong>${esc(v.titre)}</strong> (${esc(v.variante)}) est de nouveau disponible. Dépêchez-vous, le stock est limité.`,
      cta: (v) => ({ label: 'Voir le produit', href: String(v.url) }),
    },
    en: {
      subject: (v) => `Back in stock: ${v.titre}`,
      title: () => "It's back!",
      body: (v) =>
        `Good news: <strong>${esc(v.titre)}</strong> (${esc(v.variante)}) is available again. Hurry, stock is limited.`,
      cta: (v) => ({ label: 'View product', href: String(v.url) }),
    },
    ar: {
      subject: (v) => `عاد إلى المخزون: ${v.titre}`,
      title: () => 'لقد عاد!',
      body: (v) =>
        `خبر سار: <strong>${esc(v.titre)}</strong> (${esc(v.variante)}) متوفر من جديد. الكمية محدودة.`,
      cta: (v) => ({ label: 'عرض المنتج', href: String(v.url) }),
    },
  },
};

export function renderEmail(
  kind: EmailKind,
  lang: Locale,
  vars: Vars,
): { subject: string; html: string; text: string } {
  const copy = COPY[kind][lang] ?? COPY[kind].fr;
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const title = copy.title(vars);
  const body = copy.body(vars);
  const cta = copy.cta?.(vars);

  const html = `<!doctype html>
<html lang="${lang}" dir="${dir}">
  <body style="margin:0;background:#f5f4f1;font-family:Arial,Helvetica,sans-serif;color:#111">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr><td align="center" style="padding:32px 16px">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:12px;padding:32px">
          <tr><td>
            <h1 style="margin:0 0 16px;font-size:22px">${esc(title)}</h1>
            <p style="margin:0 0 24px;font-size:15px;line-height:1.6">${body}</p>
            ${
              cta
                ? `<p style="margin:0 0 8px"><a href="${esc(cta.href)}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-size:14px">${esc(cta.label)}</a></p>`
                : ''
            }
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;

  const text = `${title}\n\n${body.replace(/<[^>]+>/g, '')}${cta ? `\n\n${cta.label}: ${cta.href}` : ''}`;
  return { subject: copy.subject(vars), html, text };
}
