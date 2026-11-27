import { describe, it, expect } from 'vitest';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { comparePdfService } from '../services/comparePdfService';
import { formBuilderService, FormFieldDefinition } from '../services/formBuilderService';
import { batesNumberingService, BatesOptions } from '../services/batesNumberingService';
import { passwordProtectService, DocumentPermissions } from '../services/passwordProtectService';

async function createSamplePdf(pageTexts: string[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);

  for (const text of pageTexts) {
    const page = doc.addPage([600, 400]);
    page.drawText(text, {
      x: 50,
      y: 350,
      size: 14,
      font,
      color: rgb(0, 0, 0),
    });
  }

  return await doc.save();
}

describe('Bundle C1: Compare PDFs (Visual & Textual Diff View)', () => {
  it('correctly identifies word-level additions, deletions, and unchanged tokens', () => {
    const textA = 'The quick brown fox jumps over the lazy dog';
    const textB = 'The fast brown fox leaps over the lazy dog';

    const tokens = comparePdfService.diffWords(textA, textB);
    expect(tokens.length).toBeGreaterThan(0);

    const added = tokens.filter((t) => t.type === 'added').map((t) => t.text);
    const deleted = tokens.filter((t) => t.type === 'deleted').map((t) => t.text);
    const unchanged = tokens.filter((t) => t.type === 'unchanged').map((t) => t.text);

    expect(added).toContain('fast');
    expect(added).toContain('leaps');
    expect(deleted).toContain('quick');
    expect(deleted).toContain('jumps');
    expect(unchanged).toContain('The');
    expect(unchanged).toContain('brown');
    expect(unchanged).toContain('dog');
  });

  it('compares two real PDF documents and computes page summaries and statistics', async () => {
    const docABytes = await createSamplePdf([
      'Clause 1: Confidentiality Agreement. All terms remain secret.',
      'Clause 2: Payment shall be net 30 days upon invoice receipt.',
    ]);

    const docBBytes = await createSamplePdf([
      'Clause 1: Confidentiality Agreement. All terms remain confidential.',
      'Clause 2: Payment shall be net 60 days upon invoice receipt.',
    ]);

    const result = await comparePdfService.compareDocuments(
      docABytes,
      docBBytes,
      'Contract-v1.pdf',
      'Contract-v2.pdf'
    );

    expect(result.docAName).toBe('Contract-v1.pdf');
    expect(result.docBName).toBe('Contract-v2.pdf');
    expect(result.docAPageCount).toBe(2);
    expect(result.docBPageCount).toBe(2);
    expect(result.maxPages).toBe(2);
    expect(result.hasAnyChanges).toBe(true);
    expect(result.totalAdditions).toBeGreaterThan(0);
    expect(result.totalDeletions).toBeGreaterThan(0);

    // Verify per-page summaries
    expect(result.pageSummaries.length).toBe(2);
    expect(result.pageSummaries[0].hasChanges).toBe(true);
    expect(result.pageSummaries[0].addedWords).toContain('confidential.');
    expect(result.pageSummaries[0].deletedWords).toContain('secret.');
  });

  it('exports a valid multi-page PDF comparison audit report', async () => {
    const docABytes = await createSamplePdf(['Page 1 Original content']);
    const docBBytes = await createSamplePdf(['Page 1 Revised content with additions']);

    const comparison = await comparePdfService.compareDocuments(docABytes, docBBytes);
    const reportBytes = await comparePdfService.exportComparisonReport(comparison);

    expect(reportBytes.byteLength).toBeGreaterThan(0);

    // Verify report validity via PDFDocument
    const reportDoc = await PDFDocument.load(reportBytes);
    expect(reportDoc.getPageCount()).toBeGreaterThanOrEqual(1);
  });
});

describe('Bundle C2: Form Builder / Make Fillable (Standard AcroForms)', () => {
  it('adds interactive text fields, checkboxes, and dropdowns to a PDF', async () => {
    const baseBytes = await createSamplePdf(['Application Form - Please complete all fields below:']);

    const fields: FormFieldDefinition[] = [
      {
        id: 'f1',
        name: 'applicant_name',
        type: 'text',
        pageIndex: 0,
        x: 0.1,
        y: 0.3,
        width: 0.4,
        height: 0.05,
        required: true,
        defaultValue: 'Jane Doe',
      },
      {
        id: 'f2',
        name: 'terms_accepted',
        type: 'checkbox',
        pageIndex: 0,
        x: 0.1,
        y: 0.4,
        width: 0.04,
        height: 0.04,
        required: true,
        defaultValue: true,
      },
      {
        id: 'f3',
        name: 'role_selection',
        type: 'dropdown',
        pageIndex: 0,
        x: 0.1,
        y: 0.5,
        width: 0.35,
        height: 0.05,
        options: ['Admin', 'Manager', 'User'],
        defaultValue: 'Manager',
      },
    ];

    const formPdfBytes = await formBuilderService.applyFormFieldsToPdf(baseBytes, fields);
    expect(formPdfBytes.byteLength).toBeGreaterThan(baseBytes.byteLength);

    // Extract fields and verify AcroForm presence
    const extracted = await formBuilderService.extractExistingFields(formPdfBytes);
    expect(extracted.length).toBe(3);

    const nameField = extracted.find((f) => f.name === 'applicant_name');
    expect(nameField).toBeDefined();
    expect(nameField?.type).toBe('text');
    expect(nameField?.value).toBe('Jane Doe');

    const cbField = extracted.find((f) => f.name === 'terms_accepted');
    expect(cbField).toBeDefined();
    expect(cbField?.type).toBe('checkbox');
    expect(cbField?.value).toBe('true');

    const ddField = extracted.find((f) => f.name === 'role_selection');
    expect(ddField).toBeDefined();
    expect(ddField?.type).toBe('dropdown');
    expect(ddField?.value).toBe('Manager');
  });

  it('exports form data as JSON and CSV and re-imports values', async () => {
    const baseBytes = await createSamplePdf(['Form Test']);
    const fields: FormFieldDefinition[] = [
      {
        id: 'f1',
        name: 'account_number',
        type: 'text',
        pageIndex: 0,
        x: 0.1,
        y: 0.2,
        width: 0.3,
        height: 0.04,
        defaultValue: 'ACC-88392',
      },
    ];

    const formPdfBytes = await formBuilderService.applyFormFieldsToPdf(baseBytes, fields);

    // Export JSON
    const jsonStr = await formBuilderService.exportFormDataJson(formPdfBytes);
    const parsed = JSON.parse(jsonStr);
    expect(parsed['account_number']).toBe('ACC-88392');

    // Export CSV
    const csvStr = await formBuilderService.exportFormDataCsv(formPdfBytes);
    expect(csvStr).toContain('account_number');
    expect(csvStr).toContain('ACC-88392');

    // Import new data
    const updatedPdf = await formBuilderService.importFormData(formPdfBytes, {
      account_number: 'ACC-99999',
    });
    const updatedExtracted = await formBuilderService.extractExistingFields(updatedPdf);
    expect(updatedExtracted[0].value).toBe('ACC-99999');
  });
});

describe('Bundle C3: Bates Numbering & Legal Stamping', () => {
  it('formats Bates strings with prefix, start counter, zero padding, and suffix', () => {
    const str1 = batesNumberingService.formatBatesNumber(1, 'CASE-2026-', 6, '');
    expect(str1).toBe('CASE-2026-000001');

    const str2 = batesNumberingService.formatBatesNumber(42, 'CONF-', 8, '-A');
    expect(str2).toBe('CONF-00000042-A');

    const str3 = batesNumberingService.formatBatesNumber(999, '', 4, '');
    expect(str3).toBe('0999');
  });

  it('parses page range strings into sorted page numbers', () => {
    const set1 = batesNumberingService.parsePageRange('1-3, 5, 8-10', 12);
    expect(Array.from(set1).sort((a, b) => a - b)).toEqual([1, 2, 3, 5, 8, 9, 10]);

    // Clamps to totalPages
    const set2 = batesNumberingService.parsePageRange('1-100', 5);
    expect(Array.from(set2).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5]);
  });

  it('applies consecutive Bates stamps across pages and generates index CSV', async () => {
    const baseBytes = await createSamplePdf([
      'Cover Page - Legal Pleadings',
      'Exhibit A - Financial Ledger',
      'Exhibit B - Internal Communications',
    ]);

    const options: BatesOptions = {
      prefix: 'PLAINTIFF-EX-',
      startNumber: 1,
      paddingDigits: 6,
      suffix: '',
      position: 'bottom-right',
      marginX: 36,
      marginY: 36,
      pageScope: 'skip-cover', // Skip page 1
      fontFamily: 'Helvetica',
      fontSize: 10,
      color: 'black',
      includeBackgroundPill: true,
    };

    const { pdfBytes: stampedBytes, log } = await batesNumberingService.applyBatesNumbering(
      baseBytes,
      options
    );

    expect(log.length).toBe(2); // Pages 2 and 3
    expect(log[0].pageNumber).toBe(2);
    expect(log[0].batesNumber).toBe('PLAINTIFF-EX-000001');
    expect(log[1].pageNumber).toBe(3);
    expect(log[1].batesNumber).toBe('PLAINTIFF-EX-000002');

    // Generate production index CSV
    const csv = batesNumberingService.generateBatesIndexCsv('Exhibit-Production.pdf', log);
    expect(csv).toContain('Exhibit-Production.pdf');
    expect(csv).toContain('PLAINTIFF-EX-000001');
    expect(csv).toContain('PLAINTIFF-EX-000002');

    // Verify output PDF validity
    const stampedDoc = await PDFDocument.load(stampedBytes);
    expect(stampedDoc.getPageCount()).toBe(3);
  });
});

describe('Bundle C4: Password Protect & Document Permissions', () => {
  it('computes standard PDF /P permissions integer according to ISO 32000-1', () => {
    const fullPerms: DocumentPermissions = {
      allowPrinting: 'high',
      allowCopying: true,
      allowModifying: true,
      allowAnnotating: true,
      allowAccessibility: true,
    };
    const p1 = passwordProtectService.computePermissionsInteger(fullPerms);
    // Bit 3 (0x4), Bit 4 (0x8), Bit 5 (0x10), Bit 6 (0x20), Bit 9 (0x100), Bit 10 (0x200), Bit 12 (0x800)
    expect(p1 & 0x4).toBe(0x4);
    expect(p1 & 0x8).toBe(0x8);
    expect(p1 & 0x10).toBe(0x10);
    expect(p1 & 0x20).toBe(0x20);
    expect(p1 & 0x800).toBe(0x800);

    const restrictedPerms: DocumentPermissions = {
      allowPrinting: 'none',
      allowCopying: false,
      allowModifying: false,
      allowAnnotating: false,
      allowAccessibility: true,
    };
    const p2 = passwordProtectService.computePermissionsInteger(restrictedPerms);
    expect(p2 & 0x4).toBe(0);
    expect(p2 & 0x8).toBe(0);
    expect(p2 & 0x10).toBe(0);
    expect(p2 & 0x800).toBe(0);
    expect(p2 & 0x200).toBe(0x200); // Accessibility allowed
  });

  it('evaluates password strength and returns score with actionable feedback', () => {
    const s1 = passwordProtectService.evaluatePasswordStrength('123');
    expect(s1.score).toBe(0);
    expect(s1.label).toBe('Weak');

    const s2 = passwordProtectService.evaluatePasswordStrength('Password123');
    expect(s2.score).toBeGreaterThanOrEqual(1);

    const s3 = passwordProtectService.evaluatePasswordStrength('K9#mQ$8x!vL2@zP');
    expect(s3.score).toBeGreaterThanOrEqual(3);
    expect(s3.label).toBe('Very Strong');
  });

  it('encrypts a PDF document with standard /Encrypt security handler dictionary', async () => {
    const baseBytes = await createSamplePdf(['Secret Confidential Financial Report']);

    const encryptedBytes = await passwordProtectService.encryptPdf(baseBytes, {
      userPassword: 'SecurePassword123!',
      permissions: {
        allowPrinting: 'high',
        allowCopying: false,
        allowModifying: false,
        allowAnnotating: false,
        allowAccessibility: true,
      },
    });

    expect(encryptedBytes.byteLength).toBeGreaterThan(baseBytes.byteLength);

    const text = new TextDecoder('latin1').decode(encryptedBytes);
    expect(text).toContain('/Encrypt');
    expect(text).toContain('/Filter /Standard');
    expect(text).toContain('/V 2');
    expect(text).toContain('/R 3');
    expect(text).toContain('/P ');
    expect(text).toContain('/O <');
    expect(text).toContain('/U <');
  });
});
