import { isValidMobile, normalizeMobile } from '../src/utils/phone';

describe('phone normalization', () => {
  it('adds India country code', () => {
    expect(normalizeMobile('9876543210')).toBe('+919876543210');
  });

  it('preserves international number', () => {
    expect(normalizeMobile('+1 (415) 555-2671')).toBe('+14155552671');
  });

  it('rejects invalid numbers', () => {
    expect(isValidMobile('12345')).toBe(false);
  });
});
