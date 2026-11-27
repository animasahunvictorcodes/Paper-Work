export interface ToolBenefit {
  title: string;
  description: string;
}

export interface ToolFAQ {
  question: string;
  answer: string;
}

export interface ToolItem {
  slug: string;
  toolKey: string;
  name: string;
  title: string;
  metaDescription: string;
  h1: string;
  shortDesc: string;
  intro: string;
  iconName: string;
  steps: [string, string, string];
  benefits: ToolBenefit[];
  faqs: ToolFAQ[];
  relatedSlugs: string[];
}

export const toolsData: ToolItem[] = [
  {
    slug: 'merge-pdf',
    toolKey: 'merge',
    name: 'Merge PDF',
    title: 'Merge PDF Files Online - Free & Private | Paper Work',
    metaDescription: 'Combine multiple PDF files into one clean document directly in your browser. Fast, private, and no files ever leave your device.',
    h1: 'Merge PDF Files Online, Free and Private',
    shortDesc: 'Combine multiple PDFs into one document in seconds.',
    intro: 'Glue multiple PDFs together without sending them across the internet. Drag to arrange the exact page order you want, click merge, and you are done.',
    iconName: 'FileSpreadsheet',
    steps: [
      'Select or drop two or more PDF files into the workspace.',
      'Drag and drop page thumbnails to arrange them in order.',
      'Click Export to download your unified PDF.'
    ],
    benefits: [
      {
        title: 'Zero server uploads',
        description: 'Your contracts, medical records, and bank statements are merged locally on your computer with WebAssembly and JavaScript.'
      },
      {
        title: 'Visual page-level control',
        description: 'Do not just merge files blindly. Reorder, rotate, or discard individual pages from each file before combining.'
      },
      {
        title: 'Preserves original quality',
        description: 'Text remains crisp vector glyphs, and images maintain their source resolution without lossy compression.'
      },
      {
        title: 'No page or file limits',
        description: 'Merge 2 pages or 200 pages. We do not enforce arbitrary limits or demand your email.'
      }
    ],
    faqs: [
      {
        question: 'Are my merged PDF files uploaded to any server?',
        answer: 'No. Paper Work executes all PDF operations inside your browser memory using WebAssembly. No bytes are sent over the network.'
      },
      {
        question: 'Can I reorder individual pages from different PDFs?',
        answer: 'Yes. Once you open your documents in the editor, you get an interactive thumbnail grid where you can drag any page to any position.'
      },
      {
        question: 'Is there a limit on how many PDFs I can combine?',
        answer: 'There is no artificial limit. Because it runs locally, you are only limited by your device\'s available RAM.'
      },
      {
        question: 'Will merging remove bookmarks or outlines?',
        answer: 'Standard page content, forms, and formatting are preserved cleanly into the combined output file.'
      }
    ],
    relatedSlugs: ['split-pdf', 'organize-pdf', 'compress-pdf', 'rotate-pdf']
  },
  {
    slug: 'split-pdf',
    toolKey: 'split',
    name: 'Split PDF',
    title: 'Split PDF Pages Online - Free & Private | Paper Work',
    metaDescription: 'Extract specific pages or split a PDF into separate files right in your browser. No accounts, completely private and fast.',
    h1: 'Split PDF Pages Online, Free and Private',
    shortDesc: 'Extract individual pages or split into multiple files.',
    intro: 'Take out the three pages you actually need and leave the 70-page corporate appendix behind. Fast, exact, and private.',
    iconName: 'Scissors',
    steps: [
      'Open your PDF document in the private browser workspace.',
      'Select the page numbers or range you want to extract.',
      'Download your extracted pages as a new, clean document.'
    ],
    benefits: [
      {
        title: 'Precise range selection',
        description: 'Extract ranges like 1-5, single pages, or burst every single page into individual standalone documents.'
      },
      {
        title: 'Client-side processing',
        description: 'Confidential documents stay private. No waiting for server queues or file download links.'
      },
      {
        title: 'Instant visual preview',
        description: 'See live thumbnails of every page so you never accidentally delete or extract the wrong page.'
      },
      {
        title: 'No watermarks or signups',
        description: 'No email gates, no subscriptions, and no branding added to your extracted pages.'
      }
    ],
    faqs: [
      {
        question: 'How do I extract only odd or even pages?',
        answer: 'You can click individual page thumbnails or use the split range input to specify any sequence of pages.'
      },
      {
        question: 'Can I split a password-protected PDF?',
        answer: 'Yes. Once you enter the password to unlock the document in your browser, you can extract and split pages normally.'
      },
      {
        question: 'Can I split the PDF into separate single-page files?',
        answer: 'Yes. Choose "Split every page" to download individual PDF files for each page.'
      },
      {
        question: 'Does splitting affect the document resolution?',
        answer: 'No. Page content is copied losslessly without re-encoding or downscaling.'
      }
    ],
    relatedSlugs: ['merge-pdf', 'organize-pdf', 'crop-pdf', 'compress-pdf']
  },
  {
    slug: 'compress-pdf',
    toolKey: 'compress',
    name: 'Compress PDF',
    title: 'Compress PDF Online - Reduce File Size | Paper Work',
    metaDescription: 'Reduce PDF file size locally in your browser. Choose between Light, Balanced, and Strong presets with live MB reduction stats.',
    h1: 'Compress PDF Online, Free and Private',
    shortDesc: 'Shrink file size without sacrificing readability.',
    intro: 'Shrink bloated PDFs so they actually fit in an email attachment. Choose between gentle metadata cleaning, balanced image compression, or strong rasterization.',
    iconName: 'Minimize2',
    steps: [
      'Drop your oversized PDF into the editor.',
      'Select a compression preset: Light, Balanced, or Strong.',
      'Review the MB reduction stats and download your compact PDF.'
    ],
    benefits: [
      {
        title: 'Honest size reporting',
        description: 'See exact before-and-after byte counts and the percentage saved. If a file is already small, we tell you upfront.'
      },
      {
        title: 'Three clear presets',
        description: 'Light strips invisible bloat. Balanced optimizes images. Strong provides maximum reduction for scanned receipts.'
      },
      {
        title: 'Local compression',
        description: 'Never upload sensitive financial paperwork to an unverified third-party compression server.'
      },
      {
        title: 'Transparent caveats',
        description: 'We tell you clearly if Strong mode rasterizes pages, making text non-selectable, before you export.'
      }
    ],
    faqs: [
      {
        question: 'How much smaller will my PDF get?',
        answer: 'PDFs containing high-resolution scans or photos often shrink by 50% to 80%. Documents that are already pure vector text may see smaller reductions.'
      },
      {
        question: 'Will text become blurry after compression?',
        answer: 'Light and Balanced modes preserve sharp vector text. Strong mode optimizes image resolution to keep files under email limits.'
      },
      {
        question: 'Is compression done locally on my computer?',
        answer: 'Yes. Your browser processes the PDF using WebAssembly and canvas image re-encoding. Zero network transfer.'
      },
      {
        question: 'What happens if a file cannot be compressed further?',
        answer: 'The tool checks the output size. If the file is already optimized, it lets you know honestly instead of pretending.'
      }
    ],
    relatedSlugs: ['merge-pdf', 'edit-pdf', 'pdf-to-image', 'organize-pdf']
  },
  {
    slug: 'edit-pdf',
    toolKey: 'edit-text',
    name: 'Edit PDF',
    title: 'Edit PDF Online - Text & Document Editing | Paper Work',
    metaDescription: 'Edit text, annotate, add images, and modify PDF documents in your browser. No registration, private and fast.',
    h1: 'Edit PDF Documents Online, Free and Private',
    shortDesc: 'Update text, fix typos, and modify document contents.',
    intro: 'Fix a typo, replace a date, or update text without having to hunt down the original Word doc. Clean, honest in-browser editing.',
    iconName: 'Edit3',
    steps: [
      'Open your PDF document in the unified workspace.',
      'Click on any text block you need to correct or update.',
      'Type your changes and export your updated PDF.'
    ],
    benefits: [
      {
        title: 'In-place text editing',
        description: 'Click any detected text line to overlay matched background masking and redraw updated typography.'
      },
      {
        title: 'Honest font matching',
        description: 'We match size, color, and standard font metrics, with an upfront disclaimer regarding proprietary fonts.'
      },
      {
        title: 'Unified workspace',
        description: 'Edit text, add annotations, organize pages, and sign in the same session without re-uploading.'
      },
      {
        title: 'Instant Undo & Redo',
        description: 'Full keyboard shortcut support (Ctrl+Z / Ctrl+Y) to safely step backward or forward through edits.'
      }
    ],
    faqs: [
      {
        question: 'How does text editing work in the browser?',
        answer: 'Paper Work detects text coordinates via PDF.js, masks the original text with a matching background, and embeds the new text with matching metrics.'
      },
      {
        question: 'Will the replacement font match the original exactly?',
        answer: 'We use the closest standard typographic matches (Helvetica, Times, Courier, etc.). Custom embedded proprietary fonts may vary slightly.'
      },
      {
        question: 'Can I edit scanned documents with this tool?',
        answer: 'If your PDF is a flat image scan without an embedded text layer, you can use the Redact or Whiteout tool to cover text and the Text tool to type over it.'
      },
      {
        question: 'Are my confidential documents kept safe?',
        answer: 'Everything runs 100% in your browser memory. Nothing is sent to our servers.'
      }
    ],
    relatedSlugs: ['annotate-pdf', 'sign-pdf', 'redact-pdf', 'compress-pdf']
  },
  {
    slug: 'sign-pdf',
    toolKey: 'sign',
    name: 'Sign PDF',
    title: 'Sign PDF Online - Draw, Type or Upload Signature | Paper Work',
    metaDescription: 'Add electronic signatures by drawing, typing, or uploading an image mark. Note: signatures are visual marks, not certificate-based digital signatures. 100% client-side.',
    h1: 'Sign PDF Documents Online, Free and Private',
    shortDesc: 'Add signatures and fill out forms with zero printing.',
    intro: 'Sign contracts and NDAs without firing up a printer. Draw, type, or stamp your signature mark directly in your browser. (Note: Creates visual electronic marks, not cryptographic PKI certificate signatures).',
    iconName: 'PenTool',
    steps: [
      'Open the document you need to sign.',
      'Draw your signature with a mouse/touchscreen, type cursive, or upload a signature image.',
      'Place your signature onto the page, adjust size, and export.'
    ],
    benefits: [
      {
        title: 'Three signing modes',
        description: 'Draw freehand on canvas, type with elegant cursive styling, or upload a clean photo of your physical signature.'
      },
      {
        title: 'Session memory',
        description: 'Your signatures stay available throughout your session so you can sign multiple pages with one click.'
      },
      {
        title: 'Date and initial stamps',
        description: 'Drop formatted current dates and initials alongside your signature with a single tap.'
      },
      {
        title: 'Fillable AcroForms',
        description: 'Automatically detects and allows filling of standard interactive PDF text fields and checkboxes.'
      }
    ],
    faqs: [
      {
        question: 'Is my signature stored on your servers?',
        answer: 'Never. Signatures exist only in your browser tab\'s local memory and are never transmitted over the internet.'
      },
      {
        question: 'Can I reuse my signature on multiple pages?',
        answer: 'Yes. Once created, your signature stays in the signature panel for quick placement on any page in your document.'
      },
      {
        question: 'Is this a certificate-based digital signature?',
        answer: 'No. Signatures placed with Paper Work are visual electronic marks (scanned, drawn, or typed signatures). They do not include cryptographic X.509 PKI certificates or identity verification tokens. For routine contracts, NDAs, and internal sign-offs, visual electronic signatures are widely accepted under US ESIGN and EU eIDAS legislation.'
      },
      {
        question: 'Can I fill form fields in addition to signing?',
        answer: 'Yes, Paper Work identifies PDF AcroForm fields, allowing you to fill text boxes and toggle checkboxes.'
      }
    ],
    relatedSlugs: ['edit-pdf', 'watermark-pdf', 'add-page-numbers', 'organize-pdf']
  },
  {
    slug: 'rotate-pdf',
    toolKey: 'organize',
    name: 'Rotate PDF',
    title: 'Rotate PDF Pages Online - Free & Permanent | Paper Work',
    metaDescription: 'Rotate upside-down or sideways PDF pages 90, 180, or 270 degrees. Save permanent rotation directly in your browser.',
    h1: 'Rotate PDF Pages Online, Free and Private',
    shortDesc: 'Fix upside-down and sideways pages permanently.',
    intro: 'Turn sideways scans and upside-down pages right-side up. Rotate single pages or the entire document, permanently saved into the PDF.',
    iconName: 'RotateCw',
    steps: [
      'Open your PDF file in the page organizer.',
      'Click the rotate left or right button on any page thumbnail.',
      'Export your corrected PDF with permanent rotation metadata.'
    ],
    benefits: [
      {
        title: 'Per-page rotation',
        description: 'Rotate only the pages that were scanned sideways without flipping the rest of the file.'
      },
      {
        title: 'Permanent save',
        description: 'Writes permanent rotation tags into the PDF dictionary so pages display correctly in any PDF reader.'
      },
      {
        title: 'Instant visual thumbnails',
        description: 'Interactive previews update immediately so you know your orientation is right.'
      },
      {
        title: 'Zero latency',
        description: 'Because rotation happens in client-side code, there is no waiting for file uploads or downloads.'
      }
    ],
    faqs: [
      {
        question: 'Will the rotation stay when I open the PDF elsewhere?',
        answer: 'Yes. The rotation modifies the PDF specification /Rotate attribute so Adobe Acrobat, Preview, and browsers render it properly.'
      },
      {
        question: 'Can I rotate all pages at once?',
        answer: 'Yes, you can rotate individual pages or use the batch rotation controls to turn all pages together.'
      },
      {
        question: 'Does rotating degrade page quality?',
        answer: 'No. Rotation is a lossless coordinate metadata transformation. Not a single pixel is recompressed.'
      },
      {
        question: 'Is it safe for private legal filings?',
        answer: 'Completely safe. The file never leaves your machine.'
      }
    ],
    relatedSlugs: ['crop-pdf', 'organize-pdf', 'split-pdf', 'merge-pdf']
  },
  {
    slug: 'crop-pdf',
    toolKey: 'crop',
    name: 'Crop PDF',
    title: 'Crop PDF Pages Online - Trim Margins Privately | Paper Work',
    metaDescription: 'Trim unwanted margins and white borders from PDF pages. Visual interactive crop box running 100% in your browser.',
    h1: 'Crop PDF Pages Online, Free and Private',
    shortDesc: 'Trim margins, borders, and unwanted whitespace.',
    intro: 'Cut out unwanted scanner borders, printer registration marks, and excess margins. Drag a crop box visually and apply it to one or all pages.',
    iconName: 'Crop',
    steps: [
      'Load your PDF and navigate to the page you want to crop.',
      'Drag the bounding box handles to frame the exact content you want.',
      'Apply to the current page or all pages, then download.'
    ],
    benefits: [
      {
        title: 'Interactive visual bounding box',
        description: 'Drag handles directly on top of the rendered page preview for pixel-perfect cropping.'
      },
      {
        title: 'Single page or batch crop',
        description: 'Crop one misaligned page, or apply the same trim dimensions to every page in the document.'
      },
      {
        title: 'Maintains vector sharpness',
        description: 'Cropping updates the PDF CropBox boundary without converting text into blurry images.'
      },
      {
        title: 'No watermarks added',
        description: 'Your cropped output is 100% clean, without trial banners or promotional watermarks.'
      }
    ],
    faqs: [
      {
        question: 'Does cropping reduce the PDF file size?',
        answer: 'Cropping adjusts the visible view boundary (CropBox). To reduce byte size as well, use our Compress tool after cropping.'
      },
      {
        question: 'Can I undo a crop if I make a mistake?',
        answer: 'Yes, full undo/redo is supported, and you can reset the crop box anytime before exporting.'
      },
      {
        question: 'Can I apply different crops to different pages?',
        answer: 'Yes, you can select any individual page thumbnail and apply custom crop boundaries to it.'
      },
      {
        question: 'Does this work on mobile devices?',
        answer: 'Yes, touch-friendly handles allow adjusting the crop boundary on tablets and phones.'
      }
    ],
    relatedSlugs: ['rotate-pdf', 'organize-pdf', 'compress-pdf', 'edit-pdf']
  },
  {
    slug: 'redact-pdf',
    toolKey: 'redact',
    name: 'Redact PDF',
    title: 'Redact PDF Online - True Permanent Blackout | Paper Work',
    metaDescription: 'Permanently remove confidential info from PDFs. True redaction that rasterizes redacted pages to ensure hidden data cannot be recovered.',
    h1: 'Redact Sensitive Info in PDF, Free and Permanent',
    shortDesc: 'Permanently black out sensitive data and numbers.',
    intro: 'Black out Social Security numbers, bank accounts, and addresses for real. Redacted pages are flattened into clean images so text cannot be highlighted or extracted.',
    iconName: 'ShieldAlert',
    steps: [
      'Open the sensitive document in the redaction view.',
      'Draw black redaction rectangles over names, figures, and text.',
      'Export the PDF. Redacted pages are flattened to permanently destroy underlying text.'
    ],
    benefits: [
      {
        title: 'True irreversible redaction',
        description: 'We do not fake it by placing a black box over selectable text. Redacted pages are rasterized so data is physically erased.'
      },
      {
        title: 'Zero server exposure',
        description: 'Why upload your most sensitive secrets to someone else\'s cloud server? Redact locally in your own browser.'
      },
      {
        title: 'Clear honest warnings',
        description: 'We tell you clearly that redacted pages become flat images, ensuring you know exactly what is happening.'
      },
      {
        title: 'Selective page flattening',
        description: 'Only pages containing redaction marks are rasterized; untouched pages retain their original vector text.'
      }
    ],
    faqs: [
      {
        question: 'Why do many other "redact" tools fail security audits?',
        answer: 'Many basic tools merely draw a black rectangle on top of text. Anyone can copy-paste the text underneath. Paper Work burns redactions into pixels, making recovery impossible.'
      },
      {
        question: 'Will redacted pages still be searchable?',
        answer: 'Text on redacted pages is converted to pixels and cannot be searched or copied, which is the required security behavior for true redactions.'
      },
      {
        question: 'Can anyone invert or remove the black boxes?',
        answer: 'No. The pixels underneath the black boxes are never written to the export file.'
      },
      {
        question: 'Are unredacted pages affected?',
        answer: 'Pages without any redactions stay untouched as crisp vector documents.'
      }
    ],
    relatedSlugs: ['edit-pdf', 'sign-pdf', 'unlock-pdf', 'compress-pdf']
  },
  {
    slug: 'watermark-pdf',
    toolKey: 'watermark',
    name: 'Watermark PDF',
    title: 'Watermark PDF Online - Add Text or Logo Stamps | Paper Work',
    metaDescription: 'Add custom text or image watermarks to your PDF pages. Customize position, opacity, font size, and rotation in your browser.',
    h1: 'Add Watermark to PDF Online, Free and Private',
    shortDesc: 'Stamp "CONFIDENTIAL", "DRAFT", or logos across pages.',
    intro: 'Brand your documents or mark them as confidential drafts. Place text or image stamps at any angle, adjust opacity, and preview before saving.',
    iconName: 'Stamp',
    steps: [
      'Upload your PDF to the watermark workspace.',
      'Type your watermark text or choose a watermark image.',
      'Adjust angle, opacity, scale, and position, then export.'
    ],
    benefits: [
      {
        title: 'Live real-time preview',
        description: 'See the exact position, transparency, and angle on your actual PDF pages before saving.'
      },
      {
        title: 'Text and image stamps',
        description: 'Stamp company logos, signatures, or text strings like "CONFIDENTIAL", "DRAFT", or "SAMPLE".'
      },
      {
        title: 'Precise opacity & rotation',
        description: 'Dial in subtle 15% opacity so your watermark protects the document without obscuring reading text.'
      },
      {
        title: 'Target specific pages',
        description: 'Apply watermarks across all pages, or skip the cover page with granular page rules.'
      }
    ],
    faqs: [
      {
        question: 'Can I adjust watermark transparency?',
        answer: 'Yes, you can adjust opacity from 5% to 100% using a smooth slider.'
      },
      {
        question: 'Can I add an image logo as a watermark?',
        answer: 'Yes, you can upload PNG, JPG, or SVG graphics to stamp across your PDF pages.'
      },
      {
        question: 'Does watermarking modify the underlying text?',
        answer: 'No, the watermark layer is overlaid onto the PDF page objects without altering existing text.'
      },
      {
        question: 'Is there a limit on document size for watermarking?',
        answer: 'No arbitrary limits. The entire operation is handled smoothly in your browser.'
      }
    ],
    relatedSlugs: ['add-page-numbers', 'sign-pdf', 'edit-pdf', 'organize-pdf']
  },
  {
    slug: 'add-page-numbers',
    toolKey: 'page-numbers',
    name: 'Add Page Numbers',
    title: 'Add Page Numbers to PDF Online - Free & Private | Paper Work',
    metaDescription: 'Number PDF pages with custom formats, positions, and offsets. Fast, browser-based, and zero file uploads.',
    h1: 'Add Page Numbers to PDF Online, Free and Private',
    shortDesc: 'Number pages with custom formats and positions.',
    intro: 'Add clean page numbering to reports, theses, and legal briefs. Pick your position, choose "Page 1 of N" or simple numbers, and set starting offsets.',
    iconName: 'ListOrdered',
    steps: [
      'Load your document in the page numbers tool.',
      'Choose numbering format (e.g. "Page 1 of N") and position (bottom right, center, etc.).',
      'Set starting page number and offset, then export.'
    ],
    benefits: [
      {
        title: 'Flexible numbering formats',
        description: 'Choose from "1", "Page 1", "Page 1 of {total}", or custom prefixes.'
      },
      {
        title: 'Six standard positions',
        description: 'Position numbers at top-left, top-center, top-right, bottom-left, bottom-center, or bottom-right.'
      },
      {
        title: 'Skip cover pages',
        description: 'Start numbering from page 2 or any custom offset so title pages remain unnumbered.'
      },
      {
        title: 'Direct vector rendering',
        description: 'Numbers are embedded as crisp vector typography that prints with razor sharpness.'
      }
    ],
    faqs: [
      {
        question: 'Can I skip numbering the title page?',
        answer: 'Yes, you can specify which page to start numbering on and what the starting count should be.'
      },
      {
        question: 'Can I change font size and margins?',
        answer: 'Yes, controls are provided for font size, color, and margin spacing.'
      },
      {
        question: 'Will existing text be covered up?',
        answer: 'Numbers are placed neatly inside the page margins. You can adjust margins to prevent overlap with existing footer text.'
      },
      {
        question: 'Are my files kept private?',
        answer: 'Yes. All numbering calculations and PDF modifications take place entirely inside your browser.'
      }
    ],
    relatedSlugs: ['watermark-pdf', 'organize-pdf', 'merge-pdf', 'edit-pdf']
  },
  {
    slug: 'unlock-pdf',
    toolKey: 'unlock',
    name: 'Unlock PDF',
    title: 'Unlock Password Protected PDF - Remove Restrictions | Paper Work',
    metaDescription: 'Unlock password-protected PDFs and export clean, unrestricted copies. Secure, 100% in-browser decryption.',
    h1: 'Unlock PDF Files Online, Free and Private',
    shortDesc: 'Remove password restrictions and export clean copies.',
    intro: 'Enter your document password once in your private browser session, remove the lock, and export an unprotected copy so you never have to re-enter it.',
    iconName: 'Unlock',
    steps: [
      'Select your password-protected PDF document.',
      'Enter the correct password when prompted.',
      'Export an unlocked copy with all restrictions removed.'
    ],
    benefits: [
      {
        title: 'Total privacy for sensitive keys',
        description: 'Your password never leaves your browser. No third party ever sees your password or your decrypted file.'
      },
      {
        title: 'Permanent restriction removal',
        description: 'Exports a clean PDF that opens without prompts in any viewer, email client, or mobile app.'
      },
      {
        title: 'Instant decryption',
        description: 'Uses native browser cryptography and WebAssembly for instantaneous local unlocking.'
      },
      {
        title: 'Friendly error handling',
        description: 'Clear, serious notifications if an incorrect password is entered or if rare unsupported cipher formats are detected.'
      }
    ],
    faqs: [
      {
        question: 'Can this tool crack passwords I do not know?',
        answer: 'No. Paper Work is a productivity tool, not a password cracking utility. You must provide the correct password to decrypt and remove restrictions.'
      },
      {
        question: 'Is it safe to enter my sensitive password here?',
        answer: 'Yes, because the decryption algorithm executes purely in JavaScript within your browser. No network request carries your password.'
      },
      {
        question: 'What types of PDF encryption are supported?',
        answer: 'Standard Adobe Acrobat 40-bit, 128-bit, and 256-bit AES encryption schemes supported by modern PDF engines are handled.'
      },
      {
        question: 'Can I edit the document right after unlocking it?',
        answer: 'Yes! Because Paper Work is a unified workspace, you can immediately organize, sign, or compress the unlocked PDF without re-uploading.'
      }
    ],
    relatedSlugs: ['edit-pdf', 'compress-pdf', 'organize-pdf', 'redact-pdf']
  },
  {
    slug: 'image-to-pdf',
    toolKey: 'image-to-pdf',
    name: 'Image to PDF',
    title: 'Convert Images to PDF Online - JPG, PNG, WebP | Paper Work',
    metaDescription: 'Convert JPG, PNG, and WebP images into a single clean PDF document. Reorder photos, set page sizes and margins locally in your browser.',
    h1: 'Convert Images to PDF Online, Free and Private',
    shortDesc: 'Turn JPG, PNG, and WebP photos into clean PDF pages.',
    intro: 'Turn receipts, passport photos, and screenshots into a single clean PDF. Arrange images in order, pick A4 or Letter sizes, and download instantly.',
    iconName: 'Image',
    steps: [
      'Drop your JPG, PNG, or WebP images into the converter.',
      'Reorder images by dragging thumbnails and configure page fit or margins.',
      'Export your compiled PDF document.'
    ],
    benefits: [
      {
        title: 'Multi-image compilation',
        description: 'Add multiple photos at once and drag to arrange them in the exact order you need.'
      },
      {
        title: 'Standard page size formats',
        description: 'Fit page to image dimensions, or conform all images to standard A4 or US Letter formats.'
      },
      {
        title: 'Adjustable margins',
        description: 'Choose no margins for edge-to-edge photos, or clean margin borders for printing.'
      },
      {
        title: 'Local high-speed conversion',
        description: 'Convert dozens of high-res images in seconds without consuming mobile data bandwidth.'
      }
    ],
    faqs: [
      {
        question: 'What image formats are supported?',
        answer: 'JPG, JPEG, PNG, and modern WebP formats are fully supported.'
      },
      {
        question: 'Can I mix portrait and landscape images?',
        answer: 'Yes. In "Fit to Image" mode, each page automatically adapts its aspect ratio to match the corresponding image.'
      },
      {
        question: 'Will image quality be degraded?',
        answer: 'Images are placed directly into the PDF container at their original pixel dimensions without unwanted downsampling.'
      },
      {
        question: 'Can I add more pages to the PDF later?',
        answer: 'Yes. Once converted, the file stays inside your unified Paper Work editor where you can merge more files or annotate.'
      }
    ],
    relatedSlugs: ['pdf-to-image', 'organize-pdf', 'compress-pdf', 'merge-pdf']
  },
  {
    slug: 'pdf-to-image',
    toolKey: 'pdf-to-image',
    name: 'PDF to Image',
    title: 'Convert PDF to Images Online - JPG & PNG Converter | Paper Work',
    metaDescription: 'Convert PDF pages into high-resolution JPG or PNG images. Download individual pages or a multi-page ZIP file right in your browser.',
    h1: 'Convert PDF to Images Online, Free and Private',
    shortDesc: 'Extract pages as high-resolution PNG or JPG photos.',
    intro: 'Turn PDF slides and pages into crisp PNG or JPG images for presentations, social media, or web embedding. Download one page or grab all pages in a ZIP.',
    iconName: 'FileImage',
    steps: [
      'Open your PDF document in the image converter.',
      'Select output format (PNG or JPG) and resolution (72, 150, or 300 DPI).',
      'Download individual page images or grab all pages in a single ZIP.'
    ],
    benefits: [
      {
        title: 'High resolution export',
        description: 'Export up to 300 DPI for crystal clear typography and detailed graphic reproduction.'
      },
      {
        title: 'Single page or bulk ZIP',
        description: 'Download just the slide you need, or get every page bundled neatly into an uncompressed ZIP file.'
      },
      {
        title: 'PNG and JPG choices',
        description: 'Choose lossless PNG for diagrams and text documents, or JPG for smaller file sizes.'
      },
      {
        title: 'Pure browser rendering',
        description: 'Rendered directly on your computer hardware using HTML5 Canvas and PDF.js.'
      }
    ],
    faqs: [
      {
        question: 'What is the best resolution setting to choose?',
        answer: '150 DPI is ideal for web and presentation slides. Use 300 DPI if you plan to print the exported images.'
      },
      {
        question: 'How do multiple pages download?',
        answer: 'When you choose "Download all pages", our built-in ZIP bundler creates an archive containing all page images in order.'
      },
      {
        question: 'Can I convert only selected pages?',
        answer: 'Yes, you can click on any page thumbnail to render and download only that specific page.'
      },
      {
        question: 'Are there file size or page count limits?',
        answer: 'There are no artificial limits. As long as your browser has sufficient memory, you can convert as many pages as needed.'
      }
    ],
    relatedSlugs: ['image-to-pdf', 'organize-pdf', 'split-pdf', 'compress-pdf']
  },
  {
    slug: 'organize-pdf',
    toolKey: 'organize',
    name: 'Organize PDF',
    title: 'Organize PDF Pages Online - Reorder, Rotate & Delete | Paper Work',
    metaDescription: 'Reorder, rotate, delete, and duplicate PDF pages in an interactive visual grid. All in your browser with zero file uploads.',
    h1: 'Organize PDF Pages Online, Free and Private',
    shortDesc: 'Reorder, rotate, duplicate, and delete pages visually.',
    intro: 'Arrange messy multi-page documents with intuitive drag-and-drop. Delete blank pages, duplicate forms, and organize everything in one view.',
    iconName: 'LayoutGrid',
    steps: [
      'Open your PDF to display the visual page thumbnail grid.',
      'Drag pages to reorder, click icons to rotate, duplicate, or delete.',
      'Export your newly organized document.'
    ],
    benefits: [
      {
        title: 'Drag and drop reordering',
        description: 'Grab any page thumbnail and drop it into place with instant visual feedback.'
      },
      {
        title: 'Duplicate & delete',
        description: 'Remove blank or accidentally scanned pages, or duplicate form sheets with a single click.'
      },
      {
        title: 'Combine multiple sources',
        description: 'Drop additional PDFs into the same organizer grid to merge and rearrange all pages together.'
      },
      {
        title: 'Instant Undo',
        description: 'Accidentally deleted a page? Press Ctrl+Z to immediately restore it.'
      }
    ],
    faqs: [
      {
        question: 'Can I reorder pages from multiple different files?',
        answer: 'Yes! Drop multiple PDF files into the organizer, and all their pages appear in one unified grid for easy arrangement.'
      },
      {
        question: 'Will deleting pages break the rest of the document?',
        answer: 'No. Page indices and internal references are safely recalculated by our PDF engine.'
      },
      {
        question: 'Can I duplicate a page multiple times?',
        answer: 'Yes, click the duplicate button on any thumbnail to clone that exact page.'
      },
      {
        question: 'Are my changes saved automatically?',
        answer: 'Yes, your active workspace is continuously autosaved to IndexedDB so you never lose work if you refresh.'
      }
    ],
    relatedSlugs: ['merge-pdf', 'split-pdf', 'rotate-pdf', 'crop-pdf']
  },
  {
    slug: 'flatten-pdf',
    toolKey: 'convert',
    name: 'Flatten PDF',
    title: 'Flatten PDF Online - Free & Private | Paper Work',
    metaDescription: 'Flatten PDF forms, signatures, and annotations into static pages. 100% in-browser, secure, and permanent.',
    h1: 'Flatten PDF Forms and Annotations',
    shortDesc: 'Bake form fields, signatures, and annotations into static pages.',
    intro: 'Flatten your PDF so form fields, signatures, and annotations become permanent non-editable page graphics. Safe for distribution and archiving.',
    iconName: 'Layers',
    steps: [
      'Open your PDF document in the private browser workspace.',
      'Review your annotations, signatures, and filled forms.',
      'Export your flattened PDF with all layers permanently baked.'
    ],
    benefits: [
      {
        title: 'Tamper-proof forms',
        description: 'Interactive fields become permanent raster graphics that cannot be altered or filled again.'
      },
      {
        title: 'Protects signatures',
        description: 'Digital ink and image signatures cannot be selected, copied, or extracted by readers.'
      },
      {
        title: 'Universal compatibility',
        description: 'Flattened PDFs display identically across all devices, mobile phones, and web browsers.'
      },
      {
        title: 'Zero server uploads',
        description: 'Baking and rasterization occur entirely inside your browser memory with zero network egress.'
      }
    ],
    faqs: [
      {
        question: 'What does flattening a PDF actually do?',
        answer: 'Flattening merges all separate interactive layers (fillable form fields, comments, signatures) directly into the background page image.'
      },
      {
        question: 'Can someone unflatten a flattened PDF?',
        answer: 'No. Once flattened, the annotations become part of the page pixels and cannot be separated back into editable fields.'
      },
      {
        question: 'Will text quality degrade?',
        answer: 'We render at high print-grade resolution (150–300 DPI) to ensure text remains crisp and legible.'
      }
    ],
    relatedSlugs: ['protect-pdf', 'redact-pdf', 'sign-pdf', 'compress-pdf']
  },
  {
    slug: 'delete-pdf-pages',
    toolKey: 'organize',
    name: 'Delete PDF Pages',
    title: 'Delete PDF Pages Online - Free & Private | Paper Work',
    metaDescription: 'Quickly remove unwanted pages from any PDF document. Fast, free, and completely client-side.',
    h1: 'Delete Unwanted Pages from PDF',
    shortDesc: 'Remove unwanted or blank pages from any PDF instantly.',
    intro: 'Select blank pages, covers, or unnecessary appendices and delete them with a single click in your browser.',
    iconName: 'Trash2',
    steps: [
      'Drop your PDF into the organizer grid.',
      'Click the trash icon on any page thumbnail you wish to delete.',
      'Download your cleaned PDF document.'
    ],
    benefits: [
      {
        title: 'Visual page thumbnail selection',
        description: 'Hover over any page thumbnail and tap delete. No guessing by page numbers.'
      },
      {
        title: 'Instant Undo support',
        description: 'Accidentally deleted the wrong page? Press Ctrl+Z to instantly restore it.'
      },
      {
        title: 'Batch delete ranges',
        description: 'Select even, odd, or custom ranges to purge large batches of pages in one stroke.'
      },
      {
        title: 'Zero data transmission',
        description: 'All deletion and rebuilding happens in local WebAssembly memory on your computer.'
      }
    ],
    faqs: [
      {
        question: 'Can I delete multiple pages at once?',
        answer: 'Yes! You can shift-select multiple thumbnails or click odd/even selectors to delete in bulk.'
      },
      {
        question: 'Does deleting pages alter the remaining pages?',
        answer: 'No. The remaining pages retain 100% of their original fonts, vector graphics, and resolution.'
      }
    ],
    relatedSlugs: ['extract-pdf-pages', 'split-pdf', 'organize-pdf', 'rotate-pdf']
  },
  {
    slug: 'extract-pdf-pages',
    toolKey: 'split',
    name: 'Extract PDF Pages',
    title: 'Extract PDF Pages Online - Free & Private | Paper Work',
    metaDescription: 'Extract specific pages or page ranges from any PDF into a new clean document. 100% private.',
    h1: 'Extract Pages from PDF Online',
    shortDesc: 'Pull out the exact pages you need into a new PDF.',
    intro: 'Select single pages or custom ranges (like 2-5, 8) and extract them into a separate clean document in seconds.',
    iconName: 'Scissors',
    steps: [
      'Open your PDF document in the workspace.',
      'Enter the page range or click the thumbnails you want to extract.',
      'Download your extracted pages as a new PDF.'
    ],
    benefits: [
      {
        title: 'Custom page ranges',
        description: 'Type ranges like 1-3, 5, 9-12 to pull out multiple non-consecutive pages cleanly.'
      },
      {
        title: 'Single-click split',
        description: 'Burst all pages into separate single-page files or extract just the highlighted selection.'
      },
      {
        title: 'Fast local processing',
        description: 'Pages are extracted instantly without uploading or waiting in server queues.'
      }
    ],
    faqs: [
      {
        question: 'Can I extract non-consecutive pages?',
        answer: 'Yes! Specify ranges with commas and hyphens, for example: 1-4, 7, 10-12.'
      },
      {
        question: 'Is there a limit on how many pages I can extract?',
        answer: 'No artificial limit. You can extract from 2 pages or 200 pages.'
      }
    ],
    relatedSlugs: ['split-pdf', 'delete-pdf-pages', 'merge-pdf', 'organize-pdf']
  },
  {
    slug: 'pdf-to-text',
    toolKey: 'convert',
    name: 'PDF to Text',
    title: 'Extract Text from PDF Online - Free & Private | Paper Work',
    metaDescription: 'Convert PDF documents to plain text (.txt). Fast, accurate, and runs 100% inside your browser.',
    h1: 'Extract Text from PDF to .txt',
    shortDesc: 'Convert PDF documents into plain searchable text (.txt).',
    intro: 'Extract all text content from your PDF documents into a clean .txt file without sending any data across the internet.',
    iconName: 'FileText',
    steps: [
      'Open your PDF document in the browser.',
      'Switch to the Text tab in Convert & Transform.',
      'Click Download Text (.txt) to save the extracted content.'
    ],
    benefits: [
      {
        title: 'Preserves reading order',
        description: 'Extracts paragraphs and headings in natural document flow.'
      },
      {
        title: 'Clean UTF-8 text',
        description: 'Exports standard UTF-8 text ready for word processors, code editors, or AI tools.'
      },
      {
        title: 'Complete privacy',
        description: 'Financial reports, contracts, and legal briefs remain 100% on your local machine.'
      }
    ],
    faqs: [
      {
        question: 'Does this work on scanned documents without text layers?',
        answer: 'This extracts existing digital text layers from vector PDFs. Scanned images without OCR layers do not contain selectable text.'
      },
      {
        question: 'Will page breaks be noted?',
        answer: 'Yes, each page is clearly demarcated with a header in the exported .txt file.'
      }
    ],
    relatedSlugs: ['txt-to-pdf', 'edit-pdf', 'pdf-to-image', 'compress-pdf']
  },
  {
    slug: 'txt-to-pdf',
    toolKey: 'convert',
    name: 'TXT to PDF',
    title: 'Convert Plain Text to PDF Online - Free & Private | Paper Work',
    metaDescription: 'Convert .txt text files into cleanly formatted PDF documents directly in your browser.',
    h1: 'Convert Plain Text (.txt) to PDF',
    shortDesc: 'Turn .txt documents into cleanly formatted PDF pages.',
    intro: 'Upload any plain text file (.txt) and instantly compile it into cleanly formatted, printable PDF documents.',
    iconName: 'FileText',
    steps: [
      'Select any plain text (.txt) file from your computer.',
      'Our engine formats margins, word-wrapping, and page breaks.',
      'Open in the editor to sign, annotate, or download.'
    ],
    benefits: [
      {
        title: 'Clean typography',
        description: 'Formats text with standard margins, comfortable line heights, and crisp vector fonts.'
      },
      {
        title: 'Instant generation',
        description: 'Creates multi-page PDFs in milliseconds using client-side pdf-lib.'
      },
      {
        title: 'Fully editable in studio',
        description: 'Once generated, you can immediately add signatures, stamps, or page numbers.'
      }
    ],
    faqs: [
      {
        question: 'Does it support multi-page text files?',
        answer: 'Yes! Long text files automatically flow across as many pages as needed.'
      }
    ],
    relatedSlugs: ['pdf-to-text', 'image-to-pdf', 'merge-pdf', 'add-page-numbers']
  },
  {
    slug: 'protect-pdf',
    toolKey: 'watermark',
    name: 'Protect PDF',
    title: 'Protect PDF Documents - Free & Private | Paper Work',
    metaDescription: 'Protect PDF documents with confidential security stamps, watermarks, and flattening.',
    h1: 'Protect PDF Documents',
    shortDesc: 'Secure your PDF files with confidential stamps and restrictions.',
    intro: 'Apply diagonal confidential watermarks, security stamps, and page flattening to safeguard sensitive contracts.',
    iconName: 'Lock',
    steps: [
      'Open your confidential document in the workspace.',
      'Configure a security watermark (e.g. "CONFIDENTIAL" or custom company text).',
      'Export with flattened security so contents cannot be tampered with.'
    ],
    benefits: [
      {
        title: 'Dynamic watermark protection',
        description: 'Set custom opacity, angle, and text across all or selected pages.'
      },
      {
        title: 'Prevent unauthorized reuse',
        description: 'Flatten layers so recipients cannot copy signatures or alter numbers.'
      },
      {
        title: 'Zero server exposure',
        description: 'Your sensitive financial and legal files never touch third-party cloud servers.'
      }
    ],
    faqs: [
      {
        question: 'Can someone remove the watermark?',
        answer: 'When combined with export flattening, the watermark is baked directly into the page pixels.'
      }
    ],
    relatedSlugs: ['flatten-pdf', 'watermark-pdf', 'unlock-pdf', 'redact-pdf']
  }
];

export function getToolBySlug(slug: string): ToolItem | undefined {
  return toolsData.find(t => t.slug === slug);
}
