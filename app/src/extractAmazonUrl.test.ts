import { describe, expect, it } from 'vitest';
import { extractAmazonUrl } from './extractAmazonUrl';

describe('extractAmazonUrl', () => {
  it('pulls amazon.de URL from German share text', () => {
    const text =
      'Schau dir das an: https://www.amazon.de/dp/B079QHMFWC/?tag=shop — sieht gut aus';
    expect(extractAmazonUrl(text)).toBe('https://www.amazon.de/dp/B079QHMFWC/?tag=shop');
  });

  it('accepts amzn.eu short links', () => {
    expect(extractAmazonUrl('Check https://amzn.eu/d/abcXYZ')).toBe('https://amzn.eu/d/abcXYZ');
  });

  it('returns null when no amazon URL present', () => {
    expect(extractAmazonUrl('Kein Link hier')).toBeNull();
  });
});