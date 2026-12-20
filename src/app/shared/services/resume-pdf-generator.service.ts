import { inject, Injectable, signal } from '@angular/core';
import {
  getAccentOption,
  normalizePdfFileName,
  ResumePdfDocument,
} from '../models/resume-pdf.model';
import { ResumePdfConfigService } from './resume-pdf-config.service';

interface DensityMetrics {
  marginX: number;
  marginTop: number;
  marginBottom: number;
  nameSize: number;
  titleSize: number;
  sectionSize: number;
  headingSize: number;
  bodySize: number;
  metaSize: number;
  lineHeight: number;
  sectionGap: number;
  blockGap: number;
  bulletGap: number;
}

const METRICS_MAP: Record<ResumePdfDocument['density'], DensityMetrics> = {
  comfortable: {
    marginX: 16,
    marginTop: 15,
    marginBottom: 15,
    nameSize: 20,
    titleSize: 11,
    sectionSize: 9.5,
    headingSize: 10.5,
    bodySize: 9.2,
    metaSize: 8.5,
    lineHeight: 4.3,
    sectionGap: 6.5,
    blockGap: 4.2,
    bulletGap: 1.5,
  },
  compact: {
    marginX: 14,
    marginTop: 12,
    marginBottom: 12,
    nameSize: 18,
    titleSize: 10,
    sectionSize: 9,
    headingSize: 9.8,
    bodySize: 8.6,
    metaSize: 8,
    lineHeight: 3.85,
    sectionGap: 4.8,
    blockGap: 3.1,
    bulletGap: 1.1,
  },
};

const INK_STRONG: readonly [number, number, number] = [21, 20, 18];
const INK_BODY: readonly [number, number, number] = [44, 42, 38];
const INK_MUTED: readonly [number, number, number] = [104, 99, 92];
const RULE_SUBTLE: readonly [number, number, number] = [216, 210, 200];

@Injectable({
  providedIn: 'root',
})
export class ResumePdfGeneratorService {
  private readonly configService = inject(ResumePdfConfigService);
  readonly isGenerating = signal(false);

  async downloadCurrentResume(): Promise<void> {
    await this.downloadResume(this.configService.document());
  }

  async downloadResume(resumeDoc: ResumePdfDocument): Promise<void> {
    if (this.isGenerating()) {
      return;
    }

    this.isGenerating.set(true);
    try {
      const pdf = await this.buildPdfInstance(resumeDoc);
      const ownerName = resumeDoc.header.name.trim() || 'Resume';
      const fileName = normalizePdfFileName(resumeDoc.fileName, ownerName);
      pdf.save(fileName);
    } finally {
      this.isGenerating.set(false);
    }
  }

  async createResumePdfBlobUrl(resumeDoc: ResumePdfDocument): Promise<string> {
    this.isGenerating.set(true);
    try {
      const pdf = await this.buildPdfInstance(resumeDoc);
      const blob = pdf.output('blob');
      return URL.createObjectURL(blob);
    } finally {
      this.isGenerating.set(false);
    }
  }

  private async buildPdfInstance(
    resumeDoc: ResumePdfDocument,
  ): Promise<import('jspdf').jsPDF> {
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

      const metrics = METRICS_MAP[resumeDoc.density] ?? METRICS_MAP.comfortable;
      const accent = getAccentOption(resumeDoc.accent);
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const contentWidth = pageWidth - metrics.marginX * 2;
      const maxY = pageHeight - metrics.marginBottom;

      let y = metrics.marginTop;

      const ensureSpace = (neededMm: number): void => {
        if (y + neededMm > maxY) {
          pdf.addPage();
          y = metrics.marginTop;
        }
      };

      const drawSectionHeader = (label: string): void => {
        ensureSpace(14);
        y += metrics.sectionGap;
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(metrics.sectionSize);
        pdf.setTextColor(...accent.rgb);
        pdf.text(label.toUpperCase(), metrics.marginX, y);
        y += 1.8;
        pdf.setDrawColor(...RULE_SUBTLE);
        pdf.setLineWidth(0.3);
        pdf.line(metrics.marginX, y, pageWidth - metrics.marginX, y);
        y += 4.2;
      };

      // Top accent bar
      pdf.setFillColor(...accent.rgb);
      pdf.rect(0, 0, pageWidth, 2.2, 'F');

      // Header: Name & Title
      const ownerName = resumeDoc.header.name.trim() || 'Resume';
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(metrics.nameSize);
      pdf.setTextColor(...INK_STRONG);
      pdf.text(ownerName, metrics.marginX, y + 4);
      y += metrics.nameSize * 0.36 + 2.8;

      if (resumeDoc.header.title.trim()) {
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(metrics.titleSize);
        pdf.setTextColor(...accent.rgb);
        pdf.text(resumeDoc.header.title.trim(), metrics.marginX, y);
        y += 5;
      }

      // Header: Contact row
      const contactParts: { text: string; url?: string }[] = [];
      if (resumeDoc.header.email.trim()) {
        contactParts.push({
          text: resumeDoc.header.email.trim(),
          url: `mailto:${resumeDoc.header.email.trim()}`,
        });
      }
      if (resumeDoc.header.phone.trim()) {
        contactParts.push({
          text: resumeDoc.header.phone.trim(),
          url: `tel:${resumeDoc.header.phone.trim()}`,
        });
      }
      if (resumeDoc.header.location.trim()) {
        contactParts.push({ text: resumeDoc.header.location.trim() });
      }
      if (resumeDoc.header.linkedin.trim()) {
        const cleanLinkedIn = resumeDoc.header.linkedin
          .trim()
          .replace(/^https?:\/\/(www\.)?/, '')
          .replace(/\/$/, '');
        contactParts.push({
          text: cleanLinkedIn,
          url: normalizeUrl(resumeDoc.header.linkedin.trim()),
        });
      }
      if (resumeDoc.header.website.trim()) {
        const cleanSite = resumeDoc.header.website
          .trim()
          .replace(/^https?:\/\/(www\.)?/, '')
          .replace(/\/$/, '');
        contactParts.push({
          text: cleanSite,
          url: normalizeUrl(resumeDoc.header.website.trim()),
        });
      }

      if (contactParts.length > 0) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(metrics.metaSize);
        pdf.setTextColor(...INK_MUTED);

        let cursorX = metrics.marginX;
        const sep = '  |  ';
        const sepWidth = pdf.getTextWidth(sep);

        for (let i = 0; i < contactParts.length; i++) {
          const item = contactParts[i];
          const textWidth = pdf.getTextWidth(item.text);

          if (cursorX > metrics.marginX && cursorX + sepWidth + textWidth > pageWidth - metrics.marginX) {
            y += metrics.lineHeight;
            cursorX = metrics.marginX;
          } else if (cursorX > metrics.marginX) {
            pdf.setTextColor(...RULE_SUBTLE);
            pdf.text(sep, cursorX, y);
            cursorX += sepWidth;
            pdf.setTextColor(...INK_MUTED);
          }

          if (item.url) {
            pdf.textWithLink(item.text, cursorX, y, { url: item.url });
          } else {
            pdf.text(item.text, cursorX, y);
          }
          cursorX += textWidth;
        }
        y += 3;
      }

      // Summary
      if (resumeDoc.showSummary && resumeDoc.summary.trim()) {
        drawSectionHeader('Professional Summary');
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(metrics.bodySize);
        pdf.setTextColor(...INK_BODY);

        const summaryLines = pdf.splitTextToSize(
          resumeDoc.summary.trim(),
          contentWidth,
        ) as string[];
        for (const line of summaryLines) {
          ensureSpace(metrics.lineHeight);
          pdf.text(line, metrics.marginX, y);
          y += metrics.lineHeight;
        }
      }

      // Experience
      const includedExperiences = resumeDoc.experiences.filter((exp) => exp.included);
      if (includedExperiences.length > 0) {
        drawSectionHeader('Work Experience');

        for (let expIndex = 0; expIndex < includedExperiences.length; expIndex++) {
          const exp = includedExperiences[expIndex];
          ensureSpace(16);

          // Company & Period
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(metrics.headingSize);
          pdf.setTextColor(...INK_STRONG);
          pdf.text(exp.company.trim(), metrics.marginX, y);

          if (exp.period.trim()) {
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(metrics.metaSize);
            pdf.setTextColor(...INK_MUTED);
            pdf.text(exp.period.trim(), pageWidth - metrics.marginX, y, {
              align: 'right',
            });
          }
          y += metrics.lineHeight;

          if (exp.position.trim()) {
            pdf.setFont('helvetica', 'italic');
            pdf.setFontSize(metrics.bodySize);
            pdf.setTextColor(...accent.rgb);
            pdf.text(exp.position.trim(), metrics.marginX, y);
            y += metrics.lineHeight + 0.8;
          }

          // Projects under company
          const includedProjects = exp.projects.filter((proj) => proj.included);
          for (const proj of includedProjects) {
            ensureSpace(12);

            // Project Title + Domain
            const titleText = proj.title.trim();
            const domainText = proj.domain.trim() ? ` — ${proj.domain.trim()}` : '';

            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(metrics.bodySize + 0.3);
            pdf.setTextColor(...INK_STRONG);
            pdf.text(titleText, metrics.marginX, y);

            if (domainText) {
              const titleWidth = pdf.getTextWidth(titleText);
              pdf.setFont('helvetica', 'normal');
              pdf.setFontSize(metrics.metaSize);
              pdf.setTextColor(...INK_MUTED);
              pdf.text(domainText, metrics.marginX + titleWidth, y);
            }
            y += metrics.lineHeight;

            // Project summary
            if (proj.summary.trim()) {
              pdf.setFont('helvetica', 'normal');
              pdf.setFontSize(metrics.bodySize);
              pdf.setTextColor(...INK_BODY);
              const projSummaryLines = pdf.splitTextToSize(
                proj.summary.trim(),
                contentWidth,
              ) as string[];
              for (const line of projSummaryLines) {
                ensureSpace(metrics.lineHeight);
                pdf.text(line, metrics.marginX, y);
                y += metrics.lineHeight;
              }
            }

            // Bullet highlights
            const cleanHighlights = proj.highlights
              .map((h) => h.trim())
              .filter(Boolean);

            for (const bullet of cleanHighlights) {
              pdf.setFont('helvetica', 'normal');
              pdf.setFontSize(metrics.bodySize);
              pdf.setTextColor(...INK_BODY);

              const bulletIndent = 4;
              const wrapped = pdf.splitTextToSize(
                bullet,
                contentWidth - bulletIndent,
              ) as string[];

              ensureSpace(wrapped.length * metrics.lineHeight);
              pdf.setFillColor(...accent.rgb);
              pdf.circle(metrics.marginX + 1.3, y - 1.1, 0.55, 'F');

              for (const line of wrapped) {
                pdf.text(line, metrics.marginX + bulletIndent, y);
                y += metrics.lineHeight;
              }
              y += metrics.bulletGap * 0.4;
            }

            // Tech stack line
            if (resumeDoc.showTechStack && proj.techs.length > 0) {
              const techLine = `Tech Stack: ${proj.techs.join(', ')}`;
              pdf.setFont('helvetica', 'italic');
              pdf.setFontSize(metrics.metaSize);
              pdf.setTextColor(...INK_MUTED);
              const techLines = pdf.splitTextToSize(
                techLine,
                contentWidth,
              ) as string[];
              for (const line of techLines) {
                ensureSpace(metrics.lineHeight);
                pdf.text(line, metrics.marginX, y);
                y += metrics.lineHeight - 0.3;
              }
            }

            y += metrics.blockGap * 0.65;
          }

          if (expIndex < includedExperiences.length - 1) {
            y += metrics.blockGap * 0.5;
          }
        }
      }

      // Skills
      const hasCore = resumeDoc.coreSkills.length > 0;
      const hasSoft = resumeDoc.showSoftSkills && resumeDoc.softSkills.length > 0;
      if (hasCore || hasSoft) {
        drawSectionHeader('Skills');

        if (hasCore) {
          y = drawLabeledLine(
            pdf,
            'Core Technologies: ',
            resumeDoc.coreSkills.join(' · '),
            metrics,
            y,
            contentWidth,
            ensureSpace,
          );
          y += 1.4;
        }

        if (hasSoft) {
          y = drawLabeledLine(
            pdf,
            'Soft Skills: ',
            resumeDoc.softSkills.join(' · '),
            metrics,
            y,
            contentWidth,
            ensureSpace,
          );
        }
      }

      // Education
      const includedEducations = resumeDoc.showEducation
        ? resumeDoc.educations.filter((edu) => edu.included)
        : [];
      if (includedEducations.length > 0) {
        drawSectionHeader('Education');

        for (const edu of includedEducations) {
          ensureSpace(12);
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(metrics.headingSize);
          pdf.setTextColor(...INK_STRONG);
          pdf.text(edu.title.trim(), metrics.marginX, y);

          if (edu.period.trim()) {
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(metrics.metaSize);
            pdf.setTextColor(...INK_MUTED);
            pdf.text(edu.period.trim(), pageWidth - metrics.marginX, y, {
              align: 'right',
            });
          }
          y += metrics.lineHeight;

          if (edu.institution.trim()) {
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(metrics.bodySize);
            pdf.setTextColor(...INK_BODY);
            pdf.text(edu.institution.trim(), metrics.marginX, y);
            y += metrics.lineHeight;
          }

          if (
            edu.description.trim() &&
            edu.description.trim().toLowerCase() !== edu.title.trim().toLowerCase()
          ) {
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(metrics.metaSize);
            pdf.setTextColor(...INK_MUTED);
            const descLines = pdf.splitTextToSize(
              edu.description.trim(),
              contentWidth,
            ) as string[];
            for (const line of descLines) {
              ensureSpace(metrics.lineHeight);
              pdf.text(line, metrics.marginX, y);
              y += metrics.lineHeight;
            }
          }
          y += 2;
        }
      }

      // Languages
      if (resumeDoc.showLanguages && resumeDoc.languages.length > 0) {
        drawSectionHeader('Languages');
        const langSummary = resumeDoc.languages
          .map((lang) => `${lang.name} (${lang.level})`)
          .join('   ·   ');
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(metrics.bodySize);
        pdf.setTextColor(...INK_BODY);
        ensureSpace(metrics.lineHeight);
        pdf.text(langSummary, metrics.marginX, y);
        y += metrics.lineHeight;
      }

      // Page numbers footer (only if > 1 page)
      const totalPages = pdf.getNumberOfPages();
      if (totalPages > 1) {
        for (let page = 1; page <= totalPages; page++) {
          pdf.setPage(page);
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7.8);
          pdf.setTextColor(...INK_MUTED);
          pdf.text(ownerName, metrics.marginX, pageHeight - 7);
          pdf.text(
            `Page ${page} of ${totalPages}`,
            pageWidth - metrics.marginX,
            pageHeight - 7,
            { align: 'right' },
          );
        }
      }

      pdf.setProperties({
        title: `${ownerName} — Resume`,
        author: ownerName,
        subject: resumeDoc.header.title || 'Software Developer Resume',
      });

      return pdf;
  }
}

function drawLabeledLine(
  pdf: import('jspdf').jsPDF,
  label: string,
  value: string,
  metrics: DensityMetrics,
  startY: number,
  contentWidth: number,
  ensureSpace: (neededMm: number) => void,
): number {
  let y = startY;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(metrics.bodySize);
  pdf.setTextColor(...INK_STRONG);
  const labelWidth = pdf.getTextWidth(label);

  pdf.setFont('helvetica', 'normal');
  const firstLineMax = Math.max(30, contentWidth - labelWidth);
  const fullTextLines = pdf.splitTextToSize(value, contentWidth) as string[];

  if (fullTextLines.length === 1 && pdf.getTextWidth(value) <= firstLineMax) {
    ensureSpace(metrics.lineHeight);
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(...INK_STRONG);
    pdf.text(label, metrics.marginX, y);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(...INK_BODY);
    pdf.text(value, metrics.marginX + labelWidth, y);
    return y + metrics.lineHeight;
  }

  ensureSpace(metrics.lineHeight * 2);
  pdf.setFont('helvetica', 'bold');
  pdf.setTextColor(...INK_STRONG);
  pdf.text(label.trim(), metrics.marginX, y);
  y += metrics.lineHeight;

  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(...INK_BODY);
  for (const line of fullTextLines) {
    ensureSpace(metrics.lineHeight);
    pdf.text(line, metrics.marginX, y);
    y += metrics.lineHeight;
  }
  return y;
}

function normalizeUrl(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}
