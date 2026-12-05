import { describe, expect, it } from 'vitest';
import { ed25519 } from '@noble/curves/ed25519';
import { verifyLicenseKey } from './license';

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  const b64 = btoa(binary);
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function signTestKey(payload: Record<string, string>, privBytes: Uint8Array): string {
  const payloadBytes = new TextEncoder().encode(JSON.stringify(payload));
  const sigBytes = ed25519.sign(payloadBytes, privBytes);
  return `LBOX-${toBase64Url(payloadBytes)}.${toBase64Url(sigBytes)}`;
}

describe('offline Ed25519 license verification', () => {
  const privBytes = ed25519.utils.randomPrivateKey();
  const pubHex = toHex(ed25519.getPublicKey(privBytes));

  it('accepts a validly signed license key', () => {
    const key = signTestKey(
      { id: 'LB-TEST0001', plan: 'PRO', buyer: 'Alice', iat: '2026-12-05' },
      privBytes
    );
    const res = verifyLicenseKey(`  ${key}  `, pubHex);
    expect(res.valid).toBe(true);
    expect(res.payload?.id).toBe('LB-TEST0001');
    expect(res.payload?.buyer).toBe('Alice');
    expect(res.payload?.plan).toBe('PRO');
  });

  it('rejects a key with tampered payload', () => {
    const key = signTestKey(
      { id: 'LB-TEST0002', plan: 'PRO', buyer: 'Bob', iat: '2026-12-05' },
      privBytes
    );
    const [, sigPart] = key.slice(5).split('.');
    const forgedPayload = toBase64Url(
      new TextEncoder().encode(
        JSON.stringify({ id: 'LB-TEST0002', plan: 'PRO', buyer: 'Evil', iat: '2026-12-05' })
      )
    );
    const res = verifyLicenseKey(`LBOX-${forgedPayload}.${sigPart}`, pubHex);
    expect(res.valid).toBe(false);
  });

  it('rejects a key with tampered signature', () => {
    const key = signTestKey(
      { id: 'LB-TEST0003', plan: 'PRO', buyer: 'Carol', iat: '2026-12-05' },
      privBytes
    );
    const [payloadPart, sigPart] = key.slice(5).split('.');
    const flippedLastChar = sigPart.endsWith('A') ? `${sigPart.slice(0, -1)}B` : `${sigPart.slice(0, -1)}A`;
    const res = verifyLicenseKey(`LBOX-${payloadPart}.${flippedLastChar}`, pubHex);
    expect(res.valid).toBe(false);
  });

  it('rejects malformed strings and wrong prefix', () => {
    expect(verifyLicenseKey('', pubHex).valid).toBe(false);
    expect(verifyLicenseKey('BAD-abc.def', pubHex).valid).toBe(false);
    expect(verifyLicenseKey('LBOX-notdot', pubHex).valid).toBe(false);
    expect(verifyLicenseKey('LBOX-a.b.c', pubHex).valid).toBe(false);
  });
});
