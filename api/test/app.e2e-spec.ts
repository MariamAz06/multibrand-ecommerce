import type { INestApplication } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import type { Model } from 'mongoose';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { configureApp } from '../src/app.setup.js';
import { Brand } from '../src/brands/schemas/brand.schema.js';
import { Counter } from '../src/orders/schemas/counter.schema.js';
import { Order } from '../src/orders/schemas/order.schema.js';
import { Product } from '../src/products/schemas/product.schema.js';
import { User } from '../src/users/schemas/user.schema.js';

const SKU = 'E2E-M-NOIR';
const SESSION = 'e2e-session-0001';

/**
 * Parcours complet contre une base MongoDB en mémoire (jamais la vraie base) :
 * bootstrap identique à la production (`configureApp`), validation, auth, panier, commande, paiement.
 */
describe('API (e2e)', () => {
  let replSet: MongoMemoryReplSet;
  let app: INestApplication<App>;
  let productId: string;
  const previousEnv = { ...process.env };

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    process.env.MONGODB_URI = replSet.getUri();
    process.env.JWT_SECRET = 'e2e-secret-e2e-secret-e2e-secret';
    process.env.PAYMENT_WEBHOOK_SECRET = 'e2e-webhook-secret';

    const { AppModule } = await import('../src/app.module.js');
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication({ bodyParser: false });
    configureApp(app);
    await app.init();

    const models = {
      brand: app.get<Model<Brand>>(getModelToken(Brand.name)),
      product: app.get<Model<Product>>(getModelToken(Product.name)),
      order: app.get<Model<Order>>(getModelToken(Order.name)),
      counter: app.get<Model<Counter>>(getModelToken(Counter.name)),
      user: app.get<Model<User>>(getModelToken(User.name)),
    };
    // Collections + index créés avant les transactions
    await Promise.all(Object.values(models).map((m) => m.init()));

    const brand = await models.brand.create({
      slug: 'e2e',
      nom: { fr: 'E2E', en: 'E2E', ar: 'E2E' },
      description: { fr: 'x', en: 'x', ar: 'x' },
      actif: true,
    });
    const product = await models.product.create({
      titre: { fr: 'Produit e2e', en: 'E2E product', ar: 'منتج' },
      slug: 'produit-e2e',
      description: { fr: 'x', en: 'x', ar: 'x' },
      brandId: brand._id,
      brandSlug: 'e2e',
      brandNom: { fr: 'E2E', en: 'E2E', ar: 'E2E' },
      genre: 'femme',
      type: 'vetements',
      prix: 20_000,
      variantes: [{ taille: 'M', couleur: 'Noir', stock: 5, sku: SKU }],
    });
    productId = String(product._id);
  }, 300_000);

  afterAll(async () => {
    await app?.close();
    await replSet?.stop();
    process.env = previousEnv;
  });

  const server = () => app.getHttpServer();

  it('/health (GET)', async () => {
    await request(server()).get('/health').expect(200);
  });

  it('renvoie des erreurs de validation au format { error: { code } }', async () => {
    const res = await request(server())
      .post('/api/v1/auth/register')
      .send({ email: 'pas-un-email', password: 'court', nom: 'A' })
      .expect(400);
    expect(res.body.error.code).toBeTruthy();
  });

  it('refuse les routes admin sans authentification', async () => {
    await request(server()).get('/api/v1/admin/orders').expect(401);
    await request(server()).get('/api/v1/admin/products').expect(401);
  });

  it('inscription, session par cookie et /auth/me', async () => {
    const agent = request.agent(server());
    await agent
      .post('/api/v1/auth/register')
      .send({
        email: 'client@example.com',
        password: 'motdepasse-solide',
        nom: 'Client Test',
      })
      .expect(201);
    const me = await agent.get('/api/v1/auth/me').expect(200);
    expect(me.body.user.email).toBe('client@example.com');
    expect(me.body.user).not.toHaveProperty('passwordHash');

    // Mauvais mot de passe : pas de fuite d'information sur le compte
    await request(server())
      .post('/api/v1/auth/login')
      .send({ email: 'client@example.com', password: 'mauvais-mot-de-passe' })
      .expect(401);
  });

  it('panier → commande invité → suivi par téléphone → stock décrémenté', async () => {
    await request(server())
      .post('/api/v1/cart/items')
      .set('X-Session-Id', SESSION)
      .send({ productId, variantSku: SKU, quantite: 2 })
      .expect(201);
    const cart = await request(server())
      .get('/api/v1/cart')
      .set('X-Session-Id', SESSION)
      .expect(200);
    expect(cart.body.count).toBe(2);
    expect(cart.body.sousTotal).toBe(40_000);

    // Gouvernorat inconnu → refusé par la validation
    await request(server())
      .post('/api/v1/orders')
      .send({
        invite: {
          nom: 'Invité Test',
          telephone: '20123456',
          adresse: '1 rue de Test',
          gouvernorat: 'Atlantide',
        },
        items: [{ productId, variantSku: SKU, quantite: 2 }],
      })
      .expect(400);

    const created = await request(server())
      .post('/api/v1/orders')
      .send({
        invite: {
          nom: 'Invité Test',
          telephone: '20123456',
          adresse: '1 rue de Test',
          gouvernorat: 'Tunis',
        },
        // Lignes dupliquées : fusionnées (le stock est contrôlé sur le total)
        items: [
          { productId, variantSku: SKU, quantite: 1 },
          { productId, variantSku: SKU, quantite: 1 },
        ],
      })
      .expect(201);
    expect(created.body.numero).toMatch(/^BTQ-\d{8}-\d{4}$/);
    expect(created.body.items).toHaveLength(1);
    expect(created.body.items[0].quantite).toBe(2);

    const numero = created.body.numero as string;
    await request(server())
      .get(`/api/v1/orders/${numero}`)
      .query({ telephone: '20123456' })
      .expect(200);
    await request(server())
      .get(`/api/v1/orders/${numero}`)
      .query({ telephone: '99999999' })
      .expect(404);

    // Stock insuffisant : 3 restantes, on en demande 4
    const tooMany = await request(server())
      .post('/api/v1/orders')
      .send({
        invite: {
          nom: 'Invité Test',
          telephone: '20123456',
          adresse: '1 rue de Test',
          gouvernorat: 'Tunis',
        },
        items: [{ productId, variantSku: SKU, quantite: 4 }],
      })
      .expect(400);
    expect(tooMany.body.error.code).toBe('OUT_OF_STOCK');

    // Annulation par l'invité : le stock est restitué
    await request(server())
      .post(`/api/v1/orders/${numero}/cancel`)
      .send({ telephone: '20123456' })
      .expect(201);
    const again = await request(server())
      .post(`/api/v1/orders/${numero}/cancel`)
      .send({ telephone: '20123456' })
      .expect(400);
    expect(again.body.error.code).toBe('ORDER_NOT_CANCELLABLE');
  });

  it('protège le webhook de paiement et la simulation', async () => {
    const created = await request(server())
      .post('/api/v1/orders')
      .send({
        invite: {
          nom: 'Payeur',
          telephone: '21234567',
          adresse: '2 rue de Test',
          gouvernorat: 'Tunis',
        },
        items: [{ productId, variantSku: SKU, quantite: 1 }],
        paiement: 'online',
      })
      .expect(201);
    const numero = created.body.numero as string;

    // Sans secret : refusé
    await request(server())
      .post('/api/v1/payments/webhook')
      .send({ numero, status: 'paid' })
      .expect(403);
    // Corps invalide : refusé
    await request(server())
      .post('/api/v1/payments/webhook')
      .set('x-webhook-secret', 'e2e-webhook-secret')
      .send({ numero, status: 'whatever' })
      .expect(400);
    // Simulation sans être propriétaire : introuvable
    await request(server())
      .post(`/api/v1/payments/simulate/${numero}`)
      .expect(404);

    // Webhook légitime, idempotent
    for (let i = 0; i < 2; i += 1) {
      const paid = await request(server())
        .post('/api/v1/payments/webhook')
        .set('x-webhook-secret', 'e2e-webhook-secret')
        .send({ numero, status: 'paid', ref: 'REF-1' })
        .expect(201);
      expect(paid.body.paiementStatut).toBe('paid');
      expect(paid.body.statut).toBe('confirmee');
      expect(paid.body.historiqueStatuts).toHaveLength(2);
    }
  });
});
