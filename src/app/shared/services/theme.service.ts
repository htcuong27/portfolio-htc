import { DOCUMENT } from '@angular/common';
import { computed, inject, Injectable, Signal, signal } from '@angular/core';

export type ThemeMode = 'dark' | 'light';

const STORAGE_KEY = 'htc-theme';
const THEME_META_COLORS: Record<ThemeMode, string> = {
  dark: '#09090b',
  light: '#f5f1e8',
};

type ViewTransitionCapableDocument = Document & {
  startViewTransition?: (updateCallback: () => void) => {
    finished: Promise<void>;
  };
};

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly doc = inject(DOCUMENT);
  private readonly _theme = signal<ThemeMode>(this.resolveInitialTheme());

  readonly theme: Signal<ThemeMode> = this._theme.asReadonly();
  readonly isDark: Signal<boolean> = computed(() => this._theme() === 'dark');

  constructor() {
    this.applyToDom(this._theme());
  }

  toggleTheme(originEvent?: MouseEvent): void {
    const next: ThemeMode = this._theme() === 'dark' ? 'light' : 'dark';
    this.setTheme(next, originEvent);
  }

  setTheme(mode: ThemeMode, originEvent?: MouseEvent): void {
    const normalized: ThemeMode = mode === 'light' ? 'light' : 'dark';
    if (normalized === this._theme() && this.doc.documentElement.dataset['theme'] === normalized) {
      return;
    }

    const apply = (): void => {
      this._theme.set(normalized);
      this.applyToDom(normalized);
    };

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const vtDoc = this.doc as ViewTransitionCapableDocument;
    if (!prefersReducedMotion && typeof vtDoc.startViewTransition === 'function') {
      const root = this.doc.documentElement;
      if (originEvent && typeof originEvent.clientX === 'number' && typeof originEvent.clientY === 'number') {
        root.style.setProperty('--vt-x', `${originEvent.clientX}px`);
        root.style.setProperty('--vt-y', `${originEvent.clientY}px`);
      } else {
        root.style.setProperty('--vt-x', '50vw');
        root.style.setProperty('--vt-y', '0px');
      }

      root.classList.add('theme-transitioning');
      try {
        const transition = vtDoc.startViewTransition(() => {
          apply();
        });
        transition?.finished?.finally(() => {
          root.classList.remove('theme-transitioning');
        });
        return;
      } catch {
        root.classList.remove('theme-transitioning');
      }
    }

    apply();
  }

  private resolveInitialTheme(): ThemeMode {
    const attr = this.doc?.documentElement?.dataset?.['theme'];
    if (attr === 'light' || attr === 'dark') {
      return attr;
    }

    try {
      const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (stored === 'light' || stored === 'dark') {
        return stored;
      }
    } catch {
      // Ignore storage access errors in restricted environments
    }

    return 'dark';
  }

  private applyToDom(mode: ThemeMode): void {
    const root = this.doc?.documentElement;
    if (root) {
      root.dataset['theme'] = mode;
      root.style.colorScheme = mode;
    }

    const metaTheme = this.doc?.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', THEME_META_COLORS[mode]);
    }

    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, mode);
      }
    } catch {
      // Ignore storage access errors in restricted environments
    }
  }
}
