/**
 * Form Builder / Make Fillable Service (Bundle C2)
 *
 * Implements real, standard interactive AcroForm creation and management via pdf-lib:
 * - Interactive Text fields (single line & multi-line)
 * - Interactive Checkboxes
 * - Interactive Select Dropdowns
 * - Interactive Radio Button Groups
 * - Interactive Signature placeholder fields
 * - Export and Import of form values (JSON & CSV)
 * - Native cross-platform compatibility: Adobe Acrobat Reader, Apple Preview, Chrome, Edge, and mobile PDF viewers.
 *
 * 100% on-device execution with zero server dependencies.
 */

import { PDFDocument, PDFTextField, PDFCheckBox, PDFDropdown, PDFRadioGroup, rgb } from 'pdf-lib';

export type FormFieldType = 'text' | 'textarea' | 'checkbox' | 'radio' | 'dropdown' | 'signature';

export interface FormFieldDefinition {
  id: string;
  name: string;
  type: FormFieldType;
  pageIndex: number;
  // Normalized coordinates (0..1 relative to page dimensions)
  x: number;
  y: number;
  width: number;
  height: number;
  required?: boolean;
  readOnly?: boolean;
  defaultValue?: string | boolean;
  options?: string[]; // For dropdown or radio
  tooltip?: string;
}

export class FormBuilderService {
  /**
   * Applies an array of FormFieldDefinitions into a PDF document,
   * creating standard interactive AcroForm fields.
   */
  async applyFormFieldsToPdf(
    pdfBytes: Uint8Array,
    fields: FormFieldDefinition[]
  ): Promise<Uint8Array> {
    const pdfDoc = await PDFDocument.load(pdfBytes.slice());
    const form = pdfDoc.getForm();
    const pages = pdfDoc.getPages();

    // Sanitize duplicate field names
    const usedNames = new Set<string>();

    for (const f of fields) {
      if (f.pageIndex < 0 || f.pageIndex >= pages.length) continue;
      const page = pages[f.pageIndex];
      const { width: pageW, height: pageH } = page.getSize();

      // Convert normalized (0..1) top-left origin coordinates to PDF points (bottom-left origin)
      const x = Math.max(0, Math.min(pageW - 20, f.x * pageW));
      const width = Math.max(16, Math.min(pageW - x, f.width * pageW));
      const height = Math.max(14, Math.min(pageH - 20, f.height * pageH));
      const y = Math.max(0, Math.min(pageH - height, pageH - (f.y * pageH) - height));

      // Unique name enforcement
      let fieldName = (f.name || `field_${f.type}_${Date.now()}`).trim().replace(/[^a-zA-Z0-9_-]/g, '_');
      if (usedNames.has(fieldName)) {
        let counter = 2;
        while (usedNames.has(`${fieldName}_${counter}`)) counter++;
        fieldName = `${fieldName}_${counter}`;
      }
      usedNames.add(fieldName);

      switch (f.type) {
        case 'text':
        case 'textarea': {
          const tf = form.createTextField(fieldName);
          if (f.type === 'textarea') tf.enableMultiline();
          if (f.defaultValue && typeof f.defaultValue === 'string') {
            tf.setText(f.defaultValue);
          }
          if (f.readOnly) tf.enableReadOnly();
          if (f.required) tf.enableRequired();

          tf.addToPage(page, {
            x,
            y,
            width,
            height,
            borderWidth: 1,
            borderColor: rgb(0.7, 0.75, 0.8),
            backgroundColor: rgb(0.97, 0.98, 1),
          });
          break;
        }

        case 'checkbox': {
          const cb = form.createCheckBox(fieldName);
          if (f.defaultValue === true) cb.check();
          if (f.readOnly) cb.enableReadOnly();
          if (f.required) cb.enableRequired();

          cb.addToPage(page, {
            x,
            y,
            width: Math.min(width, height, 24),
            height: Math.min(width, height, 24),
            borderWidth: 1,
            borderColor: rgb(0.5, 0.55, 0.6),
            backgroundColor: rgb(0.97, 0.98, 1),
          });
          break;
        }

        case 'dropdown': {
          const dd = form.createDropdown(fieldName);
          const opts = f.options && f.options.length > 0 ? f.options : ['Option 1', 'Option 2', 'Option 3'];
          dd.setOptions(opts);
          if (f.defaultValue && typeof f.defaultValue === 'string' && opts.includes(f.defaultValue)) {
            dd.select(f.defaultValue);
          } else {
            dd.select(opts[0]);
          }
          if (f.readOnly) dd.enableReadOnly();
          if (f.required) dd.enableRequired();

          dd.addToPage(page, {
            x,
            y,
            width,
            height,
            borderWidth: 1,
            borderColor: rgb(0.7, 0.75, 0.8),
            backgroundColor: rgb(0.97, 0.98, 1),
          });
          break;
        }

        case 'radio': {
          const rg = form.createRadioGroup(fieldName);
          const opts = f.options && f.options.length > 0 ? f.options : ['Yes', 'No'];
          const optHeight = Math.min(height, 20);
          const stepY = (height - optHeight) / Math.max(1, opts.length - 1);

          opts.forEach((opt, idx) => {
            rg.addOptionToPage(opt, page, {
              x,
              y: y + idx * stepY,
              width: optHeight,
              height: optHeight,
              borderWidth: 1,
              borderColor: rgb(0.5, 0.55, 0.6),
              backgroundColor: rgb(0.97, 0.98, 1),
            });
          });

          if (f.defaultValue && typeof f.defaultValue === 'string' && opts.includes(f.defaultValue)) {
            rg.select(f.defaultValue);
          }
          if (f.readOnly) rg.enableReadOnly();
          if (f.required) rg.enableRequired();
          break;
        }

        case 'signature': {
          // Standard interactive text field styled specifically for signature placement
          const sigField = form.createTextField(fieldName);
          sigField.addToPage(page, {
            x,
            y,
            width,
            height,
            borderWidth: 1.5,
            borderColor: rgb(0.8, 0.2, 0.2),
            backgroundColor: rgb(1, 0.96, 0.96),
          });
          break;
        }
      }
    }

    return await pdfDoc.save();
  }

  /**
   * Inspect existing AcroForm fields present in an arbitrary PDF.
   */
  async extractExistingFields(pdfBytes: Uint8Array): Promise<{ name: string; type: string; value: string }[]> {
    try {
      const pdfDoc = await PDFDocument.load(pdfBytes.slice());
      const form = pdfDoc.getForm();
      const fields = form.getFields();

      return fields.map((f) => {
        const name = f.getName();
        let type = 'unknown';
        let value = '';

        if (f instanceof PDFTextField) {
          type = f.isMultiline() ? 'textarea' : 'text';
          value = f.getText() || '';
        } else if (f instanceof PDFCheckBox) {
          type = 'checkbox';
          value = f.isChecked() ? 'true' : 'false';
        } else if (f instanceof PDFDropdown) {
          type = 'dropdown';
          value = (f.getSelected() || []).join(', ');
        } else if (f instanceof PDFRadioGroup) {
          type = 'radio';
          value = f.getSelected() || '';
        }

        return { name, type, value };
      });
    } catch {
      return [];
    }
  }

  /**
   * Export all field values as JSON.
   */
  async exportFormDataJson(pdfBytes: Uint8Array): Promise<string> {
    const fields = await this.extractExistingFields(pdfBytes);
    const data: Record<string, string> = {};
    for (const f of fields) {
      data[f.name] = f.value;
    }
    return JSON.stringify(data, null, 2);
  }

  /**
   * Export all field values as standard CSV string.
   */
  async exportFormDataCsv(pdfBytes: Uint8Array): Promise<string> {
    const fields = await this.extractExistingFields(pdfBytes);
    const headers = ['FieldName', 'FieldType', 'Value'];
    const rows = fields.map((f) => [
      `"${f.name.replace(/"/g, '""')}"`,
      `"${f.type.replace(/"/g, '""')}"`,
      `"${f.value.replace(/"/g, '""')}"`,
    ]);
    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  }

  /**
   * Import data values into an AcroForm PDF.
   */
  async importFormData(
    pdfBytes: Uint8Array,
    formData: Record<string, string | boolean>
  ): Promise<Uint8Array> {
    const pdfDoc = await PDFDocument.load(pdfBytes.slice());
    const form = pdfDoc.getForm();

    for (const [name, val] of Object.entries(formData)) {
      try {
        const field = form.getField(name);
        if (field instanceof PDFTextField && typeof val === 'string') {
          field.setText(val);
        } else if (field instanceof PDFCheckBox) {
          if (val === true || val === 'true') field.check();
          else field.uncheck();
        } else if (field instanceof PDFDropdown && typeof val === 'string') {
          field.select(val);
        } else if (field instanceof PDFRadioGroup && typeof val === 'string') {
          field.select(val);
        }
      } catch {
        // Field name might not exist in this PDF, safely ignore
      }
    }

    return await pdfDoc.save();
  }
}

export const formBuilderService = new FormBuilderService();
