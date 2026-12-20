import { computed, inject, Injectable, signal } from '@angular/core';
import {
  buildDefaultResumePdf,
  ResumePdfDocument,
} from '../models/resume-pdf.model';
import { DataService } from './data.service';

const STORAGE_KEY = 'htc-resume-pdf-config-v1';

@Injectable({
  providedIn: 'root',
})
export class ResumePdfConfigService {
  private readonly dataService = inject(DataService);
  private readonly customDoc = signal<ResumePdfDocument | null>(
    this.readStoredConfig(),
  );

  readonly defaultDocument = computed<ResumePdfDocument>(() =>
    buildDefaultResumePdf(this.dataService.data()),
  );

  readonly document = computed<ResumePdfDocument>(
    () => this.customDoc() ?? this.defaultDocument(),
  );

  readonly isCustomized = computed<boolean>(() => this.customDoc() !== null);

  updateDocument(
    updater: (current: ResumePdfDocument) => ResumePdfDocument,
  ): void {
    const next = updater(structuredClone(this.document()));
    this.customDoc.set(next);
    this.persistConfig(next);
  }

  replaceDocument(next: ResumePdfDocument): void {
    const cloned = structuredClone(next);
    this.customDoc.set(cloned);
    this.persistConfig(cloned);
  }

  resetToPortfolioData(): void {
    this.customDoc.set(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage failures in restricted browser contexts.
    }
  }

  exportConfigJson(): string {
    return JSON.stringify(this.document(), null, 2);
  }

  importConfigJson(rawJson: string): { ok: true } | { ok: false; error: string } {
    try {
      const parsed = JSON.parse(rawJson) as unknown;
      if (!isValidResumePdfDocument(parsed)) {
        return {
          ok: false,
          error: 'Invalid resume PDF configuration format.',
        };
      }
      this.replaceDocument(parsed);
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Could not parse JSON. Please verify the file contents.',
      };
    }
  }

  private readStoredConfig(): ResumePdfDocument | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as unknown;
      return isValidResumePdfDocument(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  private persistConfig(doc: ResumePdfDocument): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
    } catch {
      // Ignore quota or privacy mode storage errors.
    }
  }
}

function isValidResumePdfDocument(value: unknown): value is ResumePdfDocument {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<ResumePdfDocument>;
  return (
    candidate.version === 1 &&
    typeof candidate.fileName === 'string' &&
    typeof candidate.summary === 'string' &&
    Boolean(candidate.header && typeof candidate.header.name === 'string') &&
    Array.isArray(candidate.experiences) &&
    Array.isArray(candidate.coreSkills) &&
    Array.isArray(candidate.softSkills) &&
    Array.isArray(candidate.educations) &&
    Array.isArray(candidate.languages)
  );
}
