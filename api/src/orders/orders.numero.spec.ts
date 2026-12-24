import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose, { Types, type Connection, type Model } from 'mongoose';
import { tunisDay } from '../common/tunis-date.js';
import { Product, ProductSchema } from '../products/schemas/product.schema.js';
import { User, UserSchema } from '../users/schemas/user.schema.js';
import type { CreateOrderDto } from './dto/create-order.dto.js';
import { OrdersService } from './orders.service.js';
import { Counter, CounterSchema } from './schemas/counter.schema.js';
import { Order, OrderSchema } from './schemas/order.schema.js';

const SKU = 'TEST-M-NOIR';
const STOCK = 100;

function today(): string {
  return tunisDay();
}

describe('OrdersService — numéro de commande', () => {
  let replSet: MongoMemoryReplSet;
  let conn: Connection;
  let orders: Model<Order>;
  let counters: Model<Counter>;
  let products: Model<Product>;
  let service: OrdersService;
  let productId: string;
  const loyalty = {
    previewRedeem: vi.fn(),
    redeem: vi.fn(),
  };

  const dto = (
    i: number,
    extra: Partial<CreateOrderDto> = {},
  ): CreateOrderDto => ({
    invite: {
      nom: `Client ${i}`,
      telephone: `2000${String(i).padStart(4, '0')}`,
      adresse: '1 rue de Test',
      gouvernorat: 'Tunis',
    },
    items: [{ productId, variantSku: SKU, quantite: 1 }],
    ...extra,
  });

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    conn = await mongoose.createConnection(replSet.getUri()).asPromise();
    orders = conn.model(Order.name, OrderSchema);
    counters = conn.model(Counter.name, CounterSchema);
    products = conn.model(Product.name, ProductSchema);
    const users = conn.model(User.name, UserSchema);
    // Collections et index (dont l'unicité de `numero`) créés hors transaction.
    await Promise.all([orders, counters, products, users].map((m) => m.init()));

    const product = await products.create({
      titre: { fr: 'Produit test' },
      slug: 'produit-test',
      description: { fr: 'Test' },
      brandId: new Types.ObjectId(),
      brandSlug: 'test',
      brandNom: { fr: 'Test' },
      genre: 'femme',
      type: 'vetements',
      prix: 10_000,
      variantes: [{ taille: 'M', couleur: 'Noir', stock: STOCK, sku: SKU }],
    });
    productId = String(product._id);

    service = new OrdersService(
      orders as never,
      counters as never,
      products as never,
      users as never,
      conn,
      {
        validateAndCompute: () => Promise.resolve({ remise: 0, coupon: null }),
        incrementUse: vi.fn(),
      } as never,
      loyalty as never,
      { sendTemplate: vi.fn() } as never,
      {} as never,
    );
  }, 300_000);

  afterAll(async () => {
    await conn?.close();
    await replSet?.stop();
  });

  beforeEach(async () => {
    await orders.deleteMany({});
    await counters.deleteMany({});
    await products.updateOne(
      { _id: productId, 'variantes.sku': SKU },
      { $set: { 'variantes.$.stock': STOCK } },
    );
    loyalty.previewRedeem.mockResolvedValue({ points: 0, remise: 0, solde: 0 });
    loyalty.redeem.mockReset();
  });

  it('attribue 50 numéros distincts et consécutifs à 50 commandes parallèles', async () => {
    const created = await Promise.all(
      Array.from({ length: 50 }, (_, i) => service.create(dto(i))),
    );

    const numeros = created.map((o) => o.numero);
    const prefix = `BTQ-${today()}-`;
    expect(new Set(numeros).size).toBe(50);
    for (const numero of numeros) {
      expect(numero).toMatch(/^BTQ-\d{8}-\d{4}$/);
      expect(numero.startsWith(prefix)).toBe(true);
    }
    expect(
      numeros.map((n) => Number(n.slice(-4))).sort((a, b) => a - b),
    ).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));

    expect(await orders.countDocuments()).toBe(50);
    const counter = await counters.findById(`orders:${today()}`).lean();
    expect(counter?.seq).toBe(50);
    const product = await products.findById(productId).lean();
    expect(product?.variantes[0].stock).toBe(STOCK - 50);
  }, 60_000);

  it('reprend après les numéros déjà attribués ce jour sans compteur', async () => {
    await orders.collection.insertOne({ numero: `BTQ-${today()}-0007` });

    const order = await service.create(dto(1));

    expect(order.numero).toBe(`BTQ-${today()}-0008`);
    expect((await counters.findById(`orders:${today()}`).lean())?.seq).toBe(8);
  });

  it('ne consomme pas de numéro quand la transaction est annulée', async () => {
    const userId = String(new Types.ObjectId());
    loyalty.previewRedeem.mockResolvedValue({
      points: 5,
      remise: 500,
      solde: 5,
    });
    loyalty.redeem.mockRejectedValueOnce(new Error('solde insuffisant'));

    await expect(
      service.create(dto(1, { pointsUtilises: 5 }), userId),
    ).rejects.toThrow('solde insuffisant');
    expect(await orders.countDocuments()).toBe(0);

    loyalty.previewRedeem.mockResolvedValue({ points: 0, remise: 0, solde: 0 });
    const order = await service.create(dto(2));
    expect(order.numero).toBe(`BTQ-${today()}-0001`);
  });
});
