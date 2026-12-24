import { Types } from 'mongoose';
import { reviewCursorFilter, reviewNextCursor } from './reviews.service.js';

const id = new Types.ObjectId('6b24451fd09fcc91936fdef8');

describe('reviewCursorFilter', () => {
  it('ne filtre rien sans curseur', () => {
    expect(reviewCursorFilter('recent')).toBeNull();
    expect(reviewCursorFilter('top', '')).toBeNull();
  });

  it('pagine les plus récents sur _id', () => {
    expect(reviewCursorFilter('recent', String(id))).toEqual({
      _id: { $lt: id },
    });
  });

  it('pagine les mieux notés sur (note, _id)', () => {
    expect(reviewCursorFilter('top', `4_${String(id)}`)).toEqual({
      $or: [{ note: { $lt: 4 } }, { note: 4, _id: { $lt: id } }],
    });
  });

  it('ignore un curseur mal formé', () => {
    expect(reviewCursorFilter('recent', 'abc')).toBeNull();
    expect(reviewCursorFilter('top', String(id))).toBeNull();
    expect(reviewCursorFilter('top', 'x_abc')).toBeNull();
  });
});

describe('reviewNextCursor', () => {
  it('encode le curseur selon le tri et se relit à l’identique', () => {
    const last = { _id: id, note: 5 };
    expect(reviewNextCursor('recent', last)).toBe(String(id));
    const top = reviewNextCursor('top', last);
    expect(top).toBe(`5_${String(id)}`);
    expect(reviewCursorFilter('top', top)).toEqual({
      $or: [{ note: { $lt: 5 } }, { note: 5, _id: { $lt: id } }],
    });
  });
});
