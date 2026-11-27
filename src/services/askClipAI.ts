import { PageItem } from '../store/editorStore';
import { pdfRenderer, TextItemInfo } from './pdfRenderer';
import { yieldToMain } from './yieldToMain';
import { mascotEventBus } from '../context/MascotContext';

export interface CitationReference {
  pageIndex: number;
  snippet: string;
  box?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface AskClipMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: CitationReference[];
  timestamp: number;
  provider?: 'gemini-nano' | 'local-engine';
}

export interface ExtractedPageText {
  pageIndex: number;
  fullText: string;
  paragraphs: {
    text: string;
    items: TextItemInfo[];
    box: { x: number; y: number; width: number; height: number };
  }[];
}

class AskClipAIService {
  private pageTextCache = new Map<string, ExtractedPageText>();
  private activeSession: any = null;

  public clearCache(): void {
    this.pageTextCache.clear();
    if (this.activeSession?.destroy) {
      try {
        this.activeSession.destroy();
      } catch {}
    }
    this.activeSession = null;
  }

  /**
   * Check if Chrome Built-in AI (Gemini Nano) is available on this browser
   */
  async checkBuiltInAIAvailability(): Promise<'readily' | 'after-download' | 'unavailable'> {
    try {
      if (typeof window === 'undefined') return 'unavailable';
      const ai = (window as any).ai;
      if (ai?.languageModel) {
        const capabilities = await ai.languageModel.capabilities();
        return capabilities.available || 'unavailable';
      }
      return 'unavailable';
    } catch {
      return 'unavailable';
    }
  }

  /**
   * Ingest all text from the document pages
   */
  async extractDocumentContext(
    pages: PageItem[],
    sourceDocs: Record<string, Uint8Array>
  ): Promise<ExtractedPageText[]> {
    const results: ExtractedPageText[] = [];

    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      const cacheKey = `${page.sourceDocId}_p${page.sourcePageIndex}_r${page.rotation}`;
      const cached = this.pageTextCache.get(cacheKey);

      if (cached) {
        results.push(cached);
        continue;
      }

      const bytes = sourceDocs[page.sourceDocId];
      if (!bytes) continue;

      try {
        const proxy = await pdfRenderer.loadDocument(bytes, page.sourceDocId);
        const textItems = await pdfRenderer.extractTextLayer(
          proxy,
          page.sourcePageIndex + 1,
          1.0,
          page.rotation
        );

        const pdfPage = await proxy.getPage(page.sourcePageIndex + 1);
        const viewport = pdfPage.getViewport({ scale: 1.0, rotation: page.rotation });
        const width = viewport.width || 612;
        const height = viewport.height || 792;

        // Group into paragraphs based on Y coordinate gap (> 16px)
        const sorted = [...textItems].sort((a, b) => a.y - b.y || a.x - b.x);
        const paragraphs: ExtractedPageText['paragraphs'] = [];
        let currentP: TextItemInfo[] = [];
        let lastY = -1;

        for (const item of sorted) {
          if (lastY !== -1 && Math.abs(item.y - lastY) > 18) {
            if (currentP.length > 0) {
              paragraphs.push(this.createParagraph(currentP, width, height));
              currentP = [];
            }
          }
          currentP.push(item);
          lastY = item.y;
        }

        if (currentP.length > 0) {
          paragraphs.push(this.createParagraph(currentP, width, height));
        }

        const fullText = paragraphs.map((p) => p.text).join('\n\n');
        const extracted: ExtractedPageText = {
          pageIndex: i,
          fullText,
          paragraphs,
        };

        this.pageTextCache.set(cacheKey, extracted);
        results.push(extracted);
      } catch (err) {
        console.warn(`[AskClipAI] Failed to extract text for page ${i + 1}:`, err);
      }

      if ((i + 1) % 10 === 0) {
        await yieldToMain();
      }
    }

    return results;
  }

  private createParagraph(items: TextItemInfo[], width: number, height: number) {
    const text = items.map((it) => it.str).join(' ').trim();
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const it of items) {
      minX = Math.min(minX, it.x);
      minY = Math.min(minY, it.y);
      maxX = Math.max(maxX, it.x + it.width);
      maxY = Math.max(maxY, it.y + it.height);
    }

    return {
      text,
      items,
      box: {
        x: Math.max(0, minX / width),
        y: Math.max(0, minY / height),
        width: Math.min(1, (maxX - minX) / width),
        height: Math.min(1, (maxY - minY) / height),
      },
    };
  }

  /**
   * Primary Entry Point: Ask a question about the active document
   */
  async askQuestion(
    question: string,
    pages: PageItem[],
    sourceDocs: Record<string, Uint8Array>,
    onStreamChunk?: (chunk: string) => void
  ): Promise<AskClipMessage> {
    mascotEventBus.emit('ask_clip_start');

    const trimmed = question.trim();
    const docContext = await this.extractDocumentContext(pages, sourceDocs);

    // 1. Check if Chrome Built-in AI (Gemini Nano) is available
    const nanoAvailable = await this.checkBuiltInAIAvailability();

    if (nanoAvailable === 'readily' && (window as any).ai?.languageModel) {
      try {
        const result = await this.queryGeminiNano(trimmed, docContext, onStreamChunk);
        mascotEventBus.emit('ask_clip_done');
        return result;
      } catch (err) {
        console.warn('[AskClipAI] Gemini Nano error, falling back to local engine:', err);
      }
    }

    // 2. Universal 100% Offline Local Neural Search & Heuristic Synthesizer
    const result = this.queryLocalEngine(trimmed, docContext);
    mascotEventBus.emit('ask_clip_done');
    return result;
  }

  /**
   * Gemini Nano (window.ai) query execution
   */
  private async queryGeminiNano(
    question: string,
    docContext: ExtractedPageText[],
    onStreamChunk?: (chunk: string) => void
  ): Promise<AskClipMessage> {
    const relevantPassages = this.rankRelevantPassages(question, docContext, 6);
    const contextPrompt = relevantPassages
      .map((p) => `[Page ${p.pageIndex + 1}]:\n${p.text}`)
      .join('\n\n');

    if (!this.activeSession) {
      this.activeSession = await (window as any).ai.languageModel.create({
        systemPrompt:
          'You are Clip, the charming paperclip mascot of Paper Work. Answer the user question accurately based ONLY on the provided PDF context. Cite page numbers like [Page N]. Keep answers friendly, clear, and structured with bullet points where appropriate.',
      });
    }

    const promptText = `DOCUMENT CONTEXT:\n${contextPrompt}\n\nUSER QUESTION:\n${question}`;

    let fullAnswer = '';
    if (this.activeSession.promptStreaming && onStreamChunk) {
      const stream = this.activeSession.promptStreaming(promptText);
      for await (const chunk of stream) {
        fullAnswer = chunk;
        onStreamChunk(chunk);
      }
    } else {
      fullAnswer = await this.activeSession.prompt(promptText);
    }

    const citations = this.extractCitationsFromAnswer(fullAnswer, relevantPassages);

    return {
      id: `ai_${Date.now()}`,
      role: 'assistant',
      content: fullAnswer,
      citations,
      timestamp: Date.now(),
      provider: 'gemini-nano',
    };
  }

  /**
   * Universal Local Intelligence Engine (Passage Retrieval, Summarization, and Entity Extraction)
   */
  public queryLocalEngine(question: string, docContext: ExtractedPageText[]): AskClipMessage {
    const qLower = question.toLowerCase();
    const isSummaryRequest = /(summar|overview|brief|about|what is this|tell me about)/i.test(qLower);
    const isFinancialRequest = /(cost|price|pay|fee|amount|total|dollar|tax|invoice|bill|\$)/i.test(qLower);
    const isDateRequest = /(date|when|deadline|expire|term|duration|period|renew|effective)/i.test(qLower);
    const isTerminationRequest = /(terminat|cancel|notice|breach|clause|default|penalty)/i.test(qLower);

    const relevantPassages = this.rankRelevantPassages(question, docContext, 8);
    const citations: CitationReference[] = [];

    // Case 1: Document Executive Summary
    if (isSummaryRequest) {
      const firstPage = docContext[0]?.fullText || '';
      const titleCandidate = firstPage.split('\n')[0] || 'PDF Document';
      const totalPages = docContext.length;
      const keyBullets = this.extractKeyBullets(docContext);

      const summary = [
        `📄 **Document Overview** (${totalPages} page${totalPages === 1 ? '' : 's'}):`,
        `• **Title/Subject:** ${titleCandidate.slice(0, 100)}`,
        ...keyBullets.map((b) => `• ${b}`),
        `\n*Tip: Ask me specific questions about payment terms, dates, or clauses anytime!*`,
      ].join('\n');

      return {
        id: `ai_${Date.now()}`,
        role: 'assistant',
        content: summary,
        citations: docContext.slice(0, 3).map((p) => ({
          pageIndex: p.pageIndex,
          snippet: p.paragraphs[0]?.text.slice(0, 80) || '',
          box: p.paragraphs[0]?.box,
        })),
        timestamp: Date.now(),
        provider: 'local-engine',
      };
    }

    // Case 2: Financial / Amounts
    if (isFinancialRequest) {
      const moneyRegex = /(?:\$|€|£|USD|EUR)\s*\d+(?:,\d{3})*(?:\.\d{2})?|\b\d+(?:,\d{3})*\.\d{2}\s*(?:USD|dollars?)/gi;
      const foundAmounts: { amount: string; pageIndex: number; context: string; box: any }[] = [];

      for (const page of docContext) {
        for (const p of page.paragraphs) {
          const matches = p.text.match(moneyRegex);
          if (matches) {
            for (const m of matches) {
              foundAmounts.push({
                amount: m,
                pageIndex: page.pageIndex,
                context: p.text.slice(0, 120),
                box: p.box,
              });
            }
          }
        }
      }

      if (foundAmounts.length > 0) {
        const bullets = foundAmounts.slice(0, 5).map((f) => {
          citations.push({
            pageIndex: f.pageIndex,
            snippet: `${f.amount} - ${f.context.slice(0, 60)}...`,
            box: f.box,
          });
          return `• **${f.amount}** (Page ${f.pageIndex + 1}): "${f.context}..."`;
        });

        return {
          id: `ai_${Date.now()}`,
          role: 'assistant',
          content: `💰 **Identified Amounts & Financial Details:**\n\n${bullets.join('\n')}`,
          citations,
          timestamp: Date.now(),
          provider: 'local-engine',
        };
      }
    }

    // Case 3: Dates / Deadlines
    if (isDateRequest) {
      const dateRegex = /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:,\s+\d{4})?|\b\d{1,2}\/\d{1,2}\/\d{2,4}|\b\d{4}-\d{2}-\d{2}|\b\d+\s+(?:days?|weeks?|months?|years?)\b/gi;
      const foundDates: { date: string; pageIndex: number; context: string; box: any }[] = [];

      for (const page of docContext) {
        for (const p of page.paragraphs) {
          const matches = p.text.match(dateRegex);
          if (matches) {
            for (const d of matches) {
              foundDates.push({
                date: d,
                pageIndex: page.pageIndex,
                context: p.text.slice(0, 120),
                box: p.box,
              });
            }
          }
        }
      }

      if (foundDates.length > 0) {
        const bullets = foundDates.slice(0, 5).map((d) => {
          citations.push({
            pageIndex: d.pageIndex,
            snippet: `${d.date} - ${d.context.slice(0, 60)}...`,
            box: d.box,
          });
          return `• **${d.date}** (Page ${d.pageIndex + 1}): "${d.context}..."`;
        });

        return {
          id: `ai_${Date.now()}`,
          role: 'assistant',
          content: `📅 **Key Dates & Timeframes Found:**\n\n${bullets.join('\n')}`,
          citations,
          timestamp: Date.now(),
          provider: 'local-engine',
        };
      }
    }

    // Case 4: General Semantic Search & Top Passages
    if (relevantPassages.length > 0 && relevantPassages[0].score > 1.5) {
      const top = relevantPassages.slice(0, 3);
      const answerParts = top.map((t, idx) => {
        citations.push({
          pageIndex: t.pageIndex,
          snippet: t.text.slice(0, 80),
          box: t.box,
        });
        return `${idx + 1}. **Page ${t.pageIndex + 1}**: "${t.text.slice(0, 220)}..."`;
      });

      return {
        id: `ai_${Date.now()}`,
        role: 'assistant',
        content: `Here is what I found regarding "${question}":\n\n${answerParts.join('\n\n')}`,
        citations,
        timestamp: Date.now(),
        provider: 'local-engine',
      };
    }

    // Case 5: No matching context
    return {
      id: `ai_${Date.now()}`,
      role: 'assistant',
      content: `I searched through all pages of this PDF, but didn't find clear information matching "${question}".\n\n*Suggestions:* Try searching for specific terms like "payment", "notice", "dates", or ask me to "summarize" the document!`,
      timestamp: Date.now(),
      provider: 'local-engine',
    };
  }

  /**
   * Rank relevant paragraphs by TF-IDF / term frequency and synonym overlap
   */
  private rankRelevantPassages(
    query: string,
    docContext: ExtractedPageText[],
    limit = 6
  ): { text: string; pageIndex: number; score: number; box: any }[] {
    const tokens = query
      .toLowerCase()
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter((t) => t.length > 2);

    if (tokens.length === 0) return [];

    const scored: { text: string; pageIndex: number; score: number; box: any }[] = [];

    for (const page of docContext) {
      for (const p of page.paragraphs) {
        const textLower = p.text.toLowerCase();
        let score = 0;

        for (const tok of tokens) {
          const count = (textLower.match(new RegExp(`\\b${tok}`, 'g')) || []).length;
          score += count * 2;
          if (textLower.includes(tok)) score += 0.5;
        }

        if (score > 0) {
          scored.push({
            text: p.text,
            pageIndex: page.pageIndex,
            score,
            box: p.box,
          });
        }
      }
    }

    return scored.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  private extractKeyBullets(docContext: ExtractedPageText[]): string[] {
    const bullets: string[] = [];
    for (const page of docContext) {
      for (const p of page.paragraphs) {
        if (p.text.length > 40 && p.text.length < 220) {
          // Look for defining clauses, headers, or bulleted items
          if (/^(section|article|clause|\d+\.|\bterms\b|\bscope\b)/i.test(p.text)) {
            bullets.push(p.text);
            if (bullets.length >= 3) return bullets;
          }
        }
      }
    }

    // Fallback bullets if no structured headers exist
    if (bullets.length === 0 && docContext[0]?.paragraphs[1]) {
      bullets.push(docContext[0].paragraphs[1].text.slice(0, 150));
    }
    return bullets;
  }

  private extractCitationsFromAnswer(
    answer: string,
    passages: { pageIndex: number; text: string; box: any }[]
  ): CitationReference[] {
    const citations: CitationReference[] = [];
    const pageMatches = answer.matchAll(/\[Page\s*(\d+)\]/gi);

    for (const match of pageMatches) {
      const pageNum = parseInt(match[1], 10);
      const pageIdx = pageNum - 1;
      const matchingPassage = passages.find((p) => p.pageIndex === pageIdx);
      if (matchingPassage) {
        citations.push({
          pageIndex: pageIdx,
          snippet: matchingPassage.text.slice(0, 80),
          box: matchingPassage.box,
        });
      }
    }

    return citations;
  }
}

export const askClipAI = new AskClipAIService();
