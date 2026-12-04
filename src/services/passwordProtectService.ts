/**
 * Password Protect & Document Permissions Service (Bundle C4)
 *
 * Implements standard PDF encryption and permissions handling:
 * - PDF 2.0 Standard Security Handler Revision 6 (V=5, R=6, AES-256-CBC, Algorithm 2.B)
 * - Legacy ISO 32000-1 Revision 3 (V=2, R=3, 128-bit RC4) compatibility mode
 * - User Password (required to open and view the document)
 * - Owner/Permissions Password (required to alter permissions or print/copy)
 * - Granular Permissions mask (/P integer per ISO 32000-1/2):
 *     - Printing (High-res / Low-res / None)
 *     - Copying text & graphics
 *     - Modifying document contents
 *     - Annotating and filling form fields
 *     - Accessibility screen readers
 * - Password Entropy and Strength evaluation
 * - Vector-preserving PDF unlock / decryption with safe raster fallback
 * - 100% on-device cryptography using Web Crypto API.
 */

import * as pdfjsLib from 'pdfjs-dist';
import {
  PDFDocument,
  PDFName,
  PDFDict,
  PDFArray,
  PDFString,
  PDFHexString,
  PDFRawStream,
  PDFNumber,
  PDFRef,
} from 'pdf-lib';

export interface DocumentPermissions {
  allowPrinting: 'high' | 'low' | 'none';
  allowCopying: boolean;
  allowModifying: boolean;
  allowAnnotating: boolean;
  allowAccessibility: boolean;
}

export interface PasswordProtectOptions {
  userPassword?: string;
  ownerPassword?: string;
  permissions: DocumentPermissions;
  /** Defaults to 'aes-256' (PDF 2.0 V=5/R=6). 'rc4-128' (V=2/R=3) is kept for legacy compatibility. */
  algorithm?: 'aes-256' | 'rc4-128';
}

export interface PasswordStrength {
  score: number; // 0 - 4
  label: 'Weak' | 'Fair' | 'Good' | 'Strong' | 'Very Strong';
  feedback: string;
}

// Standard PDF padding bytes per ISO 32000-1 Section 7.6.3.3
const PDF_PADDING = new Uint8Array([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41,
  0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
  0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80,
  0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
]);

export class PasswordProtectService {
  /**
   * Calculate standard PDF 32-bit permissions integer (/P)
   * conforming to ISO 32000-1 Section 7.6.3.2 Table 22.
   */
  computePermissionsInteger(perms: DocumentPermissions): number {
    // Bits 1, 2, 7, 8, 13..32 must be 1. In signed 32-bit: 0xFFFFF0C3 = -3901
    let p = -3901;

    // Bit 3: Print document
    if (perms.allowPrinting !== 'none') {
      p |= 0x4;
    }
    // Bit 4: Modify contents
    if (perms.allowModifying) {
      p |= 0x8;
    }
    // Bit 5: Copy or extract text/graphics
    if (perms.allowCopying) {
      p |= 0x10;
    }
    // Bit 6: Add or modify text annotations and interactive form fields
    if (perms.allowAnnotating) {
      p |= 0x20;
      p |= 0x100; // Bit 9: Fill in existing form fields
    }
    // Bit 10: Extract text/graphics for accessibility
    if (perms.allowAccessibility) {
      p |= 0x200;
    }
    // Bit 12: High resolution printing
    if (perms.allowPrinting === 'high') {
      p |= 0x800;
    }

    return p;
  }

  /**
   * Evaluate password strength and return score + actionable feedback.
   */
  evaluatePasswordStrength(password: string): PasswordStrength {
    if (!password) {
      return { score: 0, label: 'Weak', feedback: 'Password cannot be empty.' };
    }

    let score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;

    if (password.length < 6) {
      return { score: 0, label: 'Weak', feedback: 'Must be at least 6 characters.' };
    }

    switch (Math.min(4, Math.floor(score * 0.8))) {
      case 0:
      case 1:
        return { score: 1, label: 'Fair', feedback: 'Add numbers or special symbols for better security.' };
      case 2:
        return { score: 2, label: 'Good', feedback: 'Good password. Adding more length increases security.' };
      case 3:
        return { score: 3, label: 'Strong', feedback: 'Strong password.' };
      case 4:
      default:
        return { score: 4, label: 'Very Strong', feedback: 'High-entropy passphrase.' };
    }
  }

  /**
   * Computes MD5 hash using Web Crypto or standard JS implementation.
   */
  private async md5(data: Uint8Array): Promise<Uint8Array> {
    // Pure TypeScript MD5 implementation for standard PDF hash derivation
    function rotateLeft(lValue: number, iShiftBits: number) {
      return (lValue << iShiftBits) | (lValue >>> (32 - iShiftBits));
    }
    function addUnsigned(lX: number, lY: number) {
      const lX8 = lX & 0x80000000;
      const lY8 = lY & 0x80000000;
      const lX4 = lX & 0x40000000;
      const lY4 = lY & 0x40000000;
      const lResult = (lX & 0x3fffffff) + (lY & 0x3fffffff);
      if (lX4 & lY4) return lResult ^ 0x80000000 ^ lX8 ^ lY8;
      if (lX4 | lY4) {
        if (lResult & 0x40000000) return lResult ^ 0xc0000000 ^ lX8 ^ lY8;
        return lResult ^ 0x40000000 ^ lX8 ^ lY8;
      }
      return lResult ^ lX8 ^ lY8;
    }
    function F(x: number, y: number, z: number) { return (x & y) | (~x & z); }
    function G(x: number, y: number, z: number) { return (x & z) | (y & ~z); }
    function H(x: number, y: number, z: number) { return x ^ y ^ z; }
    function I(x: number, y: number, z: number) { return y ^ (x | ~z); }

    function FF(a: number, b: number, c: number, d: number, x: number, s: number, ac: number) {
      a = addUnsigned(a, addUnsigned(addUnsigned(F(b, c, d), x), ac));
      return addUnsigned(rotateLeft(a, s), b);
    }
    function GG(a: number, b: number, c: number, d: number, x: number, s: number, ac: number) {
      a = addUnsigned(a, addUnsigned(addUnsigned(G(b, c, d), x), ac));
      return addUnsigned(rotateLeft(a, s), b);
    }
    function HH(a: number, b: number, c: number, d: number, x: number, s: number, ac: number) {
      a = addUnsigned(a, addUnsigned(addUnsigned(H(b, c, d), x), ac));
      return addUnsigned(rotateLeft(a, s), b);
    }
    function II(a: number, b: number, c: number, d: number, x: number, s: number, ac: number) {
      a = addUnsigned(a, addUnsigned(addUnsigned(I(b, c, d), x), ac));
      return addUnsigned(rotateLeft(a, s), b);
    }

    // Pad message to multiple of 64 bytes
    const msgLen = data.length;
    const padLen = (msgLen % 64 < 56) ? 56 - (msgLen % 64) : 120 - (msgLen % 64);
    const padded = new Uint8Array(msgLen + padLen + 8);
    padded.set(data);
    padded[msgLen] = 0x80;

    const bitLen = msgLen * 8;
    padded[msgLen + padLen] = bitLen & 0xff;
    padded[msgLen + padLen + 1] = (bitLen >>> 8) & 0xff;
    padded[msgLen + padLen + 2] = (bitLen >>> 16) & 0xff;
    padded[msgLen + padLen + 3] = (bitLen >>> 24) & 0xff;

    let a = 0x67452301;
    let b = 0xefcdab89;
    let c = 0x98badcfe;
    let d = 0x10325476;

    for (let k = 0; k < padded.length; k += 64) {
      const AA = a;
      const BB = b;
      const CC = c;
      const DD = d;
      const x = new Int32Array(16);
      for (let w = 0; w < 16; w++) {
        x[w] = padded[k + w * 4] |
          (padded[k + w * 4 + 1] << 8) |
          (padded[k + w * 4 + 2] << 16) |
          (padded[k + w * 4 + 3] << 24);
      }

      a = FF(a, b, c, d, x[0], 7, 0xd76aa478);
      d = FF(d, a, b, c, x[1], 12, 0xe8c7b756);
      c = FF(c, d, a, b, x[2], 17, 0x242070db);
      b = FF(b, c, d, a, x[3], 22, 0xc1bdceee);
      a = FF(a, b, c, d, x[4], 7, 0xf57c0faf);
      d = FF(d, a, b, c, x[5], 12, 0x4787c62a);
      c = FF(c, d, a, b, x[6], 17, 0xa8304613);
      b = FF(b, c, d, a, x[7], 22, 0xfd469501);
      a = FF(a, b, c, d, x[8], 7, 0x698098d8);
      d = FF(d, a, b, c, x[9], 12, 0x8b44f7af);
      c = FF(c, d, a, b, x[10], 17, 0xffff5bb1);
      b = FF(b, c, d, a, x[11], 22, 0x895cd7be);
      a = FF(a, b, c, d, x[12], 7, 0x6b901122);
      d = FF(d, a, b, c, x[13], 12, 0xfd987193);
      c = FF(c, d, a, b, x[14], 17, 0xa679438e);
      b = FF(b, c, d, a, x[15], 22, 0x49b40821);

      a = GG(a, b, c, d, x[1], 5, 0xf61e2562);
      d = GG(d, a, b, c, x[6], 9, 0xc040b340);
      c = GG(c, d, a, b, x[11], 14, 0x265e5a51);
      b = GG(b, c, d, a, x[0], 20, 0xe9b6c7aa);
      a = GG(a, b, c, d, x[5], 5, 0xd62f105d);
      d = GG(d, a, b, c, x[10], 9, 0x02441453);
      c = GG(c, d, a, b, x[15], 14, 0xd8a1e681);
      b = GG(b, c, d, a, x[4], 20, 0xe7d3fbc8);
      a = GG(a, b, c, d, x[9], 5, 0x21e1cde6);
      d = GG(d, a, b, c, x[14], 9, 0xc33707d6);
      c = GG(c, d, a, b, x[3], 14, 0xf4d50d87);
      b = GG(b, c, d, a, x[8], 20, 0x455a14ed);
      a = GG(a, b, c, d, x[13], 5, 0xa9e3e905);
      d = GG(d, a, b, c, x[2], 9, 0xfcefa3f8);
      c = GG(c, d, a, b, x[7], 14, 0x676f02d9);
      b = GG(b, c, d, a, x[12], 20, 0x8d2a4c8a);

      a = HH(a, b, c, d, x[5], 4, 0xfffa3942);
      d = HH(d, a, b, c, x[8], 11, 0x8771f681);
      c = HH(c, d, a, b, x[11], 16, 0x6d9d6122);
      b = HH(b, c, d, a, x[14], 23, 0xfde5380c);
      a = HH(a, b, c, d, x[1], 4, 0xa4beea44);
      d = HH(d, a, b, c, x[4], 11, 0x4bdecfa9);
      c = HH(c, d, a, b, x[7], 16, 0xf6bb4b60);
      b = HH(b, c, d, a, x[10], 23, 0xbebfbc70);
      a = HH(a, b, c, d, x[13], 4, 0x289b7ec6);
      d = HH(d, a, b, c, x[0], 11, 0xeaa127fa);
      c = HH(c, d, a, b, x[3], 16, 0xd4ef3085);
      b = HH(b, c, d, a, x[6], 23, 0x04881d05);
      a = HH(a, b, c, d, x[9], 4, 0xd9d4d039);
      d = HH(d, a, b, c, x[12], 11, 0xe6db99e5);
      c = HH(c, d, a, b, x[15], 16, 0x1fa27cf8);
      b = HH(b, c, d, a, x[2], 23, 0xc4ac5665);

      a = II(a, b, c, d, x[0], 6, 0xf4292244);
      d = II(d, a, b, c, x[7], 10, 0x432aff97);
      c = II(c, d, a, b, x[14], 15, 0xab9423a7);
      b = II(b, c, d, a, x[5], 21, 0xfc93a039);
      a = II(a, b, c, d, x[12], 6, 0x655b59c3);
      d = II(d, a, b, c, x[3], 10, 0x8f0ccc92);
      c = II(c, d, a, b, x[10], 15, 0xffeff47d);
      b = II(b, c, d, a, x[1], 21, 0x85845dd1);
      a = II(a, b, c, d, x[8], 6, 0x6fa87e4f);
      d = II(d, a, b, c, x[15], 10, 0xfe2ce6e0);
      c = II(c, d, a, b, x[6], 15, 0xa3014314);
      b = II(b, c, d, a, x[13], 21, 0x4e0811a1);
      a = II(a, b, c, d, x[4], 6, 0xf7537e82);
      d = II(d, a, b, c, x[11], 10, 0xbd3af235);
      c = II(c, d, a, b, x[2], 15, 0x2ad7d2bb);
      b = II(b, c, d, a, x[9], 21, 0xeb86d391);

      a = addUnsigned(a, AA);
      b = addUnsigned(b, BB);
      c = addUnsigned(c, CC);
      d = addUnsigned(d, DD);
    }

    const out = new Uint8Array(16);
    const words = [a, b, c, d];
    for (let w = 0; w < 4; w++) {
      out[w * 4] = words[w] & 0xff;
      out[w * 4 + 1] = (words[w] >>> 8) & 0xff;
      out[w * 4 + 2] = (words[w] >>> 16) & 0xff;
      out[w * 4 + 3] = (words[w] >>> 24) & 0xff;
    }
    return out;
  }

  /**
   * Pads or truncates a password string to exactly 32 bytes using PDF standard padding.
   */
  private padPassword(password: string): Uint8Array {
    const enc = new TextEncoder().encode(password || '');
    const out = new Uint8Array(32);
    if (enc.length >= 32) {
      out.set(enc.slice(0, 32));
    } else {
      out.set(enc);
      out.set(PDF_PADDING.slice(0, 32 - enc.length), enc.length);
    }
    return out;
  }

  /**
   * Standard RC4 stream cipher (ISO 32000-1 Section 7.6.2).
   */
  private rc4(key: Uint8Array, data: Uint8Array): Uint8Array {
    const s = new Uint8Array(256);
    for (let i = 0; i < 256; i++) s[i] = i;
    let j = 0;
    for (let i = 0; i < 256; i++) {
      j = (j + s[i] + key[i % key.length]) & 0xff;
      const tmp = s[i];
      s[i] = s[j];
      s[j] = tmp;
    }
    const out = new Uint8Array(data.length);
    let i = 0;
    j = 0;
    for (let k = 0; k < data.length; k++) {
      i = (i + 1) & 0xff;
      j = (j + s[i]) & 0xff;
      const tmp = s[i];
      s[i] = s[j];
      s[j] = tmp;
      out[k] = data[k] ^ s[(s[i] + s[j]) & 0xff];
    }
    return out;
  }

  /**
   * Compute Owner Hash (/O), User Hash (/U), and 128-bit encryption key
   * per ISO 32000-1 Standard Security Handler Revision 3 (Algorithms 3.2, 3.3, 3.4).
   */
  async computeSecurityHashes(
    userPass: string,
    ownerPass: string,
    permissions: number,
    fileId: Uint8Array
  ): Promise<{ O: Uint8Array; U: Uint8Array; encryptionKey: Uint8Array }> {
    const paddedOwner = this.padPassword(ownerPass || userPass);
    const paddedUser = this.padPassword(userPass);

    // Algorithm 3.3: Compute /O
    let oKey = await this.md5(paddedOwner);
    for (let i = 0; i < 50; i++) {
      oKey = await this.md5(oKey.slice(0, 16));
    }
    let O = this.rc4(oKey.slice(0, 16), paddedUser);
    for (let i = 1; i <= 19; i++) {
      const iterKey = new Uint8Array(16);
      for (let b = 0; b < 16; b++) iterKey[b] = oKey[b] ^ i;
      O = this.rc4(iterKey, O);
    }

    // Algorithm 3.2: Compute 128-bit file encryption key
    const pBytes = new Uint8Array(4);
    pBytes[0] = permissions & 0xff;
    pBytes[1] = (permissions >>> 8) & 0xff;
    pBytes[2] = (permissions >>> 16) & 0xff;
    pBytes[3] = (permissions >>> 24) & 0xff;

    const keyBuf = new Uint8Array(paddedUser.length + O.length + 4 + fileId.length);
    keyBuf.set(paddedUser, 0);
    keyBuf.set(O, paddedUser.length);
    keyBuf.set(pBytes, paddedUser.length + O.length);
    keyBuf.set(fileId, paddedUser.length + O.length + 4);

    let digest = await this.md5(keyBuf);
    for (let i = 0; i < 50; i++) {
      digest = await this.md5(digest.slice(0, 16));
    }
    const encryptionKey = digest.slice(0, 16);

    // Algorithm 3.5: Compute /U (Revision 3)
    const uBuf = new Uint8Array(32 + fileId.length);
    uBuf.set(PDF_PADDING, 0);
    uBuf.set(fileId, 32);
    let uHash = this.rc4(encryptionKey, await this.md5(uBuf));
    for (let i = 1; i <= 19; i++) {
      const iterKey = new Uint8Array(16);
      for (let b = 0; b < 16; b++) iterKey[b] = encryptionKey[b] ^ i;
      uHash = this.rc4(iterKey, uHash);
    }

    const U = new Uint8Array(32);
    U.set(uHash.slice(0, 16), 0); // Remaining 16 bytes are arbitrary zero padding

    return { O, U, encryptionKey };
  }

  private concatBytes(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
    const total = parts.reduce((acc, p) => acc + p.length, 0);
    const out = new Uint8Array(new ArrayBuffer(total));
    let offset = 0;
    for (const p of parts) {
      out.set(p, offset);
      offset += p.length;
    }
    return out;
  }

  private toHex(buf: Uint8Array): string {
    let hex = '';
    for (let i = 0; i < buf.length; i++) {
      hex += buf[i].toString(16).padStart(2, '0');
    }
    return hex;
  }

  private async shaDigest(algo: 'SHA-256' | 'SHA-384' | 'SHA-512', data: Uint8Array): Promise<Uint8Array<ArrayBuffer>> {
    const copy = new Uint8Array(new ArrayBuffer(data.byteLength));
    copy.set(data);
    const digest = await crypto.subtle.digest(algo, copy);
    return new Uint8Array(digest);
  }

  private async aesCbcEncryptNoPad(
    keyBytes: Uint8Array,
    ivBytes: Uint8Array,
    plaintext: Uint8Array
  ): Promise<Uint8Array<ArrayBuffer>> {
    const k = new Uint8Array(new ArrayBuffer(keyBytes.byteLength));
    k.set(keyBytes);
    const iv = new Uint8Array(new ArrayBuffer(16));
    iv.set(ivBytes.subarray(0, 16));
    const data = new Uint8Array(new ArrayBuffer(plaintext.byteLength));
    data.set(plaintext);
    const cryptoKey = await crypto.subtle.importKey('raw', k, { name: 'AES-CBC' }, false, ['encrypt']);
    const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, cryptoKey, data));
    // Web Crypto AES-CBC appends PKCS#7 padding; slice to exact input length for NoPad operations
    const out = new Uint8Array(new ArrayBuffer(plaintext.byteLength));
    out.set(encrypted.subarray(0, plaintext.byteLength));
    return out;
  }

  private async aes256CbcEncryptWithIv(
    aesKey: CryptoKey,
    plaintext: Uint8Array
  ): Promise<Uint8Array<ArrayBuffer>> {
    const iv = new Uint8Array(new ArrayBuffer(16));
    crypto.getRandomValues(iv);
    const data = new Uint8Array(new ArrayBuffer(plaintext.byteLength));
    data.set(plaintext);
    const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, aesKey, data));
    return this.concatBytes(iv, cipher);
  }

  /**
   * ISO 32000-2 Section 7.6.4.3.4 Algorithm 2.B:
   * Computing a hash for Revision 6 (AES-256).
   */
  async computeR6Hash(
    passwordBytes: Uint8Array,
    salt: Uint8Array,
    uValue: Uint8Array = new Uint8Array(0)
  ): Promise<Uint8Array<ArrayBuffer>> {
    const truncatedPass = passwordBytes.subarray(0, 127);
    let K = await this.shaDigest('SHA-256', this.concatBytes(truncatedPass, salt, uValue));

    let round = 0;
    while (true) {
      const unit = this.concatBytes(truncatedPass, K, uValue);
      const K1 = new Uint8Array(new ArrayBuffer(unit.length * 64));
      for (let r = 0; r < 64; r++) {
        K1.set(unit, r * unit.length);
      }

      const E = await this.aesCbcEncryptNoPad(K.subarray(0, 16), K.subarray(16, 32), K1);

      let mod3 = 0;
      for (let j = 0; j < 16; j++) {
        mod3 = (mod3 * 256 + E[j]) % 3;
      }

      if (mod3 === 0) {
        K = await this.shaDigest('SHA-256', E);
      } else if (mod3 === 1) {
        K = await this.shaDigest('SHA-384', E);
      } else {
        K = await this.shaDigest('SHA-512', E);
      }

      round++;
      if (round >= 64 && E[E.length - 1] <= round - 32) {
        break;
      }
    }

    const out = new Uint8Array(new ArrayBuffer(32));
    out.set(K.subarray(0, 32));
    return out;
  }

  /**
   * Compute /O, /U, /OE, /UE, /Perms, and 256-bit file encryption key
   * per ISO 32000-2 Section 7.6.4 (Standard Security Handler Revision 6).
   */
  async computeR6SecurityHashes(
    userPass: string,
    ownerPass: string,
    permissions: number
  ): Promise<{
    O: Uint8Array<ArrayBuffer>;
    U: Uint8Array<ArrayBuffer>;
    OE: Uint8Array<ArrayBuffer>;
    UE: Uint8Array<ArrayBuffer>;
    Perms: Uint8Array<ArrayBuffer>;
    fileKey: Uint8Array<ArrayBuffer>;
  }> {
    const encoder = new TextEncoder();
    const uPass = encoder.encode(userPass || '').subarray(0, 127);
    const oPass = encoder.encode(ownerPass || userPass || '').subarray(0, 127);

    const fileKey = new Uint8Array(new ArrayBuffer(32));
    crypto.getRandomValues(fileKey);

    const uValSalt = new Uint8Array(new ArrayBuffer(8));
    const uKeySalt = new Uint8Array(new ArrayBuffer(8));
    const oValSalt = new Uint8Array(new ArrayBuffer(8));
    const oKeySalt = new Uint8Array(new ArrayBuffer(8));
    crypto.getRandomValues(uValSalt);
    crypto.getRandomValues(uKeySalt);
    crypto.getRandomValues(oValSalt);
    crypto.getRandomValues(oKeySalt);

    const zeroIv = new Uint8Array(new ArrayBuffer(16));

    // User hash /U (48 bytes) and /UE (32 bytes)
    const uHash = await this.computeR6Hash(uPass, uValSalt);
    const U = this.concatBytes(uHash, uValSalt, uKeySalt);
    const uEncKey = await this.computeR6Hash(uPass, uKeySalt);
    const UE = await this.aesCbcEncryptNoPad(uEncKey, zeroIv, fileKey);

    // Owner hash /O (48 bytes) and /OE (32 bytes)
    const oHash = await this.computeR6Hash(oPass, oValSalt, U);
    const O = this.concatBytes(oHash, oValSalt, oKeySalt);
    const oEncKey = await this.computeR6Hash(oPass, oKeySalt, U);
    const OE = await this.aesCbcEncryptNoPad(oEncKey, zeroIv, fileKey);

    // /Perms (16 bytes): AES-256-ECB (single block with zero IV) of permissions + 'Tadb' + random
    const permsBlock = new Uint8Array(new ArrayBuffer(16));
    permsBlock[0] = permissions & 0xff;
    permsBlock[1] = (permissions >>> 8) & 0xff;
    permsBlock[2] = (permissions >>> 16) & 0xff;
    permsBlock[3] = (permissions >>> 24) & 0xff;
    permsBlock[4] = 0xff;
    permsBlock[5] = 0xff;
    permsBlock[6] = 0xff;
    permsBlock[7] = 0xff;
    permsBlock[8] = 0x54; // 'T' (EncryptMetadata = true)
    permsBlock[9] = 0x61; // 'a'
    permsBlock[10] = 0x64; // 'd'
    permsBlock[11] = 0x62; // 'b'
    const rand4 = new Uint8Array(new ArrayBuffer(4));
    crypto.getRandomValues(rand4);
    permsBlock.set(rand4, 12);

    const Perms = await this.aesCbcEncryptNoPad(fileKey, zeroIv, permsBlock);

    return { O, U, OE, UE, Perms, fileKey };
  }

  private encryptPdfValueRc4(val: unknown, objKey: Uint8Array): unknown {
    if (val instanceof PDFString || val instanceof PDFHexString) {
      const raw = val.asBytes();
      const enc = this.rc4(objKey, raw);
      return PDFHexString.of(this.toHex(enc));
    }
    if (val instanceof PDFArray) {
      for (let i = 0; i < val.size(); i++) {
        const item = val.get(i);
        const updated = this.encryptPdfValueRc4(item, objKey);
        if (updated !== item) {
          val.set(i, updated as any);
        }
      }
      return val;
    }
    if (val instanceof PDFDict) {
      for (const [k, v] of val.entries()) {
        const updated = this.encryptPdfValueRc4(v, objKey);
        if (updated !== v) {
          val.set(k, updated as any);
        }
      }
      return val;
    }
    return val;
  }

  private async encryptPdfValueAes256(val: unknown, aesKey: CryptoKey): Promise<unknown> {
    if (val instanceof PDFString || val instanceof PDFHexString) {
      const raw = val.asBytes();
      const enc = await this.aes256CbcEncryptWithIv(aesKey, raw);
      return PDFHexString.of(this.toHex(enc));
    }
    if (val instanceof PDFArray) {
      for (let i = 0; i < val.size(); i++) {
        const item = val.get(i);
        const updated = await this.encryptPdfValueAes256(item, aesKey);
        if (updated !== item) {
          val.set(i, updated as any);
        }
      }
      return val;
    }
    if (val instanceof PDFDict) {
      for (const [k, v] of val.entries()) {
        const updated = await this.encryptPdfValueAes256(v, aesKey);
        if (updated !== v) {
          val.set(k, updated as any);
        }
      }
      return val;
    }
    return val;
  }

  /**
   * Encrypt a PDF document (offloads to Web Worker when available, with direct fallback).
   * Defaults to PDF 2.0 Standard Security Handler Revision 6 (V=5, R=6, AES-256-CBC).
   */
  async encryptPdf(
    pdfBytes: Uint8Array,
    options: PasswordProtectOptions,
    workerOpts?: { signal?: AbortSignal; onProgress?: (pct: number, message: string) => void }
  ): Promise<Uint8Array> {
    if (typeof Worker !== 'undefined' && typeof window !== 'undefined') {
      const { pdfWorkerClient } = await import('./pdfWorkerClient');
      return pdfWorkerClient.encryptPdf(pdfBytes, options, {
        ...workerOpts,
        fallback: () => this.encryptPdfDirect(pdfBytes, options),
      });
    }
    return this.encryptPdfDirect(pdfBytes, options);
  }

  /**
   * Direct in-context PDF encryption implementation (used by worker and non-worker fallbacks).
   */
  async encryptPdfDirect(
    pdfBytes: Uint8Array,
    options: PasswordProtectOptions
  ): Promise<Uint8Array> {
    const userPass = options.userPassword || '';
    const ownerPass = options.ownerPassword || userPass;
    const permsInt = this.computePermissionsInteger(options.permissions);
    const algorithm = options.algorithm || 'aes-256';

    const fileId = new Uint8Array(new ArrayBuffer(16));
    crypto.getRandomValues(fileId);

    const pdfDoc = await PDFDocument.load(pdfBytes.slice(), { updateMetadata: false });

    if (algorithm === 'rc4-128') {
      const { O, U, encryptionKey } = await this.computeSecurityHashes(
        userPass,
        ownerPass,
        permsInt,
        fileId
      );

      for (const [ref, obj] of pdfDoc.context.enumerateIndirectObjects()) {
        const keyInput = new Uint8Array(encryptionKey.length + 5);
        keyInput.set(encryptionKey, 0);
        keyInput[encryptionKey.length] = ref.objectNumber & 0xff;
        keyInput[encryptionKey.length + 1] = (ref.objectNumber >>> 8) & 0xff;
        keyInput[encryptionKey.length + 2] = (ref.objectNumber >>> 16) & 0xff;
        keyInput[encryptionKey.length + 3] = ref.generationNumber & 0xff;
        keyInput[encryptionKey.length + 4] = (ref.generationNumber >>> 8) & 0xff;
        const objKey = (await this.md5(keyInput)).slice(0, 16);

        if (obj instanceof PDFRawStream) {
          this.encryptPdfValueRc4(obj.dict, objKey);
          const encContents = this.rc4(objKey, obj.contents);
          obj.dict.set(PDFName.of('Length'), pdfDoc.context.obj(encContents.byteLength));
          pdfDoc.context.assign(ref, PDFRawStream.of(obj.dict, encContents));
        } else {
          this.encryptPdfValueRc4(obj, objKey);
        }
      }

      const encryptDict = pdfDoc.context.obj({
        Filter: PDFName.of('Standard'),
        V: 2,
        R: 3,
        Length: 128,
        P: permsInt,
        O: PDFHexString.of(this.toHex(O)),
        U: PDFHexString.of(this.toHex(U)),
      });
      const encryptRef = pdfDoc.context.register(encryptDict);
      const idHex = PDFHexString.of(this.toHex(fileId));
      pdfDoc.context.trailerInfo.Encrypt = encryptRef;
      pdfDoc.context.trailerInfo.ID = pdfDoc.context.obj([idHex, idHex]);

      return await pdfDoc.save({ useObjectStreams: false });
    }

    // Default: PDF 2.0 AES-256 (V=5, R=6)
    const { O, U, OE, UE, Perms, fileKey } = await this.computeR6SecurityHashes(
      userPass,
      ownerPass,
      permsInt
    );

    const aesFileKey = await crypto.subtle.importKey(
      'raw',
      fileKey,
      { name: 'AES-CBC' },
      false,
      ['encrypt']
    );

    for (const [ref, obj] of pdfDoc.context.enumerateIndirectObjects()) {
      if (obj instanceof PDFRawStream) {
        await this.encryptPdfValueAes256(obj.dict, aesFileKey);
        const encContents = await this.aes256CbcEncryptWithIv(aesFileKey, obj.contents);
        obj.dict.set(PDFName.of('Length'), pdfDoc.context.obj(encContents.byteLength));
        pdfDoc.context.assign(ref, PDFRawStream.of(obj.dict, encContents));
      } else {
        await this.encryptPdfValueAes256(obj, aesFileKey);
      }
    }

    const stdCf = pdfDoc.context.obj({
      AuthEvent: PDFName.of('DocOpen'),
      CFM: PDFName.of('AESV3'),
      Length: 32,
    });
    const cfDict = pdfDoc.context.obj({
      StdCF: stdCf,
    });
    const encryptDict = pdfDoc.context.obj({
      Filter: PDFName.of('Standard'),
      V: 5,
      R: 6,
      Length: 256,
      CF: cfDict,
      StmF: PDFName.of('StdCF'),
      StrF: PDFName.of('StdCF'),
      EncryptMetadata: true,
      P: permsInt,
      O: PDFHexString.of(this.toHex(O)),
      U: PDFHexString.of(this.toHex(U)),
      OE: PDFHexString.of(this.toHex(OE)),
      UE: PDFHexString.of(this.toHex(UE)),
      Perms: PDFHexString.of(this.toHex(Perms)),
    });
    const encryptRef = pdfDoc.context.register(encryptDict);
    const idHex = PDFHexString.of(this.toHex(fileId));
    pdfDoc.context.trailerInfo.Encrypt = encryptRef;
    pdfDoc.context.trailerInfo.ID = pdfDoc.context.obj([idHex, idHex]);

    return await pdfDoc.save({ useObjectStreams: false });
  }

  private bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
    return diff === 0;
  }

  private async aesCbcDecryptNoPad(
    keyBytes: Uint8Array,
    ivBytes: Uint8Array,
    ciphertext: Uint8Array
  ): Promise<Uint8Array<ArrayBuffer>> {
    // Encrypt a known padding block or use Web Crypto by appending a valid PKCS#7 padding block?
    // Simpler: decrypting AES-CBC without padding in Web Crypto is not directly exposed for arbitrary blocks,
    // EXCEPT for single/double blocks we can't forge the padding block without knowing plaintext.
    // Instead, use a tiny pure-TS AES-256 block decrypt OR compute via subtle? No — subtle requires valid PKCS#7!
    // Wait: we have keyBytes and ciphertext. Let's check: for UE/OE (32 bytes) with zero IV,
    // we can decrypt block-by-block? No, subtle.decrypt checks the last block's padding!
    // So let's implement a compact, constant-time-clean AES block decrypt (AES-256) for 16-byte blocks (32-byte UE/OE = 2 blocks)!
    return this.aes256CbcDecryptBlocksNoPad(keyBytes, ivBytes, ciphertext);
  }

  private aes256CbcDecryptBlocksNoPad(
    keyBytes: Uint8Array,
    ivBytes: Uint8Array,
    ciphertext: Uint8Array
  ): Uint8Array<ArrayBuffer> {
    // Standard FIPS 197 AES-256 (Nk=8, Nr=14) single-block decrypt + CBC chaining for UE/OE (no padding)
    const SBOX_INV = new Uint8Array([
      0x52,0x09,0x6a,0xd5,0x30,0x36,0xa5,0x38,0xbf,0x40,0xa3,0x9e,0x81,0xf3,0xd7,0xfb,
      0x7c,0xe3,0x39,0x82,0x9b,0x2f,0xff,0x87,0x34,0x8e,0x43,0x44,0xc4,0xde,0xe9,0xcb,
      0x54,0x7b,0x94,0x32,0xa6,0xc2,0x23,0x3d,0xee,0x4c,0x95,0x0b,0x42,0xfa,0xc3,0x4e,
      0x08,0x2e,0xa1,0x66,0x28,0xd9,0x24,0xb2,0x76,0x5b,0xa2,0x49,0x6d,0x8b,0xd1,0x25,
      0x72,0xf8,0xf6,0x64,0x86,0x68,0x98,0x16,0xd4,0xa4,0x5c,0xcc,0x5d,0x65,0xb6,0x92,
      0x6c,0x70,0x48,0x50,0xfd,0xed,0xb9,0xda,0x5e,0x15,0x46,0x57,0xa7,0x8d,0x9d,0x84,
      0x90,0xd8,0xab,0x00,0x8c,0xbc,0xd3,0x0a,0xf7,0xe4,0x58,0x05,0xb8,0xb3,0x45,0x06,
      0xd0,0x2c,0x1e,0x8f,0xca,0x3f,0x0f,0x02,0xc1,0xaf,0xbd,0x03,0x01,0x13,0x8a,0x6b,
      0x3a,0x91,0x11,0x41,0x4f,0x67,0xdc,0xea,0x97,0xf2,0xcf,0xce,0xf0,0xb4,0xe6,0x73,
      0x96,0xac,0x74,0x22,0xe7,0xad,0x35,0x85,0xe2,0xf9,0x37,0xe8,0x1c,0x75,0xdf,0x6e,
      0x47,0xf1,0x1a,0x71,0x1d,0x29,0xc5,0x89,0x6f,0xb7,0x62,0x0e,0xaa,0x18,0xbe,0x1b,
      0xfc,0x56,0x3e,0x4b,0xc6,0xd2,0x79,0x20,0x9a,0xdb,0xc0,0xfe,0x78,0xcd,0x5a,0xf4,
      0x1f,0xdd,0xa8,0x33,0x88,0x07,0xc7,0x31,0xb1,0x12,0x10,0x59,0x27,0x80,0xec,0x5f,
      0x60,0x51,0x7f,0xa9,0x19,0xb5,0x4a,0x0d,0x2d,0xe5,0x7a,0x9f,0x93,0xc9,0x9c,0xef,
      0xa0,0xe0,0x3b,0x4d,0xae,0x2a,0xf5,0xb0,0xc8,0xeb,0xbb,0x3c,0x83,0x53,0x99,0x61,
      0x17,0x2b,0x04,0x7e,0xba,0x77,0xd6,0x26,0xe1,0x69,0x14,0x63,0x55,0x21,0x0c,0x7d,
    ]);
    const SBOX = new Uint8Array([
      0x63,0x7c,0x77,0x7b,0xf2,0x6b,0x6f,0xc5,0x30,0x01,0x67,0x2b,0xfe,0xd7,0xab,0x76,
      0xca,0x82,0xc9,0x7d,0xfa,0x59,0x47,0xf0,0xad,0xd4,0xa2,0xaf,0x9c,0xa4,0x72,0xc0,
      0xb7,0xfd,0x93,0x26,0x36,0x3f,0xf7,0xcc,0x34,0xa5,0xe5,0xf1,0x71,0xd8,0x31,0x15,
      0x04,0xc7,0x23,0xc3,0x18,0x96,0x05,0x9a,0x07,0x12,0x80,0xe2,0xeb,0x27,0xb2,0x75,
      0x09,0x83,0x2c,0x1a,0x1b,0x6e,0x5a,0xa0,0x52,0x3b,0xd6,0xb3,0x29,0xe3,0x2f,0x84,
      0x53,0xd1,0x00,0xed,0x20,0xfc,0xb1,0x5b,0x6a,0xcb,0xbe,0x39,0x4a,0x4c,0x58,0xcf,
      0xd0,0xef,0xaa,0xfb,0x43,0x4d,0x33,0x85,0x45,0xf9,0x02,0x7f,0x50,0x3c,0x9f,0xa8,
      0x51,0xa3,0x40,0x8f,0x92,0x9d,0x38,0xf5,0xbc,0xb6,0xda,0x21,0x10,0xff,0xf3,0xd2,
      0xcd,0x0c,0x13,0xec,0x5f,0x97,0x44,0x17,0xc4,0xa7,0x7e,0x3d,0x64,0x5d,0x19,0x73,
      0x60,0x81,0x4f,0xdc,0x22,0x2a,0x90,0x88,0x46,0xee,0xb8,0x14,0xde,0x5e,0x0b,0xdb,
      0xe0,0x32,0x3a,0x0a,0x49,0x06,0x24,0x5c,0xc2,0xd3,0xac,0x62,0x91,0x95,0xe4,0x79,
      0xe7,0xc8,0x37,0x6d,0x8d,0xd5,0x4e,0xa9,0x6c,0x56,0xf4,0xea,0x65,0x7a,0xae,0x08,
      0xba,0x78,0x25,0x2e,0x1c,0xa6,0xb4,0xc6,0xe8,0xdd,0x74,0x1f,0x4b,0xbd,0x8b,0x8a,
      0x70,0x3e,0xb5,0x66,0x48,0x03,0xf6,0x0e,0x61,0x35,0x57,0xb9,0x86,0xc1,0x1d,0x9e,
      0xe1,0xf8,0x98,0x11,0x69,0xd9,0x8e,0x94,0x9b,0x1e,0x87,0xe9,0xce,0x55,0x28,0xdf,
      0x8c,0xa1,0x89,0x0d,0xbf,0xe6,0x42,0x68,0x41,0x99,0x2d,0x0f,0xb0,0x54,0xbb,0x16,
    ]);
    const RCON = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40];
    const xtime = (a: number) => ((a << 1) ^ ((a & 0x80) ? 0x1b : 0)) & 0xff;
    const mul = (a: number, b: number) => {
      let r = 0;
      let aa = a;
      let bb = b;
      while (bb > 0) {
        if (bb & 1) r ^= aa;
        aa = xtime(aa);
        bb >>= 1;
      }
      return r;
    };

    // Key expansion for AES-256 (32-byte key -> 60 words = 240 bytes)
    const rk = new Uint8Array(240);
    rk.set(keyBytes.subarray(0, 32), 0);
    let rconIdx = 0;
    for (let i = 32; i < 240; i += 4) {
      let t0 = rk[i - 4];
      let t1 = rk[i - 3];
      let t2 = rk[i - 2];
      let t3 = rk[i - 1];
      if (i % 32 === 0) {
        const tmp = SBOX[t1] ^ RCON[rconIdx++];
        t1 = SBOX[t2];
        t2 = SBOX[t3];
        t3 = SBOX[t0];
        t0 = tmp;
      } else if (i % 32 === 16) {
        t0 = SBOX[t0];
        t1 = SBOX[t1];
        t2 = SBOX[t2];
        t3 = SBOX[t3];
      }
      rk[i] = rk[i - 32] ^ t0;
      rk[i + 1] = rk[i - 31] ^ t1;
      rk[i + 2] = rk[i - 30] ^ t2;
      rk[i + 3] = rk[i - 29] ^ t3;
    }

    const out = new Uint8Array(new ArrayBuffer(ciphertext.length));
    let prev = ivBytes.subarray(0, 16);

    for (let off = 0; off + 16 <= ciphertext.length; off += 16) {
      const state = new Uint8Array(16);
      const block = ciphertext.subarray(off, off + 16);
      for (let i = 0; i < 16; i++) state[i] = block[i] ^ rk[14 * 16 + i];

      for (let round = 13; round >= 0; round--) {
        // InvShiftRows
        const t1 = state[13]; state[13] = state[9]; state[9] = state[5]; state[5] = state[1]; state[1] = t1;
        const t2 = state[2]; state[2] = state[10]; state[10] = t2;
        const t6 = state[6]; state[6] = state[14]; state[14] = t6;
        const t3 = state[3]; state[3] = state[7]; state[7] = state[11]; state[11] = state[15]; state[15] = t3;

        // InvSubBytes + AddRoundKey
        for (let i = 0; i < 16; i++) {
          state[i] = SBOX_INV[state[i]] ^ rk[round * 16 + i];
        }

        // InvMixColumns (skip on round 0)
        if (round > 0) {
          for (let c = 0; c < 4; c++) {
            const idx = c * 4;
            const s0 = state[idx], s1 = state[idx + 1], s2 = state[idx + 2], s3 = state[idx + 3];
            state[idx]     = mul(0x0e, s0) ^ mul(0x0b, s1) ^ mul(0x0d, s2) ^ mul(0x09, s3);
            state[idx + 1] = mul(0x09, s0) ^ mul(0x0e, s1) ^ mul(0x0b, s2) ^ mul(0x0d, s3);
            state[idx + 2] = mul(0x0d, s0) ^ mul(0x09, s1) ^ mul(0x0e, s2) ^ mul(0x0b, s3);
            state[idx + 3] = mul(0x0b, s0) ^ mul(0x0d, s1) ^ mul(0x09, s2) ^ mul(0x0e, s3);
          }
        }
      }

      for (let i = 0; i < 16; i++) {
        out[off + i] = state[i] ^ prev[i];
      }
      prev = block;
    }

    return out;
  }

  private async aesCbcDecryptWithIv(
    aesKey: CryptoKey,
    dataWithIv: Uint8Array
  ): Promise<Uint8Array<ArrayBuffer>> {
    if (dataWithIv.length <= 16) return new Uint8Array(new ArrayBuffer(0));
    const iv = new Uint8Array(new ArrayBuffer(16));
    iv.set(dataWithIv.subarray(0, 16));
    const cipher = new Uint8Array(new ArrayBuffer(dataWithIv.length - 16));
    cipher.set(dataWithIv.subarray(16));
    const plain = await crypto.subtle.decrypt({ name: 'AES-CBC', iv }, aesKey, cipher);
    return new Uint8Array(plain);
  }

  private async decryptPdfValue(
    val: unknown,
    mode: 'rc4' | 'aes',
    rc4Key: Uint8Array | null,
    aesKey: CryptoKey | null
  ): Promise<unknown> {
    if (val instanceof PDFString || val instanceof PDFHexString) {
      const raw = val.asBytes();
      const dec =
        mode === 'aes' && aesKey
          ? await this.aesCbcDecryptWithIv(aesKey, raw)
          : rc4Key
            ? this.rc4(rc4Key, raw)
            : raw;
      return PDFHexString.of(this.toHex(dec));
    }
    if (val instanceof PDFArray) {
      for (let i = 0; i < val.size(); i++) {
        const item = val.get(i);
        const updated = await this.decryptPdfValue(item, mode, rc4Key, aesKey);
        if (updated !== item) val.set(i, updated as any);
      }
      return val;
    }
    if (val instanceof PDFDict) {
      for (const [k, v] of val.entries()) {
        const updated = await this.decryptPdfValue(v, mode, rc4Key, aesKey);
        if (updated !== v) val.set(k, updated as any);
      }
      return val;
    }
    return val;
  }

  /**
   * Direct vector-preserving PDF decryption implementation (used by worker and non-worker fallbacks).
   * Preserves selectable text, fonts, vector paths, embedded images, rotation, links, and metadata.
   */
  async unlockPdfVectorDirect(pdfBytes: Uint8Array, password: string): Promise<Uint8Array> {
    const pdfDoc = await PDFDocument.load(pdfBytes.slice(), {
      ignoreEncryption: true,
      updateMetadata: false,
    });

    const encryptRefOrDict = pdfDoc.context.trailerInfo.Encrypt;
    if (!encryptRefOrDict) {
      return pdfBytes;
    }

    const encryptDict = pdfDoc.context.lookup(encryptRefOrDict, PDFDict);
    const vNum = (encryptDict.lookup(PDFName.of('V')) as PDFNumber | undefined)?.asNumber?.() ?? 0;
    const rNum = (encryptDict.lookup(PDFName.of('R')) as PDFNumber | undefined)?.asNumber?.() ?? 0;
    const lengthBits = (encryptDict.lookup(PDFName.of('Length')) as PDFNumber | undefined)?.asNumber?.() ?? (vNum === 1 ? 40 : vNum === 5 ? 256 : 128);
    const pNum = (encryptDict.lookup(PDFName.of('P')) as PDFNumber | undefined)?.asNumber?.() ?? 0;

    const getBytesField = (name: string): Uint8Array => {
      const obj = encryptDict.lookup(PDFName.of(name));
      if (obj instanceof PDFString || obj instanceof PDFHexString) return obj.asBytes();
      return new Uint8Array(0);
    };

    const O = getBytesField('O');
    const U = getBytesField('U');
    const OE = getBytesField('OE');
    const UE = getBytesField('UE');

    let fileKey: Uint8Array<ArrayBuffer> | null = null;
    let cipherMode: 'aes256' | 'aes128' | 'rc4' = 'rc4';

    if (vNum === 5 && rNum === 6 && U.length >= 48 && O.length >= 48 && UE.length >= 32 && OE.length >= 32) {
      cipherMode = 'aes256';
      const passBytes = new TextEncoder().encode(password || '').subarray(0, 127);
      const zeroIv = new Uint8Array(new ArrayBuffer(16));

      const uTest = await this.computeR6Hash(passBytes, U.subarray(32, 40));
      if (this.bytesEqual(uTest, U.subarray(0, 32))) {
        const uEncKey = await this.computeR6Hash(passBytes, U.subarray(40, 48));
        fileKey = await this.aesCbcDecryptNoPad(uEncKey, zeroIv, UE.subarray(0, 32));
      } else {
        const oTest = await this.computeR6Hash(passBytes, O.subarray(32, 40), U);
        if (this.bytesEqual(oTest, O.subarray(0, 32))) {
          const oEncKey = await this.computeR6Hash(passBytes, O.subarray(40, 48), U);
          fileKey = await this.aesCbcDecryptNoPad(oEncKey, zeroIv, OE.subarray(0, 32));
        }
      }
    } else if ((vNum === 1 || vNum === 2 || vNum === 4) && rNum >= 2 && rNum <= 4) {
      // Check CFM for V=4
      if (vNum === 4) {
        const cfDict = encryptDict.lookup(PDFName.of('CF'));
        const stmF = encryptDict.lookup(PDFName.of('StmF'));
        if (cfDict instanceof PDFDict && stmF instanceof PDFName) {
          const stdCf = cfDict.lookup(stmF);
          if (stdCf instanceof PDFDict) {
            const cfm = stdCf.lookup(PDFName.of('CFM'));
            if (cfm instanceof PDFName && cfm.asString() === '/AESV2') {
              cipherMode = 'aes128';
            }
          }
        }
      }

      const idArr = pdfDoc.context.lookup(pdfDoc.context.trailerInfo.ID);
      let fileId: Uint8Array = new Uint8Array(0);
      if (idArr instanceof PDFArray && idArr.size() > 0) {
        const first = idArr.get(0);
        if (first instanceof PDFString || first instanceof PDFHexString) {
          fileId = first.asBytes();
        }
      }

      const keyLen = Math.max(5, Math.min(16, Math.floor(lengthBits / 8)));
      const deriveKeyFromUser = async (paddedUser: Uint8Array): Promise<Uint8Array<ArrayBuffer>> => {
        const pBytes = new Uint8Array(4);
        pBytes[0] = pNum & 0xff;
        pBytes[1] = (pNum >>> 8) & 0xff;
        pBytes[2] = (pNum >>> 16) & 0xff;
        pBytes[3] = (pNum >>> 24) & 0xff;
        const buf = this.concatBytes(paddedUser, O, pBytes, fileId);
        let digest = await this.md5(buf);
        if (rNum >= 3) {
          for (let i = 0; i < 50; i++) {
            digest = await this.md5(digest.subarray(0, keyLen));
          }
        }
        const out = new Uint8Array(new ArrayBuffer(keyLen));
        out.set(digest.subarray(0, keyLen));
        return out;
      };

      const verifyUserKey = async (candKey: Uint8Array): Promise<boolean> => {
        if (rNum === 2) {
          return this.bytesEqual(this.rc4(candKey, PDF_PADDING), U.subarray(0, 32));
        }
        const uHash = await this.md5(this.concatBytes(PDF_PADDING, fileId));
        let cur = this.rc4(candKey, uHash);
        for (let i = 1; i <= 19; i++) {
          const iterKey = new Uint8Array(candKey.length);
          for (let b = 0; b < candKey.length; b++) iterKey[b] = candKey[b] ^ i;
          cur = this.rc4(iterKey, cur);
        }
        return this.bytesEqual(cur.subarray(0, 16), U.subarray(0, 16));
      };

      // Try user password
      const candUserKey = await deriveKeyFromUser(this.padPassword(password || ''));
      if (await verifyUserKey(candUserKey)) {
        fileKey = candUserKey;
      } else {
        // Try owner password (Algorithm 3.3 inverted)
        let oKey = await this.md5(this.padPassword(password || ''));
        if (rNum >= 3) {
          for (let i = 0; i < 50; i++) oKey = await this.md5(oKey.subarray(0, keyLen));
        }
        let recoveredUser: Uint8Array = O.slice(0, 32);
        if (rNum === 2) {
          recoveredUser = this.rc4(oKey.subarray(0, keyLen), recoveredUser);
        } else {
          for (let i = 19; i >= 0; i--) {
            const iterKey = new Uint8Array(keyLen);
            for (let b = 0; b < keyLen; b++) iterKey[b] = oKey[b] ^ i;
            recoveredUser = this.rc4(iterKey, recoveredUser);
          }
        }
        const candOwnerKey = await deriveKeyFromUser(recoveredUser);
        if (await verifyUserKey(candOwnerKey)) {
          fileKey = candOwnerKey;
        }
      }
    } else {
      throw new Error(`Unsupported PDF encryption handler (V=${vNum}, R=${rNum})`);
    }

    if (!fileKey) {
      throw new Error('Incorrect password');
    }

    let aes256Key: CryptoKey | null = null;
    if (cipherMode === 'aes256') {
      aes256Key = await crypto.subtle.importKey('raw', fileKey, { name: 'AES-CBC' }, false, ['decrypt']);
    }

    const encryptRef = encryptRefOrDict instanceof PDFRef ? encryptRefOrDict : null;

    for (const [ref, obj] of pdfDoc.context.enumerateIndirectObjects()) {
      if (encryptRef && ref.objectNumber === encryptRef.objectNumber && ref.generationNumber === encryptRef.generationNumber) {
        continue;
      }

      if (cipherMode === 'aes256' && aes256Key) {
        if (obj instanceof PDFRawStream) {
          await this.decryptPdfValue(obj.dict, 'aes', null, aes256Key);
          const decContents = await this.aesCbcDecryptWithIv(aes256Key, obj.contents);
          obj.dict.set(PDFName.of('Length'), pdfDoc.context.obj(decContents.byteLength));
          pdfDoc.context.assign(ref, PDFRawStream.of(obj.dict, decContents));
        } else {
          await this.decryptPdfValue(obj, 'aes', null, aes256Key);
        }
      } else {
        const extra = cipherMode === 'aes128' ? 9 : 5;
        const keyInput = new Uint8Array(fileKey.length + extra);
        keyInput.set(fileKey, 0);
        keyInput[fileKey.length] = ref.objectNumber & 0xff;
        keyInput[fileKey.length + 1] = (ref.objectNumber >>> 8) & 0xff;
        keyInput[fileKey.length + 2] = (ref.objectNumber >>> 16) & 0xff;
        keyInput[fileKey.length + 3] = ref.generationNumber & 0xff;
        keyInput[fileKey.length + 4] = (ref.generationNumber >>> 8) & 0xff;
        if (cipherMode === 'aes128') {
          keyInput[fileKey.length + 5] = 0x73; // 's'
          keyInput[fileKey.length + 6] = 0x41; // 'A'
          keyInput[fileKey.length + 7] = 0x6c; // 'l'
          keyInput[fileKey.length + 8] = 0x54; // 'T'
        }
        const objKeyLen = Math.min(fileKey.length + 5, 16);
        const objKey = (await this.md5(keyInput)).subarray(0, objKeyLen);

        if (cipherMode === 'aes128') {
          const objAesKey = await crypto.subtle.importKey('raw', objKey.slice(), { name: 'AES-CBC' }, false, ['decrypt']);
          if (obj instanceof PDFRawStream) {
            await this.decryptPdfValue(obj.dict, 'aes', null, objAesKey);
            const decContents = await this.aesCbcDecryptWithIv(objAesKey, obj.contents);
            obj.dict.set(PDFName.of('Length'), pdfDoc.context.obj(decContents.byteLength));
            pdfDoc.context.assign(ref, PDFRawStream.of(obj.dict, decContents));
          } else {
            await this.decryptPdfValue(obj, 'aes', null, objAesKey);
          }
        } else {
          if (obj instanceof PDFRawStream) {
            await this.decryptPdfValue(obj.dict, 'rc4', objKey, null);
            const decContents = this.rc4(objKey, obj.contents);
            obj.dict.set(PDFName.of('Length'), pdfDoc.context.obj(decContents.byteLength));
            pdfDoc.context.assign(ref, PDFRawStream.of(obj.dict, decContents));
          } else {
            await this.decryptPdfValue(obj, 'rc4', objKey, null);
          }
        }
      }
    }

    delete pdfDoc.context.trailerInfo.Encrypt;
    if (encryptRef) {
      pdfDoc.context.delete(encryptRef);
    }

    return await pdfDoc.save({ useObjectStreams: true });
  }

  /**
   * Safe raster fallback when direct vector decryption encounters an unsupported PDF structure.
   */
  private async unlockPdfRasterFallback(pdfBytes: Uint8Array, password: string): Promise<Uint8Array> {
    const loadingTask = pdfjsLib.getDocument({
      data: pdfBytes.slice(),
      password: password || '',
    });

    const pdfDocProxy = await loadingTask.promise;
    const numPages = pdfDocProxy.numPages;

    const newDoc = await PDFDocument.create();

    for (let p = 1; p <= numPages; p++) {
      const pageProxy = await pdfDocProxy.getPage(p);
      const baseViewport = pageProxy.getViewport({ scale: 1.0 });
      const page = newDoc.addPage([baseViewport.width, baseViewport.height]);

      if (typeof document !== 'undefined') {
        const scale = Math.min(2.0, 1500 / Math.max(1, baseViewport.width, baseViewport.height));
        const renderViewport = pageProxy.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(renderViewport.width));
        canvas.height = Math.max(1, Math.round(renderViewport.height));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await pageProxy.render({ canvasContext: ctx, viewport: renderViewport }).promise;
          const jpgBlob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, 'image/jpeg', 0.85)
          );
          canvas.width = 0;
          canvas.height = 0;
          if (jpgBlob) {
            const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
            const img = await newDoc.embedJpg(jpgBytes);
            page.drawImage(img, {
              x: 0,
              y: 0,
              width: baseViewport.width,
              height: baseViewport.height,
            });
          }
        }
      }
    }

    return await newDoc.save({ useObjectStreams: true });
  }

  /**
   * Unlock an encrypted PDF document with detailed mode reporting ('vector' vs 'raster-fallback').
   */
  async unlockPdfDetailed(
    pdfBytes: Uint8Array,
    password: string
  ): Promise<{ pdfBytes: Uint8Array; mode: 'vector' | 'raster-fallback'; warning?: string }> {
    // Authenticate with PDF.js first so incorrect passwords fail immediately and cleanly
    const loadingTask = pdfjsLib.getDocument({
      data: pdfBytes.slice(),
      password: password || '',
    });
    const pdfDocProxy = await loadingTask.promise;
    const expectedPages = pdfDocProxy.numPages;

    try {
      const unlockedBytes =
        typeof Worker !== 'undefined' && typeof window !== 'undefined'
          ? await (await import('./pdfWorkerClient')).pdfWorkerClient.unlockPdfVector(
              pdfBytes,
              password,
              { fallback: () => this.unlockPdfVectorDirect(pdfBytes, password) }
            )
          : await this.unlockPdfVectorDirect(pdfBytes, password);
      const verified = await PDFDocument.load(unlockedBytes, { updateMetadata: false });
      if (verified.getPageCount() === expectedPages) {
        return { pdfBytes: unlockedBytes, mode: 'vector' };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'Incorrect password') {
        throw err;
      }
      // Fall through to raster fallback for exotic/unsupported PDF structures
    }

    const fallbackBytes = await this.unlockPdfRasterFallback(pdfBytes, password);
    return {
      pdfBytes: fallbackBytes,
      mode: 'raster-fallback',
      warning: 'Document used an unsupported encryption structure and was unlocked via page rendering.',
    };
  }

  /**
   * Unlock an encrypted PDF document with a password, preserving vector text, images, links, and rotation.
   */
  async unlockPdf(pdfBytes: Uint8Array, password: string): Promise<Uint8Array> {
    const { pdfBytes: unlocked } = await this.unlockPdfDetailed(pdfBytes, password);
    return unlocked;
  }
}

export const passwordProtectService = new PasswordProtectService();
