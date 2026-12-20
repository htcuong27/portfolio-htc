import { Portfolio } from './portfolio.model';

export type ResumePdfAccent = 'terracotta' | 'obsidian' | 'cobalt' | 'emerald';
export type ResumePdfDensity = 'comfortable' | 'compact';

export interface ResumePdfAccentOption {
  id: ResumePdfAccent;
  label: string;
  hex: string;
  rgb: readonly [number, number, number];
}

export const RESUME_PDF_ACCENTS: readonly ResumePdfAccentOption[] = [
  { id: 'terracotta', label: 'Terracotta', hex: '#b82e11', rgb: [184, 46, 17] },
  { id: 'obsidian', label: 'Obsidian', hex: '#18181b', rgb: [24, 24, 27] },
  { id: 'cobalt', label: 'Cobalt', hex: '#1d4ed8', rgb: [29, 78, 216] },
  { id: 'emerald', label: 'Emerald', hex: '#047857', rgb: [4, 120, 87] },
];

export interface ResumePdfHeader {
  name: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  website: string;
}

export interface ResumePdfProject {
  id: string;
  included: boolean;
  title: string;
  domain: string;
  summary: string;
  techs: string[];
  highlights: string[];
}

export interface ResumePdfExperience {
  id: string;
  included: boolean;
  company: string;
  position: string;
  period: string;
  projects: ResumePdfProject[];
}

export interface ResumePdfEducation {
  id: string;
  included: boolean;
  title: string;
  institution: string;
  period: string;
  description: string;
}

export interface ResumePdfLanguage {
  name: string;
  level: string;
}

export interface ResumePdfDocument {
  version: 1;
  fileName: string;
  accent: ResumePdfAccent;
  density: ResumePdfDensity;
  showSummary: boolean;
  showTechStack: boolean;
  showSoftSkills: boolean;
  showLanguages: boolean;
  showEducation: boolean;
  header: ResumePdfHeader;
  summary: string;
  experiences: ResumePdfExperience[];
  coreSkills: string[];
  softSkills: string[];
  educations: ResumePdfEducation[];
  languages: ResumePdfLanguage[];
}

export function getAccentOption(accent: ResumePdfAccent): ResumePdfAccentOption {
  return (
    RESUME_PDF_ACCENTS.find((item) => item.id === accent) ??
    RESUME_PDF_ACCENTS[0]
  );
}

export function normalizePdfFileName(rawName: string, fallbackName = 'Resume'): string {
  const trimmed = rawName.trim();
  const base = trimmed || `${fallbackName.replace(/\s+/g, '-')}-Resume`;
  const sanitized = base
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  const clean = sanitized || 'Resume';
  return clean.toLowerCase().endsWith('.pdf') ? clean : `${clean}.pdf`;
}

export function buildDefaultResumePdf(portfolio: Portfolio): ResumePdfDocument {
  const info = portfolio.personalInfo;
  const linkedIn =
    info.socialLinks.find((link) =>
      link.platform.toLowerCase().includes('linkedin'),
    )?.url ?? '';

  const defaultBaseName = (info.name || 'Cuong Tan Huynh').replace(/\s+/g, '-');

  const experiences: ResumePdfExperience[] = (portfolio.experiences ?? []).map(
    (exp, expIdx) => ({
      id: `exp-${expIdx}-${slugKey(exp.company)}`,
      included: true,
      company: exp.company,
      position: exp.position,
      period: exp.period,
      projects: (exp.projects ?? []).map((proj, projIdx) => {
        const responsibilities = (proj.responsibilities ?? [])
          .map((item) => item.trim())
          .filter(Boolean);
        const achievements = (proj.achievements ?? [])
          .map((item) => item.trim())
          .filter(Boolean);
        const highlights =
          responsibilities.length >= 2
            ? responsibilities
            : [...responsibilities, ...achievements];

        return {
          id: `proj-${expIdx}-${projIdx}-${slugKey(proj.title)}`,
          included: true,
          title: proj.title,
          domain: proj.domain ?? '',
          summary: proj.summary ?? '',
          techs: [...(proj.techs ?? [])],
          highlights,
        };
      }),
    }),
  );

  const educations: ResumePdfEducation[] = (portfolio.educations ?? []).map(
    (edu, idx) => ({
      id: `edu-${idx}-${slugKey(edu.title)}`,
      included: true,
      title: edu.title,
      institution: edu.institution ?? '',
      period: edu.period,
      description: edu.description ?? '',
    }),
  );

  return {
    version: 1,
    fileName: `${defaultBaseName}-Resume.pdf`,
    accent: 'terracotta',
    density: 'comfortable',
    showSummary: true,
    showTechStack: true,
    showSoftSkills: true,
    showLanguages: true,
    showEducation: true,
    header: {
      name: info.name ?? '',
      title: info.title ?? '',
      email: info.email ?? '',
      phone: info.phone ?? '',
      location: info.location ?? '',
      linkedin: linkedIn,
      website: '',
    },
    summary: portfolio.summary ?? '',
    experiences,
    coreSkills: [...(portfolio.skills?.core ?? [])],
    softSkills: [...(portfolio.skills?.soft ?? [])],
    educations,
    languages: (portfolio.languages ?? []).map((lang) => ({
      name: lang.name,
      level: lang.level,
    })),
  };
}

function slugKey(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function mergeResumePdfIntoPortfolio(
  base: Portfolio,
  doc: ResumePdfDocument,
): Portfolio {
  const existingSocials = base.personalInfo.socialLinks ?? [];
  const otherSocials = existingSocials.filter(
    (link) => !link.platform.toLowerCase().includes('linkedin'),
  );
  const socialLinks = doc.header.linkedin.trim()
    ? [
        {
          platform: 'LinkedIn',
          url: doc.header.linkedin.trim(),
          icon: 'linkedin',
        },
        ...otherSocials,
      ]
    : otherSocials;

  const existingProjectMap = new Map<
    string,
    { featured?: boolean; achievements: string[] }
  >();
  for (const exp of base.experiences ?? []) {
    for (const proj of exp.projects ?? []) {
      existingProjectMap.set(
        `${exp.company.toLowerCase()}::${proj.title.toLowerCase()}`,
        {
          featured: proj.featured,
          achievements: proj.achievements ?? [],
        },
      );
    }
  }

  return {
    ...base,
    personalInfo: {
      ...base.personalInfo,
      name: doc.header.name.trim(),
      title: doc.header.title.trim(),
      email: doc.header.email.trim(),
      phone: doc.header.phone.trim(),
      location: doc.header.location.trim(),
      socialLinks,
    },
    summary: doc.summary.trim(),
    educations: doc.educations
      .filter((edu) => edu.included && (edu.title.trim() || edu.institution.trim()))
      .map((edu) => ({
        title: edu.title.trim(),
        institution: edu.institution.trim(),
        period: edu.period.trim(),
        description: edu.description.trim() || edu.title.trim(),
      })),
    experiences: doc.experiences
      .filter((exp) => exp.included && exp.company.trim())
      .map((exp) => ({
        company: exp.company.trim(),
        period: exp.period.trim(),
        position: exp.position.trim(),
        projects: exp.projects
          .filter((proj) => proj.included && proj.title.trim())
          .map((proj) => {
            const existing = existingProjectMap.get(
              `${exp.company.trim().toLowerCase()}::${proj.title.trim().toLowerCase()}`,
            );
            const cleanedHighlights = proj.highlights
              .map((line) => line.trim())
              .filter(Boolean);
            return {
              title: proj.title.trim(),
              domain: proj.domain.trim(),
              summary: proj.summary.trim(),
              ...(existing?.featured ? { featured: true } : {}),
              responsibilities: cleanedHighlights,
              techs: proj.techs.map((t) => t.trim()).filter(Boolean),
              achievements:
                existing && existing.achievements.length > 0
                  ? existing.achievements
                  : cleanedHighlights.slice(0, 2),
            };
          }),
      })),
    skills: {
      core: doc.coreSkills.map((s) => s.trim()).filter(Boolean),
      soft: doc.softSkills.map((s) => s.trim()).filter(Boolean),
    },
    languages: doc.languages
      .filter((lang) => lang.name.trim())
      .map((lang) => ({
        name: lang.name.trim(),
        level: lang.level.trim(),
      })),
  };
}
