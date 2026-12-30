/**
 * End-to-end encryption for the follower relay.
 *
 * The patient's phone generates a 32-byte key when the first follower is added.
 * That key travels inside the WhatsApp invite link and is never sent to the
 * server. Every snapshot is encrypted here before it leaves the phone, so the
 * storage only ever sees ciphertext.
 *
 * Key:  HKDF-SHA256(ikm = the 32-byte key, salt = patientId, info = "anakois-snapshot-v1")
 * Body: AES-256-GCM, random 12-byte nonce per write, base64 "v1.nonce.ciphertext"
 */
import { gcm } from '@noble/ciphers/aes';
import { hkdf } from '@noble/hashes/hkdf';
import { sha256 } from '@noble/hashes/sha256';
import * as Crypto from 'expo-crypto';
import { Buffer } from 'buffer';

const INFO = 'anakois-snapshot-v1';

function toBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-f]/gi, '');
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function toHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomHex(bytes = 32): string {
  return toHex(Crypto.getRandomBytes(bytes));
}

export function newSnapshotKey(): string {
  return randomHex(32); // 256 bits
}

function utf8(text: string): Uint8Array {
  // Buffer is polyfilled in the app; Hermes has no TextEncoder on every build
  return new Uint8Array(Buffer.from(text, 'utf8'));
}

function derive(keyHex: string, patientId: string): Uint8Array {
  const ikm = toBytes(keyHex);
  if (ikm.length < 16) throw new Error('key too short');
  return hkdf(sha256, ikm, utf8(patientId), utf8(INFO), 32);
}

export function encryptSnapshot(keyHex: string, patientId: string, value: unknown): string {
  const key = derive(keyHex, patientId);
  const nonce = Crypto.getRandomBytes(12);
  const plain = utf8(JSON.stringify(value ?? {}));
  const cipher = gcm(key, nonce).encrypt(plain);
  return `v1.${Buffer.from(nonce).toString('base64')}.${Buffer.from(cipher).toString('base64')}`;
}

export function decryptSnapshot<T = any>(keyHex: string, patientId: string, blob: string): T | null {
  try {
    const [version, nonceB64, ctB64] = String(blob || '').split('.');
    if (version !== 'v1' || !nonceB64 || !ctB64) return null;
    const key = derive(keyHex, patientId);
    const nonce = new Uint8Array(Buffer.from(nonceB64, 'base64'));
    const cipher = new Uint8Array(Buffer.from(ctB64, 'base64'));
    const plain = gcm(key, nonce).decrypt(cipher);
    return JSON.parse(Buffer.from(plain).toString('utf8')) as T;
  } catch {
    return null;
  }
}

/** The invite line that goes into WhatsApp: the code for the server, the key for the phone. */
export function inviteMessage(appUrl: string, code: string, keyHex: string): string {
  return `${appUrl} #${code}.${keyHex}`;
}

/** Reads a pasted invite back out of whatever the follower copied from WhatsApp. */
export function parseInvite(text: string): { code: string; key: string } | null {
  const raw = String(text || '').trim();
  const hash = /#([A-Z2-9]{6})\.([0-9a-f]{32,})/i.exec(raw);
  if (hash) return { code: hash[1].toUpperCase(), key: hash[2].toLowerCase() };
  const plain = /([A-Z2-9]{6})\s*[.\-\s]\s*([0-9a-f]{64})/i.exec(raw);
  if (plain) return { code: plain[1].toUpperCase(), key: plain[2].toLowerCase() };
  return null;
}
