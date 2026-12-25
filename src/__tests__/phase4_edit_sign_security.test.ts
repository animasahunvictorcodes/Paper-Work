import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import { documentSanitizer } from '../services/documentSanitizer';
import { passwordProtectService } from '../services/passwordProtectService';
import { verifyPdfOutput } from '../services/engine/pdfEngine';

const corpusDir = path.resolve(process.cwd(), 'test', 'corpus');
const readCorpus = (name: string) => new Uint8Array(fs.readFileSync(path.join(corpusDir, name)));

describe('Round 16 Phase 4: Edit, Sign & Security', () => {
  it('applies rotated diagonal watermark cleanly across rotated corpus pages', async () => {
    const src = readCorpus('rotated.pdf');
    const doc = await PDFDocument.load(src);
    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    for (const page of doc.getPages()) {
      const { width, height } = page.getSize();
      page.drawText('CONFIDENTIAL', {
        x: width * 0.2,
        y: height * 0.5,
        size: 32,
        font,
        color: rgb(0.5, 0.5, 0.5),
        opacity: 0.25,
        rotate: degrees(-45),
      });
    }
    const out = await doc.save({ useObjectStreams: true });
    expect((await verifyPdfOutput(out, 4)).ok).toBe(true);
  });

  it('edits metadata and strips hidden fields via documentSanitizer', async () => {
    const src = readCorpus('text_20p.pdf');
    const { sanitizedBytes } = await documentSanitizer.sanitizeDocument(src, {
      stripInfo: true,
      stripXmp: true,
      stripAnnotations: true,
      customTitle: 'Clean Title',
      customAuthor: 'Paper Work QA',
      producerChoice: 'blank',
    });
    const reopened = await PDFDocument.load(sanitizedBytes);
    expect(reopened.getTitle()).toBe('Clean Title');
    expect(reopened.getAuthor()).toBe('Paper Work QA');
  });

  it('encrypts with AES-256 R=6 and unlocks back to a valid vector PDF', async () => {
    const src = readCorpus('rotated.pdf');
    const encrypted = await passwordProtectService.encryptPdfDirect(src, {
      userPassword: 'phase4-password',
      ownerPassword: 'phase4-owner',
      algorithm: 'aes-256',
      permissions: {
        allowPrinting: 'high',
        allowCopying: true,
        allowModifying: true,
        allowAnnotating: true,
        allowAccessibility: true,
      },
    });
    expect(encrypted.byteLength).toBeGreaterThan(0);

    const unlocked = await passwordProtectService.unlockPdfVectorDirect(encrypted, 'phase4-password');
    const check = await verifyPdfOutput(unlocked, 4);
    expect(check.ok).toBe(true);
    expect(check.pageCount).toBe(4);
  });
});
