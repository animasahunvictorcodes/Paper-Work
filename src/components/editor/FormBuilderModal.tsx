import React, { useState, useRef } from 'react';
import { Sheet, Dialog, Stack, Row, Banner, Chip } from '../ui';
import { formBuilderService, FormFieldDefinition, FormFieldType } from '../../services/formBuilderService';
import { Shield, Edit3, AlignLeft, Check, CheckCircle, ChevronDown, PenLine, Trash2, Download, Upload } from 'lucide-react';

interface FormBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  isMobile: boolean;
  activePdfBytes: Uint8Array | null;
  activePageIndex: number;
  totalPages: number;
  onApplyFields: (newPdfBytes: Uint8Array, message: string) => void;
  onNotify?: (message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

export const FormBuilderModal: React.FC<FormBuilderModalProps> = ({
  isOpen,
  onClose,
  isMobile,
  activePdfBytes,
  activePageIndex,
  totalPages,
  onApplyFields,
  onNotify,
}) => {
  const [fields, setFields] = useState<FormFieldDefinition[]>([
    {
      id: 'field_1',
      name: 'full_name',
      type: 'text',
      pageIndex: activePageIndex,
      x: 0.15,
      y: 0.25,
      width: 0.45,
      height: 0.04,
      required: true,
      defaultValue: '',
      tooltip: 'Enter full legal name',
    },
    {
      id: 'field_2',
      name: 'agreement_confirmed',
      type: 'checkbox',
      pageIndex: activePageIndex,
      x: 0.15,
      y: 0.35,
      width: 0.04,
      height: 0.04,
      required: true,
      defaultValue: false,
    },
  ]);

  const [selectedFieldId, setSelectedFieldId] = useState<string>('field_1');
  const [isApplying, setIsApplying] = useState(false);
  const [activeTab, setActiveTab] = useState<'design' | 'data'>('design');

  const selectedField = fields.find((f) => f.id === selectedFieldId) || fields[0];

  const handleAddField = (type: FormFieldType) => {
    const id = `field_${Date.now().toString().slice(-4)}`;
    const defaultDims: Record<FormFieldType, { w: number; h: number }> = {
      text: { w: 0.4, h: 0.04 },
      textarea: { w: 0.6, h: 0.12 },
      checkbox: { w: 0.04, h: 0.04 },
      dropdown: { w: 0.35, h: 0.04 },
      radio: { w: 0.3, h: 0.08 },
      signature: { w: 0.35, h: 0.08 },
    };

    const count = fields.filter((f) => f.type === type).length + 1;
    const newField: FormFieldDefinition = {
      id,
      name: `${type}_${count}`,
      type,
      pageIndex: activePageIndex,
      x: 0.2,
      y: Math.min(0.8, 0.2 + fields.length * 0.06),
      width: defaultDims[type].w,
      height: defaultDims[type].h,
      required: false,
      readOnly: false,
      defaultValue: type === 'checkbox' ? false : '',
      options: type === 'dropdown' ? ['Choice A', 'Choice B', 'Choice C'] : type === 'radio' ? ['Option 1', 'Option 2'] : undefined,
    };

    setFields([...fields, newField]);
    setSelectedFieldId(id);
  };

  const handleUpdateField = (id: string, updates: Partial<FormFieldDefinition>) => {
    setFields(fields.map((f) => (f.id === id ? { ...f, ...updates } : f)));
  };

  const handleRemoveField = (id: string) => {
    const remaining = fields.filter((f) => f.id !== id);
    setFields(remaining);
    if (selectedFieldId === id && remaining.length > 0) {
      setSelectedFieldId(remaining[0].id);
    }
  };

  const handleApplyToPdf = async () => {
    if (!activePdfBytes) return;
    if (fields.length === 0) {
      onNotify?.('Please add at least one form field', 'warning');
      return;
    }

    setIsApplying(true);
    try {
      const updatedPdf = await formBuilderService.applyFormFieldsToPdf(activePdfBytes, fields);
      onApplyFields(
        updatedPdf,
        `Added ${fields.length} interactive form ${fields.length === 1 ? 'field' : 'fields'} to document`
      );
      onClose();
    } catch (err: any) {
      onNotify?.(`Failed to create form fields: ${err.message}`, 'error');
    } finally {
      setIsApplying(false);
    }
  };

  const handleExportJson = async () => {
    if (!activePdfBytes) return;
    try {
      const jsonStr = await formBuilderService.exportFormDataJson(activePdfBytes);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `FormData-${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify?.('Form data JSON exported successfully', 'success');
    } catch {
      onNotify?.('Failed to export form data', 'error');
    }
  };

  const handleExportCsv = async () => {
    if (!activePdfBytes) return;
    try {
      const csvStr = await formBuilderService.exportFormDataCsv(activePdfBytes);
      const blob = new Blob([csvStr], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `FormData-${Date.now()}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify?.('Form data CSV exported successfully', 'success');
    } catch {
      onNotify?.('Failed to export form data', 'error');
    }
  };

  const importJsonRef = useRef<HTMLInputElement>(null);

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activePdfBytes) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        onNotify?.('JSON file must contain key-value pairs mapping field names to values.', 'warning');
        return;
      }
      const normalized: Record<string, string | boolean> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'boolean') normalized[k] = v;
        else if (v !== null && v !== undefined) normalized[k] = String(v);
      }
      const updatedPdf = await formBuilderService.importFormData(activePdfBytes, normalized);
      onApplyFields(updatedPdf, `Populated form fields from ${file.name}`);
      onClose();
    } catch {
      onNotify?.('Could not parse JSON form data or populate fields.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const content = (
    <Stack gap="4" className="p-4 overflow-y-auto max-h-[82dvh] text-paper-800 dark:text-paper-100">
      <Banner variant="info">
        <Row gap="2" align="center">
          <Shield className="w-4 h-4 text-emerald-600" />
          <span className="text-xs font-semibold">Standard AcroForm Interoperability</span>
        </Row>
        <p className="text-xs text-paper-600 dark:text-paper-300 mt-0.5">
          Form fields generated here are 100% standard PDF fields. They can be filled in Adobe Acrobat, Apple Preview, Chrome, Edge, and iOS/Android PDF apps.
        </p>
      </Banner>

      {/* Tabs */}
      <Row gap="2" className="border-b border-paper-200 dark:border-paper-800 pb-2">
        <Chip active={activeTab === 'design'} onClick={() => setActiveTab('design')}>
          Design Fields ({fields.length})
        </Chip>
        <Chip active={activeTab === 'data'} onClick={() => setActiveTab('data')}>
          Import / Export Data
        </Chip>
      </Row>

      {activeTab === 'design' && (
        <Stack gap="4">
          {/* Quick Palette: Field Type Buttons */}
          <div>
            <span className="text-xs font-bold text-paper-500 uppercase tracking-wide block mb-2">
              Add Field to Page {activePageIndex + 1}:
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button
                type="button"
                className="px-3 py-2 rounded-lg border border-paper-300 dark:border-paper-600 text-xs font-medium hover:bg-paper-100 dark:hover:bg-paper-800 flex items-center gap-2"
                onClick={() => handleAddField('text')}
              >
                <Edit3 className="w-4 h-4" />
                <span>Text Field</span>
              </button>

              <button
                type="button"
                className="px-3 py-2 rounded-lg border border-paper-300 dark:border-paper-600 text-xs font-medium hover:bg-paper-100 dark:hover:bg-paper-800 flex items-center gap-2"
                onClick={() => handleAddField('textarea')}
              >
                <AlignLeft className="w-4 h-4" />
                <span>Text Area</span>
              </button>

              <button
                type="button"
                className="px-3 py-2 rounded-lg border border-paper-300 dark:border-paper-600 text-xs font-medium hover:bg-paper-100 dark:hover:bg-paper-800 flex items-center gap-2"
                onClick={() => handleAddField('checkbox')}
              >
                <Check className="w-4 h-4" />
                <span>Checkbox</span>
              </button>

              <button
                type="button"
                className="px-3 py-2 rounded-lg border border-paper-300 dark:border-paper-600 text-xs font-medium hover:bg-paper-100 dark:hover:bg-paper-800 flex items-center gap-2"
                onClick={() => handleAddField('dropdown')}
              >
                <ChevronDown className="w-4 h-4" />
                <span>Dropdown</span>
              </button>

              <button
                type="button"
                className="px-3 py-2 rounded-lg border border-paper-300 dark:border-paper-600 text-xs font-medium hover:bg-paper-100 dark:hover:bg-paper-800 flex items-center gap-2"
                onClick={() => handleAddField('radio')}
              >
                <CheckCircle className="w-4 h-4" />
                <span>Radio Group</span>
              </button>

              <button
                type="button"
                className="px-3 py-2 rounded-lg border border-paper-300 dark:border-paper-600 text-xs font-medium hover:bg-paper-100 dark:hover:bg-paper-800 flex items-center gap-2"
                onClick={() => handleAddField('signature')}
              >
                <PenLine className="w-4 h-4" />
                <span>Signature</span>
              </button>
            </div>
          </div>

          {/* Field List & Inspector */}
          {fields.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Field Cards */}
              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                <span className="text-xs font-bold text-paper-500 uppercase tracking-wide block">
                  Configured Fields:
                </span>
                {fields.map((f) => (
                  <div
                    key={f.id}
                    onClick={() => setSelectedFieldId(f.id)}
                    className={`p-3 rounded-xl border text-xs cursor-pointer transition-all flex items-center justify-between ${
                      selectedFieldId === f.id
                        ? 'bg-paper-900 text-white dark:bg-white dark:text-paper-900 border-paper-900 dark:border-white shadow-sm'
                        : 'bg-paper-50 dark:bg-paper-800/80 border-paper-200 dark:border-paper-700 hover:bg-paper-100 dark:hover:bg-paper-800'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <p className="font-bold truncate">{f.name}</p>
                      <span className="text-[10px] opacity-75 capitalize">
                        {f.type} • Page {f.pageIndex + 1} {f.required ? '• Required' : ''}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveField(f.id);
                      }}
                      className="p-1 rounded hover:bg-rose-500/20 text-rose-500 transition-colors"
                      title="Delete field"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Inspector Pane */}
              {selectedField && (
                <div className="p-3.5 bg-paper-50 dark:bg-paper-800/60 rounded-xl border border-paper-200 dark:border-paper-700 space-y-3">
                  <span className="text-xs font-bold text-paper-500 uppercase tracking-wide block">
                    Field Properties:
                  </span>

                  <div>
                    <label className="text-[11px] font-semibold text-paper-600 dark:text-paper-300 block mb-1">
                      Field Name (PDF Key)
                    </label>
                    <input
                      type="text"
                      value={selectedField.name}
                      onChange={(e) => handleUpdateField(selectedField.id, { name: e.target.value })}
                      className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-paper-300 dark:border-paper-600 bg-white dark:bg-paper-900 font-sans"
                    />
                  </div>

                  <Row gap="4">
                    <label className="flex items-center gap-1.5 text-xs cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={!!selectedField.required}
                        onChange={(e) => handleUpdateField(selectedField.id, { required: e.target.checked })}
                        className="rounded accent-red-600"
                      />
                      <span>Required</span>
                    </label>

                    <label className="flex items-center gap-1.5 text-xs cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={!!selectedField.readOnly}
                        onChange={(e) => handleUpdateField(selectedField.id, { readOnly: e.target.checked })}
                        className="rounded accent-red-600"
                      />
                      <span>Read-Only</span>
                    </label>
                  </Row>

                  {selectedField.type === 'dropdown' && (
                    <div>
                      <label className="text-[11px] font-semibold text-paper-600 dark:text-paper-300 block mb-1">
                        Options (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={(selectedField.options || []).join(', ')}
                        onChange={(e) =>
                          handleUpdateField(selectedField.id, {
                            options: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                          })
                        }
                        className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-paper-300 dark:border-paper-600 bg-white dark:bg-paper-900"
                        placeholder="Option A, Option B, Option C"
                      />
                    </div>
                  )}

                  <div>
                    <label className="text-[11px] font-semibold text-paper-600 dark:text-paper-300 block mb-1">
                      Default Value
                    </label>
                    <input
                      type="text"
                      value={typeof selectedField.defaultValue === 'string' ? selectedField.defaultValue : ''}
                      onChange={(e) => handleUpdateField(selectedField.id, { defaultValue: e.target.value })}
                      className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-paper-300 dark:border-paper-600 bg-white dark:bg-paper-900"
                      placeholder="Optional default value"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Action Footer */}
          <Row justify="between" align="center" className="pt-2 border-t border-paper-200 dark:border-paper-800">
            <button
              type="button"
              className="px-4 py-2 rounded-xl border border-paper-300 dark:border-paper-600 font-semibold text-xs hover:bg-paper-100 dark:hover:bg-paper-800 min-h-[44px]"
              onClick={onClose}
            >
              <span>Cancel</span>
            </button>

            <button
              type="button"
              className="px-4 py-2 rounded-xl bg-red-600 text-white font-semibold text-xs hover:bg-red-700 flex items-center gap-2 shadow-sm min-h-[44px] disabled:opacity-50"
              onClick={handleApplyToPdf}
              disabled={isApplying || fields.length === 0}
            >
              <Check className="w-4 h-4" />
              <span>{isApplying ? 'Creating AcroForm...' : 'Make Document Fillable'}</span>
            </button>
          </Row>
        </Stack>
      )}

      {activeTab === 'data' && (
        <Stack gap="4" className="py-2">
          <p className="text-xs text-paper-600 dark:text-paper-300">
            Export existing filled values from form fields into structured formats, or re-populate a form with saved values.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              className="px-4 py-2.5 rounded-xl border border-paper-300 dark:border-paper-600 font-semibold text-xs hover:bg-paper-100 dark:hover:bg-paper-800 flex items-center justify-center gap-2 min-h-[44px]"
              onClick={handleExportJson}
            >
              <Download className="w-4 h-4" />
              <span>Export Form Data as JSON</span>
            </button>

            <button
              type="button"
              className="px-4 py-2.5 rounded-xl border border-paper-300 dark:border-paper-600 font-semibold text-xs hover:bg-paper-100 dark:hover:bg-paper-800 flex items-center justify-center gap-2 min-h-[44px]"
              onClick={handleExportCsv}
            >
              <Download className="w-4 h-4" />
              <span>Export Form Data as CSV</span>
            </button>
          </div>

          <input
            ref={importJsonRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleImportJson}
          />
          <button
            type="button"
            className="w-full px-4 py-2.5 rounded-xl border-2 border-dashed border-paper-300 dark:border-paper-600 font-semibold text-xs hover:border-accent hover:text-accent flex items-center justify-center gap-2 min-h-[44px]"
            onClick={() => importJsonRef.current?.click()}
          >
            <Upload className="w-4 h-4 text-accent" />
            <span>Import Saved Form Data (.json)</span>
          </button>
        </Stack>
      )}
    </Stack>
  );

  if (isMobile) {
    return (
      <Sheet isOpen={isOpen} onClose={onClose} title="Make Fillable (Form Builder)">
        {content}
      </Sheet>
    );
  }

  return (
    <Dialog isOpen={isOpen} onClose={onClose} title="Make Fillable (PDF Form Builder)" maxWidth="max-w-2xl">
      {content}
    </Dialog>
  );
};
