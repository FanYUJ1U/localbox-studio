import { describe, expect, it } from 'vitest';
import { buildOutputFilename, computeTargetDimensions, formatBytes } from './imageEngine';

describe('computeTargetDimensions', () => {
  it('scales both dimensions to fit a width-only limit', () => {
    expect(computeTargetDimensions(1600, 900, 800)).toEqual({ width: 800, height: 450 });
  });

  it('scales both dimensions to fit a height-only limit', () => {
    expect(computeTargetDimensions(900, 1600, undefined, 800)).toEqual({ width: 450, height: 800 });
  });

  it('uses the tighter limit when both dimensions are bounded', () => {
    expect(computeTargetDimensions(1600, 1200, 1000, 600)).toEqual({ width: 800, height: 600 });
    expect(computeTargetDimensions(1600, 1200, 800, 1000)).toEqual({ width: 800, height: 600 });
  });

  it('keeps the original size with absent, equal, or larger bounds', () => {
    const original = { width: 320, height: 240 };
    expect(computeTargetDimensions(320, 240)).toEqual(original);
    expect(computeTargetDimensions(320, 240, 320, 240)).toEqual(original);
    expect(computeTargetDimensions(320, 240, 800, 600)).toEqual(original);
  });

  it('applies bounds independently when aspect preservation is disabled', () => {
    expect(computeTargetDimensions(1600, 1200, 1000, 600, false)).toEqual({ width: 1000, height: 600 });
    expect(computeTargetDimensions(1600, 1200, 800, undefined, false)).toEqual({ width: 800, height: 1200 });
    expect(computeTargetDimensions(1600, 1200, 9000, 600, false)).toEqual({ width: 1600, height: 600 });
  });

  it('rounds to whole pixels while respecting the bounds and the one-pixel minimum', () => {
    expect(computeTargetDimensions(101, 51, 50.9)).toEqual({ width: 50, height: 25 });
    expect(computeTargetDimensions(1000, 1, 1)).toEqual({ width: 1, height: 1 });
    expect(computeTargetDimensions(100, 100, 0.5)).toEqual({ width: 1, height: 1 });
    expect(computeTargetDimensions(5.9, 3.9)).toEqual({ width: 5, height: 3 });
  });

  it.each([0, -10, NaN, Infinity, -Infinity])('treats source dimension %s as one pixel', (invalid) => {
    expect(computeTargetDimensions(invalid, invalid)).toEqual({ width: 1, height: 1 });
    expect(computeTargetDimensions(invalid, 20)).toEqual({ width: 1, height: 20 });
  });

  it.each([0, -10, NaN, Infinity, -Infinity])('ignores invalid bound %s', (invalid) => {
    expect(computeTargetDimensions(100, 50, invalid, invalid)).toEqual({ width: 100, height: 50 });
    expect(computeTargetDimensions(100, 50, invalid, 25)).toEqual({ width: 50, height: 25 });
  });
});

describe('formatBytes', () => {
  it.each([
    [0, '0 B'],
    [1, '1 B'],
    [1023, '1023 B'],
    [1024, '1 KB'],
    [12698, '12.4 KB'],
    [1023 * 1024, '1023 KB'],
    [1024 ** 2, '1 MB'],
    [1939866, '1.85 MB'],
    [2.5 * 1024 ** 3, '2.5 GB'],
    [1024 ** 4, '1 TB'],
    [1024 ** 5, '1 PB'],
  ])('formats %s bytes as %s', (bytes, expected) => {
    expect(formatBytes(bytes)).toBe(expected);
  });

  it.each([-1, NaN, Infinity, -Infinity])('formats invalid size %s as zero bytes', (bytes) => {
    expect(formatBytes(bytes)).toBe('0 B');
  });
});

describe('buildOutputFilename', () => {
  it('uses the matching extension for each output format', () => {
    expect(buildOutputFilename('photo.PNG', 'image/jpeg')).toBe('photo.jpg');
    expect(buildOutputFilename('photo.jpeg', 'image/png')).toBe('photo.png');
    expect(buildOutputFilename('photo.png', 'image/webp')).toBe('photo.webp');
  });

  it('replaces only the last extension and inserts the suffix before it', () => {
    expect(buildOutputFilename('商品.v2.final.png', 'image/webp', '_small')).toBe('商品.v2.final_small.webp');
  });

  it('appends an extension and optional suffix to names without extensions', () => {
    expect(buildOutputFilename('photo', 'image/png')).toBe('photo.png');
    expect(buildOutputFilename('photo', 'image/jpeg', '-2')).toBe('photo-2.jpg');
  });

  it('preserves a leading dot and removes a trailing extension separator', () => {
    expect(buildOutputFilename('.hidden', 'image/png')).toBe('.hidden.png');
    expect(buildOutputFilename('photo.', 'image/webp')).toBe('photo.webp');
  });
});
