# Test Corpus (`CORPUS.md`)

All fixtures under `test/corpus/` are **100% self-generated** by `node test/corpus/generate-corpus.mjs` using `pdf-lib` and `jszip`. Zero third-party copyrighted documents are included.

- **License**: MIT / Project-owned (self-generated synthetic fixtures).
- **Regenerate**: `node test/corpus/generate-corpus.mjs`

| File | Description | Target Tests / Benchmarks |
| :--- | :--- | :--- |
| `text_20p.pdf` | 20-page A4 text PDF | Merge, Split, DOCX export, Text extraction |
| `text_20p_b.pdf` | Secondary 20-page A4 text PDF | Merge 2×20p benchmark & golden test |
| `image_heavy_30p.pdf` | 30-page PDF with embedded PNG images | Compress benchmark & image count check |
| `large_1332p.pdf` | 1,332-page A4 PDF | Rotate / Delete / Split large-doc benchmarks |
| `rotated.pdf` | 4-page PDF rotated 0°, 90°, 180°, 270° | Rotation & coordinate mapping checks |
| `cropbox.pdf` | Page with offset `/CropBox [50, 50, 450, 650]` | CropBox coordinate & rendering fidelity |
| `forms.pdf` | AcroForm with text field & checked checkbox | Form filling, collision prefixing, flatten |
| `signed.pdf` | Simulated `/Sig` & `/ByteRange` marker PDF | Security warning / safe handling check |
| `huge_page.pdf` | Single 10,000 × 10,000 pt page | Zoom limit & memory budget checks |
| `non_latin.pdf` | UTF-8/UTF-16BE multilingual title metadata | Encoding & sanitizer preservation |
| `corrupt_truncated.pdf` | Valid PDF truncated at byte 40 | Error taxonomy & fuzz resilience |
| `corrupt_bad_xref.pdf` | Malformed `xref` table | Tolerant Repair & safe failure check |
| `corrupt_garbage.bin` | Random non-PDF bytes | File validator rejection |
| `sample_basic.docx` | Minimal OOXML `.docx` with Heading1, bold/italic, table | Phase 2 Word-to-PDF fixture |
| `sample_basic.csv` | Tabular CSV fixture | Phase 2 Excel/CSV-to-PDF fixture |
