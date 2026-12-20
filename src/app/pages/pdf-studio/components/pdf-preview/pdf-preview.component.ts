import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  getAccentOption,
  ResumePdfDocument,
} from '../../../../shared/models/resume-pdf.model';

@Component({
  selector: 'app-pdf-preview',
  standalone: true,
  templateUrl: './pdf-preview.component.html',
  styleUrl: './pdf-preview.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdfPreviewComponent {
  readonly doc = input.required<ResumePdfDocument>();

  protected readonly accentHex = computed(
    () => getAccentOption(this.doc().accent).hex,
  );

  protected readonly contactItems = computed(() => {
    const header = this.doc().header;
    const list: string[] = [];
    if (header.email.trim()) list.push(header.email.trim());
    if (header.phone.trim()) list.push(header.phone.trim());
    if (header.location.trim()) list.push(header.location.trim());
    if (header.linkedin.trim()) {
      list.push(
        header.linkedin
          .trim()
          .replace(/^https?:\/\/(www\.)?/, '')
          .replace(/\/$/, ''),
      );
    }
    if (header.website.trim()) {
      list.push(
        header.website
          .trim()
          .replace(/^https?:\/\/(www\.)?/, '')
          .replace(/\/$/, ''),
      );
    }
    return list;
  });

  protected readonly visibleExperiences = computed(() =>
    this.doc()
      .experiences.filter((exp) => exp.included)
      .map((exp) => ({
        ...exp,
        projects: exp.projects.filter((proj) => proj.included),
      })),
  );

  protected readonly visibleEducations = computed(() =>
    this.doc().showEducation
      ? this.doc().educations.filter((edu) => edu.included)
      : [],
  );

  protected readonly languageLine = computed(() =>
    this.doc()
      .languages.filter((lang) => lang.name.trim())
      .map((lang) => (lang.level.trim() ? `${lang.name} (${lang.level})` : lang.name))
      .join(' · '),
  );
}
