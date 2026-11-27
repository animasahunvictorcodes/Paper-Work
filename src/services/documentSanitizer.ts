import {
  PDFDocument,
  PDFName,
  PDFDict,
  PDFArray,
  PDFString,
  PDFHexString,
} from 'pdf-lib';

export interface SanitizerAudit {
  infoFields: {
    title?: string;
    author?: string;
    subject?: string;
    keywords?: string;
    creator?: string;
    producer?: string;
    creationDate?: string;
    modificationDate?: string;
    count: number;
  };
  hasXmpMetadata: boolean;
  xmpBytes: number;
  embeddedFilesCount: number;
  javascriptActionsCount: number;
  annotationsCount: number;
  formFieldDefaultsCount: number;
  hasHiddenLayers: boolean;
  thumbnailsCount: number;
  bookmarksCount: number;
  externalLinksCount: number;
}

export interface SanitizeOptions {
  stripInfo?: boolean;
  stripXmp?: boolean;
  stripEmbeddedFiles?: boolean;
  stripJavaScript?: boolean;
  stripAnnotations?: boolean;
  stripHiddenLayers?: boolean;
  stripThumbnails?: boolean;
  stripBookmarks?: boolean;
  stripExternalLinks?: boolean;
  customTitle?: string;
  customAuthor?: string;
  producerChoice?: 'paperwork' | 'blank' | 'keep';
}

export interface SanitizeReport {
  strippedInfoFields: number;
  strippedXmp: boolean;
  strippedEmbeddedFiles: number;
  strippedJavaScript: number;
  strippedAnnotations: number;
  strippedHiddenLayers: boolean;
  strippedThumbnails: number;
  strippedBookmarks: number;
  strippedExternalLinks: number;
  originalBytes: number;
  sanitizedBytes: number;
  bytesSaved: number;
}

export class DocumentSanitizerService {
  /**
   * Deeply inspects the PDF for metadata, scripts, hidden layers, links, etc.
   */
  async inspectDocument(pdfBytes: Uint8Array): Promise<SanitizerAudit> {
    const pdfDoc = await PDFDocument.load(pdfBytes, {
      updateMetadata: false,
      ignoreEncryption: true,
    });

    const catalog = pdfDoc.catalog;

    // 1. Info dictionary
    const title = pdfDoc.getTitle();
    const author = pdfDoc.getAuthor();
    const subject = pdfDoc.getSubject();
    const keywords = pdfDoc.getKeywords();
    const creator = pdfDoc.getCreator();
    const producer = pdfDoc.getProducer();
    const creationDate = pdfDoc.getCreationDate()?.toISOString();
    const modificationDate = pdfDoc.getModificationDate()?.toISOString();

    const infoValues = [title, author, subject, keywords, creator, producer, creationDate, modificationDate];
    const infoCount = infoValues.filter((v) => Boolean(v && v.trim())).length;

    // 2. XMP Metadata
    const metadataRef = catalog.get(PDFName.of('Metadata'));
    let hasXmpMetadata = false;
    let xmpBytes = 0;
    if (metadataRef) {
      hasXmpMetadata = true;
      try {
        const stream = pdfDoc.context.lookup(metadataRef);
        if (stream && 'getContents' in (stream as any)) {
          xmpBytes = (stream as any).getContents().byteLength;
        }
      } catch {}
    }

    // 3. Embedded files
    let embeddedFilesCount = 0;
    const namesDict = catalog.get(PDFName.of('Names'));
    if (namesDict) {
      const namesObj = pdfDoc.context.lookup(namesDict);
      if (namesObj instanceof PDFDict) {
        const embedded = namesObj.get(PDFName.of('EmbeddedFiles'));
        if (embedded) embeddedFilesCount++;
      }
    }

    // 4. JavaScript actions
    let javascriptActionsCount = 0;
    if (namesDict) {
      const namesObj = pdfDoc.context.lookup(namesDict);
      if (namesObj instanceof PDFDict) {
        const js = namesObj.get(PDFName.of('JavaScript'));
        if (js) javascriptActionsCount++;
      }
    }
    if (catalog.has(PDFName.of('OpenAction'))) javascriptActionsCount++;
    if (catalog.has(PDFName.of('AA'))) javascriptActionsCount++;

    // 5. Annotations, Thumbnails, External Links across all pages
    let annotationsCount = 0;
    let thumbnailsCount = 0;
    let externalLinksCount = 0;
    const pages = pdfDoc.getPages();

    for (const page of pages) {
      // Thumbnails
      if (page.node.has(PDFName.of('Thumb'))) {
        thumbnailsCount++;
      }

      // Annotations
      const annotsRef = page.node.get(PDFName.of('Annots'));
      if (annotsRef) {
        const annotsObj = pdfDoc.context.lookup(annotsRef);
        if (annotsObj instanceof PDFArray) {
          annotationsCount += annotsObj.size();

          // Check for external links
          for (let i = 0; i < annotsObj.size(); i++) {
            const annot = pdfDoc.context.lookup(annotsObj.get(i));
            if (annot instanceof PDFDict) {
              const subtype = annot.get(PDFName.of('Subtype'))?.toString();
              if (subtype === '/Link') {
                const action = annot.get(PDFName.of('A'));
                if (action) {
                  const actObj = pdfDoc.context.lookup(action);
                  if (actObj instanceof PDFDict && actObj.get(PDFName.of('S'))?.toString() === '/URI') {
                    externalLinksCount++;
                  }
                }
              }
            }
          }
        }
      }
    }

    // 6. Form field defaults
    let formFieldDefaultsCount = 0;
    try {
      const form = pdfDoc.getForm();
      const fields = form.getFields();
      formFieldDefaultsCount = fields.length;
    } catch {
      // Document has no AcroForm
    }

    // 7. Hidden layers
    const hasHiddenLayers = catalog.has(PDFName.of('OCProperties'));

    // 8. Bookmarks / Outlines
    let bookmarksCount = 0;
    const outlinesRef = catalog.get(PDFName.of('Outlines'));
    if (outlinesRef) {
      const outlinesObj = pdfDoc.context.lookup(outlinesRef);
      if (outlinesObj instanceof PDFDict) {
        const count = outlinesObj.get(PDFName.of('Count'));
        bookmarksCount = count ? Math.abs(Number(count.toString()) || 1) : 1;
      }
    }

    return {
      infoFields: {
        title,
        author,
        subject,
        keywords,
        creator,
        producer,
        creationDate,
        modificationDate,
        count: infoCount,
      },
      hasXmpMetadata,
      xmpBytes,
      embeddedFilesCount,
      javascriptActionsCount,
      annotationsCount,
      formFieldDefaultsCount,
      hasHiddenLayers,
      thumbnailsCount,
      bookmarksCount,
      externalLinksCount,
    };
  }

  /**
   * Sanitizes the PDF according to selected options
   */
  async sanitizeDocument(
    pdfBytes: Uint8Array,
    options: SanitizeOptions
  ): Promise<{ sanitizedBytes: Uint8Array; report: SanitizeReport }> {
    const originalBytes = pdfBytes.byteLength;
    const pdfDoc = await PDFDocument.load(pdfBytes, { updateMetadata: false });
    const catalog = pdfDoc.catalog;

    const audit = await this.inspectDocument(pdfBytes);
    let strippedInfo = 0;
    let strippedXmp = false;
    let strippedEmbeddedFiles = 0;
    let strippedJs = 0;
    let strippedAnnots = 0;
    let strippedLayers = false;
    let strippedThumbs = 0;
    let strippedOutlines = 0;
    let strippedLinks = 0;

    // 1. Info Dictionary & Custom Metadata
    if (options.stripInfo) {
      strippedInfo = audit.infoFields.count;
      pdfDoc.setTitle(options.customTitle || '');
      pdfDoc.setAuthor(options.customAuthor || '');
      pdfDoc.setSubject('');
      pdfDoc.setKeywords([]);
      pdfDoc.setCreator('');

      if (options.producerChoice === 'paperwork') {
        pdfDoc.setProducer('Paper Work (100% Client-Side Privacy)');
      } else if (options.producerChoice === 'blank') {
        pdfDoc.setProducer('');
      }
      // If 'keep', preserve current producer

      // Wipe creation & modification dates
      try {
        const context = pdfDoc.context;
        const info = context.lookup(context.trailerInfo.Info);
        if (info instanceof PDFDict) {
          info.delete(PDFName.of('CreationDate'));
          info.delete(PDFName.of('ModDate'));
        }
      } catch {}
    } else {
      if (options.customTitle !== undefined) pdfDoc.setTitle(options.customTitle);
      if (options.customAuthor !== undefined) pdfDoc.setAuthor(options.customAuthor);
      if (options.producerChoice === 'paperwork') pdfDoc.setProducer('Paper Work');
      else if (options.producerChoice === 'blank') pdfDoc.setProducer('');
    }

    // 2. XMP Stream
    if (options.stripXmp && audit.hasXmpMetadata) {
      catalog.delete(PDFName.of('Metadata'));
      strippedXmp = true;
    }

    // 3. Embedded Files
    if (options.stripEmbeddedFiles && audit.embeddedFilesCount > 0) {
      const namesDict = catalog.get(PDFName.of('Names'));
      if (namesDict) {
        const namesObj = pdfDoc.context.lookup(namesDict);
        if (namesObj instanceof PDFDict) {
          namesObj.delete(PDFName.of('EmbeddedFiles'));
        }
      }
      strippedEmbeddedFiles = audit.embeddedFilesCount;
    }

    // 4. JavaScript & Actions
    if (options.stripJavaScript && audit.javascriptActionsCount > 0) {
      catalog.delete(PDFName.of('OpenAction'));
      catalog.delete(PDFName.of('AA'));
      const namesDict = catalog.get(PDFName.of('Names'));
      if (namesDict) {
        const namesObj = pdfDoc.context.lookup(namesDict);
        if (namesObj instanceof PDFDict) {
          namesObj.delete(PDFName.of('JavaScript'));
        }
      }
      strippedJs = audit.javascriptActionsCount;
    }

    // 5. Hidden Layers
    if (options.stripHiddenLayers && audit.hasHiddenLayers) {
      catalog.delete(PDFName.of('OCProperties'));
      strippedLayers = true;
    }

    // 6. Bookmarks
    if (options.stripBookmarks && audit.bookmarksCount > 0) {
      catalog.delete(PDFName.of('Outlines'));
      strippedOutlines = audit.bookmarksCount;
    }

    // 7. Page-level scrubbing: Thumbnails, Annotations, External Links
    const pages = pdfDoc.getPages();
    for (const page of pages) {
      if (options.stripThumbnails && page.node.has(PDFName.of('Thumb'))) {
        page.node.delete(PDFName.of('Thumb'));
        strippedThumbs++;
      }

      const annotsRef = page.node.get(PDFName.of('Annots'));
      if (annotsRef) {
        if (options.stripAnnotations) {
          // Strip ALL annotations on this page
          const annotsObj = pdfDoc.context.lookup(annotsRef);
          if (annotsObj instanceof PDFArray) {
            strippedAnnots += annotsObj.size();
          }
          page.node.delete(PDFName.of('Annots'));
        } else if (options.stripExternalLinks) {
          // Strip ONLY URI links from annotations
          const annotsObj = pdfDoc.context.lookup(annotsRef);
          if (annotsObj instanceof PDFArray) {
            const newArray = pdfDoc.context.obj([]);
            for (let i = 0; i < annotsObj.size(); i++) {
              const annotRef = annotsObj.get(i);
              const annot = pdfDoc.context.lookup(annotRef);
              let isLink = false;
              if (annot instanceof PDFDict && annot.get(PDFName.of('Subtype'))?.toString() === '/Link') {
                const action = annot.get(PDFName.of('A'));
                if (action) {
                  const actObj = pdfDoc.context.lookup(action);
                  if (actObj instanceof PDFDict && actObj.get(PDFName.of('S'))?.toString() === '/URI') {
                    isLink = true;
                    strippedLinks++;
                  }
                }
              }
              if (!isLink) {
                newArray.push(annotRef);
              }
            }
            page.node.set(PDFName.of('Annots'), newArray);
          }
        }
      }
    }

    const sanitizedBytes = await pdfDoc.save({ useObjectStreams: true });
    const bytesSaved = Math.max(0, originalBytes - sanitizedBytes.byteLength);

    const report: SanitizeReport = {
      strippedInfoFields: strippedInfo,
      strippedXmp,
      strippedEmbeddedFiles,
      strippedJavaScript: strippedJs,
      strippedAnnotations: strippedAnnots,
      strippedHiddenLayers: strippedLayers,
      strippedThumbnails: strippedThumbs,
      strippedBookmarks: strippedOutlines,
      strippedExternalLinks: strippedLinks,
      originalBytes,
      sanitizedBytes: sanitizedBytes.byteLength,
      bytesSaved,
    };

    return { sanitizedBytes, report };
  }
}

export const documentSanitizer = new DocumentSanitizerService();
