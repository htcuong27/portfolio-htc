import { ExperienceItem, Project } from '../../shared/models/portfolio.model';

export interface TechFilterPill {
  readonly label: string;
  readonly key: string;
  readonly count: number;
}

const CANONICAL_LABELS: Record<string, string> = {
  angular: 'Angular',
  typescript: 'TypeScript',
  javascript: 'JavaScript',
  rxjs: 'RxJS',
  '.net': '.NET',
  'asp.net': 'ASP.NET',
  'sql server': 'SQL Server',
  sql: 'SQL',
  reactjs: 'ReactJS',
  tailwind: 'Tailwind',
  'model-viewer': 'Model-Viewer',
  nebular: 'Nebular',
  jasmine: 'Jasmine',
  ngrx: 'NgRx',
  redux: 'Redux',
  jest: 'Jest',
  grapejs: 'GrapeJS',
  pug: 'Pug',
  css: 'CSS',
  'ci/cd': 'CI/CD',
  docker: 'Docker',
  git: 'Git',
  claude: 'Claude',
};

const TECH_EQUIVALENCE: Record<string, readonly string[]> = {
  '.net': ['.net', 'asp.net'],
  'asp.net': ['.net', 'asp.net'],
  'sql server': ['sql server', 'sql'],
  sql: ['sql server', 'sql'],
};

const PRIORITY_SINGLETON_TECHS = new Set([
  'reactjs',
  'model-viewer',
  'ngrx',
  'redux',
  'jest',
  'grapejs',
]);

export function canonicalTechLabel(raw: string): string {
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();
  return CANONICAL_LABELS[lower] ?? trimmed;
}

export function normalizeTechKey(raw: string): string {
  return raw.trim().toLowerCase();
}

export function techMatches(projectTech: string, filterTech: string): boolean {
  const a = normalizeTechKey(projectTech);
  const b = normalizeTechKey(filterTech);
  if (!a || !b) {
    return false;
  }
  if (a === b) {
    return true;
  }
  const equivalents = TECH_EQUIVALENCE[b];
  return equivalents ? equivalents.includes(a) : false;
}

export function projectUsesTech(project: Project, filterTech: string): boolean {
  return project.techs.some((tech) => techMatches(tech, filterTech));
}

export function projectMatchesQuery(
  project: Project,
  company: string,
  position: string,
  rawQuery: string,
): boolean {
  const query = rawQuery.trim().toLowerCase();
  if (!query) {
    return true;
  }

  if (
    project.title.toLowerCase().includes(query) ||
    (project.domain && project.domain.toLowerCase().includes(query)) ||
    (project.summary && project.summary.toLowerCase().includes(query)) ||
    company.toLowerCase().includes(query) ||
    position.toLowerCase().includes(query)
  ) {
    return true;
  }

  if (project.techs.some((t) => t.toLowerCase().includes(query) || canonicalTechLabel(t).toLowerCase().includes(query))) {
    return true;
  }

  if (project.responsibilities.some((r) => r.toLowerCase().includes(query))) {
    return true;
  }

  return project.achievements.some((a) => a.toLowerCase().includes(query));
}

export function slugifyProjectId(company: string, title: string): string {
  const slug = `${company}-${title}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `project-${slug}`;
}

export function countProjectsForSkill(
  experiences: readonly ExperienceItem[],
  skill: string,
): number {
  let count = 0;
  for (const exp of experiences) {
    for (const project of exp.projects) {
      if (projectUsesTech(project, skill)) {
        count++;
      }
    }
  }
  return count;
}

export function deriveTopTechPills(
  experiences: readonly ExperienceItem[],
  activeTech: string,
  maxPills = 11,
): TechFilterPill[] {
  const counts = new Map<string, { label: string; count: number }>();

  for (const exp of experiences) {
    for (const project of exp.projects) {
      const seenInProject = new Set<string>();
      for (const rawTech of project.techs) {
        const label = canonicalTechLabel(rawTech);
        const key = normalizeTechKey(label);
        if (seenInProject.has(key)) {
          continue;
        }
        seenInProject.add(key);
        const existing = counts.get(key);
        if (existing) {
          existing.count += 1;
        } else {
          counts.set(key, { label, count: 1 });
        }
      }
    }
  }

  const allSorted: TechFilterPill[] = Array.from(counts.entries())
    .map(([key, val]) => ({ key, label: val.label, count: val.count }))
    .sort((a, b) => {
      if (b.count !== a.count) {
        return b.count - a.count;
      }
      const aPrio = PRIORITY_SINGLETON_TECHS.has(a.key) ? 1 : 0;
      const bPrio = PRIORITY_SINGLETON_TECHS.has(b.key) ? 1 : 0;
      if (bPrio !== aPrio) {
        return bPrio - aPrio;
      }
      return a.label.localeCompare(b.label);
    });

  const top = allSorted.slice(0, maxPills);
  const trimmedActive = activeTech.trim();

  if (trimmedActive && !top.some((pill) => techMatches(pill.label, trimmedActive))) {
    const matchingFromAll = allSorted.find((pill) => techMatches(pill.label, trimmedActive));
    if (matchingFromAll) {
      top.push(matchingFromAll);
    } else {
      top.push({
        label: canonicalTechLabel(trimmedActive),
        key: normalizeTechKey(trimmedActive),
        count: countProjectsForSkill(experiences, trimmedActive),
      });
    }
  }

  return top;
}
