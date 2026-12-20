import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';
import {
  EducationItem,
  ExperienceItem,
  Language,
  PersonalInfo,
  Portfolio,
  Service,
  Skill,
  Testimonial,
} from '../models/portfolio.model';

const EMPTY_PORTFOLIO: Portfolio = {
  personalInfo: {
    name: '',
    title: '',
    avatar: '',
    phone: '',
    email: '',
    birthday: '',
    location: '',
    socialLinks: [],
  },
  summary: '',
  services: [],
  testimonials: [],
  educations: [],
  experiences: [],
  skills: {
    core: [],
    soft: [],
  },
  languages: [],
  blogPosts: [],
};

const PORTFOLIO_OVERRIDE_KEY = 'htc-portfolio-override-v1';

@Injectable({
  providedIn: 'root',
})
export class DataService {
  private readonly http = inject(HttpClient);
  private readonly _data = signal<Portfolio>(EMPTY_PORTFOLIO);
  private dataRequest$: Observable<Portfolio> | null = null;
  private baseData: Portfolio = EMPTY_PORTFOLIO;

  readonly data = this._data.asReadonly();

  loadData(): Observable<Portfolio> {
    if (!this.dataRequest$) {
      this.dataRequest$ = this.http.get<Portfolio>('data.json').pipe(
        tap((portfolio) => {
          this.baseData = portfolio;
          const override = this.readOverride();
          this._data.set(override ?? portfolio);
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    }
    return this.dataRequest$;
  }

  getPersonalInfo(): PersonalInfo {
    return this._data().personalInfo;
  }

  getServices(): Service[] {
    return this._data().services;
  }

  getTestimonials(): Testimonial[] {
    return this._data().testimonials;
  }

  getSummary(): string {
    return this._data().summary;
  }

  getEducation(): EducationItem[] {
    return this._data().educations;
  }

  getExperience(): ExperienceItem[] {
    return this._data().experiences;
  }

  getSkills(): Skill {
    return this._data().skills;
  }

  getLanguages(): Language[] {
    return this._data().languages;
  }

  updateData(next: Portfolio): void {
    this._data.set(next);
    try {
      localStorage.setItem(PORTFOLIO_OVERRIDE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota or privacy mode storage errors.
    }
  }

  resetToBaseData(): void {
    try {
      localStorage.removeItem(PORTFOLIO_OVERRIDE_KEY);
    } catch {
      // Ignore storage errors.
    }
    this._data.set(this.baseData);
  }

  private readOverride(): Portfolio | null {
    try {
      const raw = localStorage.getItem(PORTFOLIO_OVERRIDE_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as Partial<Portfolio>;
      if (
        parsed &&
        parsed.personalInfo &&
        Array.isArray(parsed.experiences) &&
        Array.isArray(parsed.educations) &&
        parsed.skills &&
        Array.isArray(parsed.languages)
      ) {
        return parsed as Portfolio;
      }
      return null;
    } catch {
      return null;
    }
  }
}
