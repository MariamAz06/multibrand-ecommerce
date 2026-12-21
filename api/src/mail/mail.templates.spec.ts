import { LOCALES } from '../common/locale.js';
import { formatTnd, renderEmail, type EmailKind } from './mail.templates.js';

const KINDS: EmailKind[] = [
  'order_created',
  'order_confirmed',
  'order_shipped',
  'order_delivered',
  'order_cancelled',
  'password_reset',
  'back_in_stock',
];

const VARS = {
  numero: 'CMD-1',
  total: '10,000 TND',
  nom: 'Sami',
  url: 'https://exemple.tn/x',
  titre: 'Robe',
  variante: 'M / Noir',
  transporteur: 'Aramex',
  suiviNumero: 'AB123',
};

describe('formatTnd', () => {
  it('convertit les millimes en TND avec 3 décimales', () => {
    expect(formatTnd(12500)).toBe('12,500 TND');
    expect(formatTnd(0)).toBe('0,000 TND');
  });
});

describe('renderEmail', () => {
  for (const kind of KINDS) {
    for (const lang of LOCALES) {
      it(`${kind} / ${lang} produit sujet, html et texte`, () => {
        const mail = renderEmail(kind, lang, VARS);
        expect(mail.subject.length).toBeGreaterThan(0);
        expect(mail.html).toContain(`lang="${lang}"`);
        expect(mail.text.length).toBeGreaterThan(0);
        expect(mail.subject).not.toContain('undefined');
      });
    }
  }

  it('utilise dir="rtl" en arabe', () => {
    expect(renderEmail('order_created', 'ar', VARS).html).toContain('dir="rtl"');
    expect(renderEmail('order_created', 'fr', VARS).html).toContain('dir="ltr"');
  });

  it('échappe le HTML des variables', () => {
    const mail = renderEmail('order_created', 'fr', {
      ...VARS,
      numero: '<script>alert(1)</script>',
    });
    expect(mail.html).not.toContain('<script>');
    expect(mail.html).toContain('&lt;script&gt;');
  });
});
