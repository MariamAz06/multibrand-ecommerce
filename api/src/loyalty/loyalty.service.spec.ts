import {
  EARN_STEP_MILLIMES,
  LoyaltyService,
  POINT_VALUE_MILLIMES,
  pointsEarnedFor,
} from './loyalty.service.js';

describe('pointsEarnedFor', () => {
  it('donne 1 point par tranche de 1 TND', () => {
    expect(pointsEarnedFor(0)).toBe(0);
    expect(pointsEarnedFor(EARN_STEP_MILLIMES - 1)).toBe(0);
    expect(pointsEarnedFor(EARN_STEP_MILLIMES)).toBe(1);
    expect(pointsEarnedFor(25_900)).toBe(25);
  });

  it('ne renvoie jamais de valeur négative', () => {
    expect(pointsEarnedFor(-5000)).toBe(0);
  });
});

describe('LoyaltyService.previewRedeem', () => {
  const makeService = (balance: number) =>
    new LoyaltyService({
      findById: () => ({
        select: () => ({
          lean: () => ({ exec: () => Promise.resolve({ pointsFidelite: balance }) }),
        }),
      }),
    } as never);

  it('plafonne par le solde', async () => {
    const res = await makeService(40).previewRedeem('u1', 100, 1_000_000);
    expect(res.points).toBe(40);
    expect(res.remise).toBe(40 * POINT_VALUE_MILLIMES);
  });

  it('plafonne par le montant remisable', async () => {
    const res = await makeService(1000).previewRedeem('u1', 1000, 1_000);
    expect(res.points).toBe(1_000 / POINT_VALUE_MILLIMES);
  });

  it("ne remise rien pour un invité ou sans demande", async () => {
    expect((await makeService(100).previewRedeem(undefined, 50, 9999)).points).toBe(0);
    expect((await makeService(100).previewRedeem('u1', 0, 9999)).points).toBe(0);
  });
});
