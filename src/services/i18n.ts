/**
 * Multi-Language Internationalization Service (Requirement D3)
 *
 * Supported 10 Languages:
 * - English (en) - Default
 * - Spanish (es)
 * - French (fr)
 * - German (de)
 * - Portuguese (pt)
 * - Italian (it)
 * - Dutch (nl)
 * - Japanese (ja)
 * - Simplified Chinese (zh)
 * - Arabic (ar) - with full Right-to-Left (RTL) layout support
 */

import { useState, useEffect } from 'react';

export interface LanguageDef {
  code: string;
  name: string;
  nativeName: string;
  isRtl?: boolean;
}

export const SUPPORTED_LANGUAGES: LanguageDef[] = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'es', name: 'Spanish', nativeName: 'Español' },
  { code: 'fr', name: 'French', nativeName: 'Français' },
  { code: 'de', name: 'German', nativeName: 'Deutsch' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語' },
  { code: 'zh', name: 'Chinese (Simplified)', nativeName: '简体中文' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', isRtl: true },
];

export interface TranslationDict {
  [key: string]: string;
}

const TRANSLATIONS: Record<string, TranslationDict> = {
  en: {
    'brand.name': 'Paper Work',
    'brand.tagline': 'PDF tools that mind their own business.',
    'brand.subheading': 'Everything runs directly in your browser. No accounts, no uploads, no servers seeing your documents.',
    'badge.onDevice': 'Stays on your device',
    'badge.offline': 'Works offline',
    'badge.noAccount': 'No account needed',
    'badge.noWatermarks': 'No watermarks',
    'btn.openEditor': 'Open Editor',
    'btn.export': 'Export PDF',
    'btn.cancel': 'Cancel',
    'btn.close': 'Close',
    'btn.undo': 'Undo',
    'btn.redo': 'Redo',
    'btn.save': 'Save',
    'btn.clear': 'Clear',
    'btn.install': 'Install App',
    'dropzone.idle': 'Drop a PDF here, or click to choose one. It never leaves your device.',
    'tools.organize': 'Organize Pages',
    'tools.edit': 'Edit Text',
    'tools.sign': 'Sign & Fill',
    'tools.annotate': 'Annotate',
    'tools.redact': 'Redact',
    'tools.compress': 'Compress',
    'tools.convert': 'Convert',
    'tools.compare': 'Compare PDFs',
    'tools.forms': 'Make Fillable',
    'tools.bates': 'Bates Stamping',
    'tools.protect': 'Password Protect',
    'nav.tools': 'Tools',
    'nav.howItWorks': 'How it Works',
    'nav.security': 'Security',
    'nav.privacy': 'Privacy',
    'nav.terms': 'Terms',
    'offline.reassurance': 'Everything works offline. Your files never leave your device.',
  },
  es: {
    'brand.name': 'Paper Work',
    'brand.tagline': 'Herramientas PDF que respetan tu privacidad.',
    'brand.subheading': 'Todo se procesa directamente en tu navegador. Sin cuentas, sin subidas, sin servidores que vean tus documentos.',
    'badge.onDevice': 'Permanece en tu dispositivo',
    'badge.offline': 'Funciona sin conexión',
    'badge.noAccount': 'Sin registro ni cuenta',
    'badge.noWatermarks': 'Sin marcas de agua',
    'btn.openEditor': 'Abrir Editor',
    'btn.export': 'Exportar PDF',
    'btn.cancel': 'Cancelar',
    'btn.close': 'Cerrar',
    'btn.undo': 'Deshacer',
    'btn.redo': 'Rehacer',
    'btn.save': 'Guardar',
    'btn.clear': 'Limpiar',
    'btn.install': 'Instalar Aplicación',
    'dropzone.idle': 'Arrastra un PDF aquí, o haz clic para elegirlo. Nunca sale de tu dispositivo.',
    'tools.organize': 'Organizar páginas',
    'tools.edit': 'Editar texto',
    'tools.sign': 'Firmar y rellenar',
    'tools.annotate': 'Anotar',
    'tools.redact': 'Censurar (Redactar)',
    'tools.compress': 'Comprimir',
    'tools.convert': 'Convertir',
    'tools.compare': 'Comparar PDFs',
    'tools.forms': 'Crear formulario',
    'tools.bates': 'Numeración Bates',
    'tools.protect': 'Proteger con contraseña',
    'nav.tools': 'Herramientas',
    'nav.howItWorks': 'Cómo funciona',
    'nav.security': 'Seguridad',
    'nav.privacy': 'Privacidad',
    'nav.terms': 'Términos',
    'offline.reassurance': 'Todo funciona sin conexión. Tus archivos nunca salen de tu dispositivo.',
  },
  fr: {
    'brand.name': 'Paper Work',
    'brand.tagline': 'Des outils PDF qui respectent votre vie privée.',
    'brand.subheading': 'Tout fonctionne directement dans votre navigateur. Aucun compte, aucun téléversement, aucun serveur ne voit vos fichiers.',
    'badge.onDevice': 'Reste sur votre appareil',
    'badge.offline': 'Fonctionne hors ligne',
    'badge.noAccount': 'Aucun compte requis',
    'badge.noWatermarks': 'Sans filigrane',
    'btn.openEditor': 'Ouvrir l\'éditeur',
    'btn.export': 'Exporter en PDF',
    'btn.cancel': 'Annuler',
    'btn.close': 'Fermer',
    'btn.undo': 'Annuler',
    'btn.redo': 'Rétablir',
    'btn.save': 'Enregistrer',
    'btn.clear': 'Effacer',
    'btn.install': 'Installer l\'application',
    'dropzone.idle': 'Déposez un PDF ici ou cliquez pour le choisir. Vos données ne quittent jamais votre appareil.',
    'tools.organize': 'Organiser les pages',
    'tools.edit': 'Modifier le texte',
    'tools.sign': 'Signer et remplir',
    'tools.annotate': 'Annoter',
    'tools.redact': 'Masquer (Caviar)',
    'tools.compress': 'Compresser',
    'tools.convert': 'Convertir',
    'tools.compare': 'Comparer des PDF',
    'tools.forms': 'Formulaire interactif',
    'tools.bates': 'Numérotation Bates',
    'tools.protect': 'Protéger par mot de passe',
    'nav.tools': 'Outils',
    'nav.howItWorks': 'Fonctionnement',
    'nav.security': 'Sécurité',
    'nav.privacy': 'Confidentialité',
    'nav.terms': 'Conditions',
    'offline.reassurance': 'Tout fonctionne hors ligne. Vos fichiers ne quittent jamais votre appareil.',
  },
  de: {
    'brand.name': 'Paper Work',
    'brand.tagline': 'PDF-Werkzeuge mit echtem Datenschutz.',
    'brand.subheading': 'Alles läuft direkt in Ihrem Browser. Keine Konten, keine Uploads, kein Server sieht Ihre Dokumente.',
    'badge.onDevice': 'Bleibt auf Ihrem Gerät',
    'badge.offline': 'Funktioniert offline',
    'badge.noAccount': 'Kein Konto erforderlich',
    'badge.noWatermarks': 'Keine Wasserzeichen',
    'btn.openEditor': 'Editor öffnen',
    'btn.export': 'PDF exportieren',
    'btn.cancel': 'Abbrechen',
    'btn.close': 'Schließen',
    'btn.undo': 'Rückgängig',
    'btn.redo': 'Wiederholen',
    'btn.save': 'Speichern',
    'btn.clear': 'Löschen',
    'btn.install': 'App installieren',
    'dropzone.idle': 'PDF hier ablegen oder klicken zum Auswählen. Verlässt niemals Ihr Gerät.',
    'tools.organize': 'Seiten organisieren',
    'tools.edit': 'Text bearbeiten',
    'tools.sign': 'Unterschreiben & Ausfüllen',
    'tools.annotate': 'Kommentieren',
    'tools.redact': 'Schwärzen',
    'tools.compress': 'Komprimieren',
    'tools.convert': 'Konvertieren',
    'tools.compare': 'PDFs vergleichen',
    'tools.forms': 'Formular erstellen',
    'tools.bates': 'Bates-Nummerierung',
    'tools.protect': 'Passwortschutz',
    'nav.tools': 'Werkzeuge',
    'nav.howItWorks': 'Funktionsweise',
    'nav.security': 'Sicherheit',
    'nav.privacy': 'Datenschutz',
    'nav.terms': 'Bedingungen',
    'offline.reassurance': 'Alles funktioniert offline. Ihre Dateien verlassen niemals Ihr Gerät.',
  },
  pt: {
    'brand.name': 'Paper Work',
    'brand.tagline': 'Ferramentas de PDF que respeitam a sua privacidade.',
    'brand.subheading': 'Tudo é executado diretamente no seu navegador. Sem contas, sem uploads, nenhum servidor vê os seus documentos.',
    'badge.onDevice': 'Permanece no seu dispositivo',
    'badge.offline': 'Funciona offline',
    'badge.noAccount': 'Sem necessidade de conta',
    'badge.noWatermarks': 'Sem marcas de água',
    'btn.openEditor': 'Abrir Editor',
    'btn.export': 'Exportar PDF',
    'btn.cancel': 'Cancelar',
    'btn.close': 'Fechar',
    'btn.undo': 'Desfazer',
    'btn.redo': 'Refazer',
    'btn.save': 'Guardar',
    'btn.clear': 'Limpar',
    'btn.install': 'Instalar Aplicação',
    'dropzone.idle': 'Arraste um PDF para aqui ou clique para escolher. Nunca sai do seu dispositivo.',
    'tools.organize': 'Organizar páginas',
    'tools.edit': 'Editar texto',
    'tools.sign': 'Assinar e preencher',
    'tools.annotate': 'Anotar',
    'tools.redact': 'Rasurar (Redigir)',
    'tools.compress': 'Comprimir',
    'tools.convert': 'Converter',
    'tools.compare': 'Comparar PDFs',
    'tools.forms': 'Criar formulário',
    'tools.bates': 'Numeração Bates',
    'tools.protect': 'Proteger com palavra-passe',
    'nav.tools': 'Ferramentas',
    'nav.howItWorks': 'Como funciona',
    'nav.security': 'Segurança',
    'nav.privacy': 'Privacidade',
    'nav.terms': 'Termos',
    'offline.reassurance': 'Tudo funciona offline. Os seus ficheiros nunca saem do seu dispositivo.',
  },
  it: {
    'brand.name': 'Paper Work',
    'brand.tagline': 'Strumenti PDF che rispettano la tua privacy.',
    'brand.subheading': 'Tutto viene eseguito direttamente nel browser. Nessun account, nessun caricamento, nessun server visualizza i tuoi documenti.',
    'badge.onDevice': 'Resta sul tuo dispositivo',
    'badge.offline': 'Funziona offline',
    'badge.noAccount': 'Nessun account richiesto',
    'badge.noWatermarks': 'Nessuna filigrana',
    'btn.openEditor': 'Apri Editor',
    'btn.export': 'Esporta PDF',
    'btn.cancel': 'Annulla',
    'btn.close': 'Chiudi',
    'btn.undo': 'Annulla',
    'btn.redo': 'Ripristina',
    'btn.save': 'Salva',
    'btn.clear': 'Cancella',
    'btn.install': 'Installa App',
    'dropzone.idle': 'Trascina un PDF qui o fai clic per sceglierne uno. Non lascia mai il tuo dispositivo.',
    'tools.organize': 'Organizza pagine',
    'tools.edit': 'Modifica testo',
    'tools.sign': 'Firma e compila',
    'tools.annotate': 'Annota',
    'tools.redact': 'Oscura (Redigi)',
    'tools.compress': 'Comprimi',
    'tools.convert': 'Converti',
    'tools.compare': 'Confronta PDF',
    'tools.forms': 'Crea modulo',
    'tools.bates': 'Numerazione Bates',
    'tools.protect': 'Proteggi con password',
    'nav.tools': 'Strumenti',
    'nav.howItWorks': 'Come funziona',
    'nav.security': 'Sicurezza',
    'nav.privacy': 'Privacy',
    'nav.terms': 'Termini',
    'offline.reassurance': 'Tutto funziona offline. I tuoi file non lasciano mai il tuo dispositivo.',
  },
  nl: {
    'brand.name': 'Paper Work',
    'brand.tagline': 'PDF-gereedschap met echte privacy.',
    'brand.subheading': 'Alles draait direct in je browser. Geen accounts, geen uploads, geen servers die je documenten inzien.',
    'badge.onDevice': 'Blijft op je apparaat',
    'badge.offline': 'Werkt offline',
    'badge.noAccount': 'Geen account nodig',
    'badge.noWatermarks': 'Geen watermerken',
    'btn.openEditor': 'Open Editor',
    'btn.export': 'Exporteer PDF',
    'btn.cancel': 'Annuleren',
    'btn.close': 'Sluiten',
    'btn.undo': 'Ongedaan maken',
    'btn.redo': 'Opnieuw',
    'btn.save': 'Opslaan',
    'btn.clear': 'Wissen',
    'btn.install': 'App installeren',
    'dropzone.idle': 'Plaats hier een PDF of klik om er een te kiezen. Verlaat nooit je apparaat.',
    'tools.organize': 'Pagina\'s ordenen',
    'tools.edit': 'Tekst bewerken',
    'tools.sign': 'Ondertekenen & invullen',
    'tools.annotate': 'Annoteren',
    'tools.redact': 'Zwartlakken',
    'tools.compress': 'Comprimeren',
    'tools.convert': 'Converteren',
    'tools.compare': 'PDF\'s vergelijken',
    'tools.forms': 'Formulier maken',
    'tools.bates': 'Bates-nummering',
    'tools.protect': 'Wachtwoordbeveiliging',
    'nav.tools': 'Gereedschappen',
    'nav.howItWorks': 'Hoe het werkt',
    'nav.security': 'Beveiliging',
    'nav.privacy': 'Privacy',
    'nav.terms': 'Voorwaarden',
    'offline.reassurance': 'Alles werkt offline. Je bestanden verlaten nooit je apparaat.',
  },
  ja: {
    'brand.name': 'Paper Work',
    'brand.tagline': 'プライバシーを守る完全ローカルPDFツール。',
    'brand.subheading': 'すべての処理はお使いのブラウザ内で直接実行されます。アカウント不要、アップロードなし、サーバー送信ゼロ。',
    'badge.onDevice': 'デバイス内で完結',
    'badge.offline': 'オフライン対応',
    'badge.noAccount': 'アカウント不要',
    'badge.noWatermarks': '透かしなし',
    'btn.openEditor': 'エディタを開く',
    'btn.export': 'PDFを出力',
    'btn.cancel': 'キャンセル',
    'btn.close': '閉じる',
    'btn.undo': '元に戻す',
    'btn.redo': 'やり直す',
    'btn.save': '保存',
    'btn.clear': 'クリア',
    'btn.install': 'アプリをインストール',
    'dropzone.idle': 'ここにPDFをドロップ、またはクリックして選択。ファイルが外部へ送信されることはありません。',
    'tools.organize': 'ページ整理',
    'tools.edit': 'テキスト編集',
    'tools.sign': '署名と入力',
    'tools.annotate': '注釈・描画',
    'tools.redact': '墨消し（黒塗り）',
    'tools.compress': 'PDF圧縮',
    'tools.convert': '画像変換',
    'tools.compare': 'PDF比較',
    'tools.forms': 'フォーム作成',
    'tools.bates': 'ベイツ番号付け',
    'tools.protect': 'パスワード保護',
    'nav.tools': 'ツール一覧',
    'nav.howItWorks': '仕組み',
    'nav.security': 'セキュリティ',
    'nav.privacy': 'プライバシー',
    'nav.terms': '利用規約',
    'offline.reassurance': 'オフラインで完全動作します。ファイルがデバイスから出ることは一切ありません。',
  },
  zh: {
    'brand.name': 'Paper Work',
    'brand.tagline': '保护隐私的纯本地 PDF 工具。',
    'brand.subheading': '所有处理完全在您的浏览器内运行。无需注册账号，无需上传，绝无服务器查看您的文档。',
    'badge.onDevice': '完全保存在本地',
    'badge.offline': '支持离线使用',
    'badge.noAccount': '无需注册账号',
    'badge.noWatermarks': '无水印',
    'btn.openEditor': '打开编辑器',
    'btn.export': '导出 PDF',
    'btn.cancel': '取消',
    'btn.close': '关闭',
    'btn.undo': '撤销',
    'btn.redo': '重做',
    'btn.save': '保存',
    'btn.clear': '清除',
    'btn.install': '安装应用',
    'dropzone.idle': '拖放 PDF 到此处，或点击选择。文档绝不会离开您的设备。',
    'tools.organize': '组织页面',
    'tools.edit': '编辑文本',
    'tools.sign': '签名与填写',
    'tools.annotate': '批注与标注',
    'tools.redact': '敏感信息涂黑',
    'tools.compress': '压缩 PDF',
    'tools.convert': '图像转换',
    'tools.compare': '对比 PDF',
    'tools.forms': '制作可填表单',
    'tools.bates': '贝茨编号',
    'tools.protect': '密码保护',
    'nav.tools': '全部工具',
    'nav.howItWorks': '工作原理',
    'nav.security': '安全模型',
    'nav.privacy': '隐私政策',
    'nav.terms': '使用条款',
    'offline.reassurance': '离线也能完整工作。您的文件永远不会离开您的设备。',
  },
  ar: {
    'brand.name': 'Paper Work',
    'brand.tagline': 'أدوات PDF تحترم خصوصيتك بالكامل.',
    'brand.subheading': 'كل شيء يعمل مباشرة في متصفحك. بدون حسابات، بدون رفع ملفات، ولا توجد خوادم تشاهد مستنداتك.',
    'badge.onDevice': 'يبقى داخل جهازك',
    'badge.offline': 'يعمل دون إنترنت',
    'badge.noAccount': 'لا يلزم إنشاء حساب',
    'badge.noWatermarks': 'بدون علامات مائية',
    'btn.openEditor': 'فتح المحرر',
    'btn.export': 'تصدير PDF',
    'btn.cancel': 'إلغاء',
    'btn.close': 'إغلاق',
    'btn.undo': 'تراجع',
    'btn.redo': 'إعادة',
    'btn.save': 'حفظ',
    'btn.clear': 'مسح',
    'btn.install': 'تثبيت التطبيق',
    'dropzone.idle': 'أفلت ملف PDF هنا أو انقر لاختياره. لن يغادر جهازك أبداً.',
    'tools.organize': 'تنظيم الصفحات',
    'tools.edit': 'تعديل النص',
    'tools.sign': 'التوقيع والتعبئة',
    'tools.annotate': 'إضافة تعليقات',
    'tools.redact': 'حجب البيانات (تعتيم)',
    'tools.compress': 'ضغط الملف',
    'tools.convert': 'تحويل الصور',
    'tools.compare': 'مقارنة مستندين',
    'tools.forms': 'إنشاء استمارة تفاعلية',
    'tools.bates': 'ترقيم بيتس القانوني',
    'tools.protect': 'حماية بكلمة مرور',
    'nav.tools': 'الأدوات',
    'nav.howItWorks': 'كيف يعمل',
    'nav.security': 'الأمان',
    'nav.privacy': 'الخصوصية',
    'nav.terms': 'الشروط',
    'offline.reassurance': 'كل شيء يعمل بدون اتصال بالإنترنت. مستنداتك لا تغادر جهازك على الإطلاق.',
  },
};

class I18nManager {
  private currentLanguage: string = 'en';
  private listeners: Set<(lang: string) => void> = new Set();
  private hasHydratedClientLocale = false;

  /**
   * Synchronize persisted/browser language strictly after client mount to avoid SSR hydration mismatches.
   */
  hydrateClientLocale(): void {
    if (this.hasHydratedClientLocale || typeof window === 'undefined') return;
    this.hasHydratedClientLocale = true;
    try {
      let nextLang = 'en';
      const saved = localStorage.getItem('paperwork_lang');
      if (saved && SUPPORTED_LANGUAGES.some((l) => l.code === saved)) {
        nextLang = saved;
      } else {
        const browserLang = navigator.language?.split('-')[0];
        if (browserLang && SUPPORTED_LANGUAGES.some((l) => l.code === browserLang)) {
          nextLang = browserLang;
        }
      }
      this.applyDocumentDirection(nextLang);
      if (nextLang !== this.currentLanguage) {
        this.currentLanguage = nextLang;
        this.listeners.forEach((fn) => fn(nextLang));
      }
    } catch {}
  }

  getLanguage(): string {
    return this.currentLanguage;
  }

  setLanguage(lang: string): void {
    if (!SUPPORTED_LANGUAGES.some((l) => l.code === lang)) return;

    this.currentLanguage = lang;
    try {
      localStorage.setItem('paperwork_lang', lang);
    } catch {}

    this.applyDocumentDirection(lang);
    this.listeners.forEach((fn) => fn(lang));
  }

  isRtl(lang?: string): boolean {
    const target = lang || this.currentLanguage;
    return target === 'ar';
  }

  t(key: string, defaultText?: string): string {
    const langDict = TRANSLATIONS[this.currentLanguage];
    if (langDict && langDict[key]) {
      return langDict[key];
    }
    // Fallback to English
    const enDict = TRANSLATIONS['en'];
    if (enDict && enDict[key]) {
      return enDict[key];
    }
    return defaultText || key;
  }

  subscribe(listener: (lang: string) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private applyDocumentDirection(lang: string): void {
    if (typeof document === 'undefined') return;
    const isRtl = this.isRtl(lang);
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }
}

export const i18n = new I18nManager();

/**
 * React Hook for I18n
 */
export function useI18n() {
  const [lang, setLang] = useState(i18n.getLanguage());

  useEffect(() => {
    const unsub = i18n.subscribe((newLang) => setLang(newLang));
    i18n.hydrateClientLocale();
    return unsub;
  }, []);

  return {
    lang,
    isRtl: i18n.isRtl(lang),
    setLanguage: (newLang: string) => i18n.setLanguage(newLang),
    t: (key: string, defaultText?: string) => i18n.t(key, defaultText),
    supportedLanguages: SUPPORTED_LANGUAGES,
  };
}
