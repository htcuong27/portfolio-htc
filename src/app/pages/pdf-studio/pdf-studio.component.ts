import {
  CdkDragDrop,
  DragDropModule,
  moveItemInArray,
  transferArrayItem,
} from '@angular/cdk/drag-drop';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import {
  mergeResumePdfIntoPortfolio,
  RESUME_PDF_ACCENTS,
  ResumePdfAccent,
  ResumePdfDensity,
  ResumePdfDocument,
  ResumePdfHeader,
} from '../../shared/models/resume-pdf.model';
import { DataService } from '../../shared/services/data.service';
import { ResumePdfConfigService } from '../../shared/services/resume-pdf-config.service';
import { ResumePdfGeneratorService } from '../../shared/services/resume-pdf-generator.service';
import { PdfPreviewComponent } from './components/pdf-preview/pdf-preview.component';
import { PinVaultDialogComponent } from './components/pin-vault-dialog/pin-vault-dialog.component';
import {
  checkLocalServerAvailable,
  createStudioId,
  hasProductionApiConfigured,
  savePortfolioToDataJson,
} from './pdf-studio.utils';

type StudioTab = 'document' | 'profile' | 'experience' | 'skills';

@Component({
  selector: 'app-pdf-studio',
  standalone: true,
  imports: [DragDropModule, PdfPreviewComponent, PinVaultDialogComponent],
  templateUrl: './pdf-studio.component.html',
  styleUrl: './pdf-studio.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdfStudioComponent {
  private readonly dataService = inject(DataService);
  private readonly configService = inject(ResumePdfConfigService);
  private readonly pdfGenerator = inject(ResumePdfGeneratorService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);

  private readonly pinVaultRef = viewChild(PinVaultDialogComponent);
  private readonly pdfDialogRef =
    viewChild<ElementRef<HTMLDialogElement>>('pdfDialog');

  protected readonly draftDoc = signal<ResumePdfDocument>(
    structuredClone(this.configService.document()),
  );
  protected readonly hasUnsavedChanges = signal(false);
  protected readonly isCustomized = this.configService.isCustomized;
  protected readonly isGenerating = this.pdfGenerator.isGenerating;

  protected readonly accents = RESUME_PDF_ACCENTS;
  protected readonly activeTab = signal<StudioTab>('experience');
  protected readonly statusMessage = signal('');

  protected readonly saveError = signal('');
  protected readonly isSaving = signal(false);
  protected readonly localServerOnline = signal(false);

  private rawPdfBlobUrl: string | null = null;
  protected readonly fullPdfUrl = signal<SafeResourceUrl | null>(null);

  protected readonly includedProjectCount = computed(() =>
    this.draftDoc()
      .experiences.filter((exp) => exp.included)
      .reduce(
        (total, exp) =>
          total + exp.projects.filter((proj) => proj.included).length,
        0,
      ),
  );

  protected readonly saveTargetLabel = computed(() => {
    if (this.localServerOnline()) {
      return 'Local API → public/data.json';
    }
    return hasProductionApiConfigured()
      ? 'Backend API → public/data.json'
      : 'Not connected (run npm start or set STUDIO_API_URL)';
  });

  constructor() {
    void this.refreshServerStatus();
    this.destroyRef.onDestroy(() => {
      this.revokePdfBlobUrl();
    });
  }

  private async refreshServerStatus(): Promise<void> {
    this.localServerOnline.set(await checkLocalServerAvailable());
  }

  protected setTab(tab: StudioTab): void {
    this.activeTab.set(tab);
  }

  protected async onDownloadPdf(): Promise<void> {
    await this.pdfGenerator.downloadResume(this.draftDoc());
  }

  protected async onOpenFullPdfPreview(): Promise<void> {
    if (this.isGenerating()) {
      return;
    }

    this.revokePdfBlobUrl();
    const blobUrl = await this.pdfGenerator.createResumePdfBlobUrl(
      this.draftDoc(),
    );
    this.rawPdfBlobUrl = blobUrl;
    this.fullPdfUrl.set(
      this.sanitizer.bypassSecurityTrustResourceUrl(blobUrl),
    );

    const dialog = this.pdfDialogRef()?.nativeElement;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }

  protected openFullPdfInNewTab(): void {
    if (this.rawPdfBlobUrl) {
      window.open(this.rawPdfBlobUrl, '_blank', 'noopener,noreferrer');
    }
  }

  protected closeFullPdfPreview(): void {
    const dialog = this.pdfDialogRef()?.nativeElement;
    if (dialog?.open) {
      dialog.close();
    }
    this.revokePdfBlobUrl();
  }

  protected handlePdfDialogClose(): void {
    this.revokePdfBlobUrl();
  }

  protected openSavePinDialog(): void {
    this.saveError.set('');
    void this.refreshServerStatus();
    this.pinVaultRef()?.open();
  }

  protected async onPinVerified(pin: string): Promise<void> {
    if (this.isSaving()) {
      return;
    }

    this.isSaving.set(true);
    this.saveError.set('');
    try {
      const currentDraft = structuredClone(this.draftDoc());
      const mergedPortfolio = mergeResumePdfIntoPortfolio(
        this.dataService.data(),
        currentDraft,
      );

      const saveResult = await savePortfolioToDataJson(mergedPortfolio, pin);
      if (saveResult.status === 'error') {
        this.saveError.set(saveResult.error);
        return;
      }

      if (saveResult.status === 'local-server') {
        this.localServerOnline.set(true);
      }

      this.dataService.updateData(mergedPortfolio);
      this.configService.replaceDocument(currentDraft);
      this.hasUnsavedChanges.set(false);
      this.pinVaultRef()?.close();

      const msgMap: Record<
        Exclude<typeof saveResult.status, 'error'>,
        string
      > = {
        'local-server':
          'Pushed directly to local server public/data.json & applied everywhere.',
        'remote-server':
          'Committed public/data.json via backend API (auto-deploy triggered).',
      };
      this.flashStatus(msgMap[saveResult.status]);
    } finally {
      this.isSaving.set(false);
    }
  }

  protected onResetToPortfolio(): void {
    this.dataService.resetToBaseData();
    this.configService.resetToPortfolioData();
    this.draftDoc.set(structuredClone(this.configService.document()));
    this.hasUnsavedChanges.set(false);
    this.flashStatus('Reset to original public/data.json.');
  }

  protected onExportJson(): void {
    const json = JSON.stringify(this.draftDoc(), null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'resume-pdf-config.json';
    link.click();
    URL.revokeObjectURL(url);
    this.flashStatus('Exported resume-pdf-config.json.');
  }

  protected async onImportJson(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }

    const text = await file.text();
    const result = this.configService.importConfigJson(text);
    if (result.ok) {
      this.draftDoc.set(structuredClone(this.configService.document()));
      this.hasUnsavedChanges.set(true);
      this.flashStatus('Imported JSON draft. Click Save to push to server.');
    } else {
      this.flashStatus(result.error);
    }
    input.value = '';
  }

  // ---- Drag & Drop + Single-Pointer Reorder ----

  protected onDropExperience(event: CdkDragDrop<unknown>): void {
    if (event.previousIndex === event.currentIndex) {
      return;
    }
    this.patchDraft((doc) => {
      moveItemInArray(doc.experiences, event.previousIndex, event.currentIndex);
      return doc;
    });
  }

  protected moveExperience(index: number, delta: -1 | 1): void {
    const target = index + delta;
    const list = this.draftDoc().experiences;
    if (target < 0 || target >= list.length) {
      return;
    }
    this.patchDraft((doc) => {
      moveItemInArray(doc.experiences, index, target);
      return doc;
    });
  }

  protected onDropProject(
    event: CdkDragDrop<string>,
    targetExpId: string,
  ): void {
    const sourceExpId = event.previousContainer.data;
    if (
      sourceExpId === targetExpId &&
      event.previousIndex === event.currentIndex
    ) {
      return;
    }
    this.patchDraft((doc) => {
      const sourceExp = doc.experiences.find((e) => e.id === sourceExpId);
      const targetExp = doc.experiences.find((e) => e.id === targetExpId);
      if (!sourceExp || !targetExp) {
        return doc;
      }
      if (sourceExpId === targetExpId) {
        moveItemInArray(
          targetExp.projects,
          event.previousIndex,
          event.currentIndex,
        );
      } else {
        transferArrayItem(
          sourceExp.projects,
          targetExp.projects,
          event.previousIndex,
          event.currentIndex,
        );
      }
      return doc;
    });
  }

  protected moveProject(expId: string, index: number, delta: -1 | 1): void {
    this.patchDraft((doc) => {
      const exp = doc.experiences.find((e) => e.id === expId);
      const target = index + delta;
      if (exp && target >= 0 && target < exp.projects.length) {
        moveItemInArray(exp.projects, index, target);
      }
      return doc;
    });
  }

  protected onDropHighlight(
    event: CdkDragDrop<unknown>,
    expId: string,
    projId: string,
  ): void {
    if (event.previousIndex === event.currentIndex) {
      return;
    }
    this.patchDraft((doc) => {
      const proj = doc.experiences
        .find((e) => e.id === expId)
        ?.projects.find((p) => p.id === projId);
      if (proj) {
        moveItemInArray(
          proj.highlights,
          event.previousIndex,
          event.currentIndex,
        );
      }
      return doc;
    });
  }

  protected onDropSkill(
    event: CdkDragDrop<unknown>,
    field: 'coreSkills' | 'softSkills',
  ): void {
    if (event.previousIndex === event.currentIndex) {
      return;
    }
    this.patchDraft((doc) => {
      moveItemInArray(doc[field], event.previousIndex, event.currentIndex);
      return doc;
    });
  }

  protected onDropEducation(event: CdkDragDrop<unknown>): void {
    if (event.previousIndex === event.currentIndex) {
      return;
    }
    this.patchDraft((doc) => {
      moveItemInArray(doc.educations, event.previousIndex, event.currentIndex);
      return doc;
    });
  }

  protected onDropLanguage(event: CdkDragDrop<unknown>): void {
    if (event.previousIndex === event.currentIndex) {
      return;
    }
    this.patchDraft((doc) => {
      moveItemInArray(doc.languages, event.previousIndex, event.currentIndex);
      return doc;
    });
  }

  // ---- Document / Profile ----

  protected onFileNameInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.patchDraft((doc) => ({ ...doc, fileName: value }));
  }

  protected setAccent(accent: ResumePdfAccent): void {
    this.patchDraft((doc) => ({ ...doc, accent }));
  }

  protected setDensity(density: ResumePdfDensity): void {
    this.patchDraft((doc) => ({ ...doc, density }));
  }

  protected toggleSectionFlag(
    key:
      | 'showSummary'
      | 'showTechStack'
      | 'showSoftSkills'
      | 'showEducation'
      | 'showLanguages',
  ): void {
    this.patchDraft((doc) => ({
      ...doc,
      [key]: !doc[key],
    }));
  }

  protected onHeaderFieldInput(
    field: keyof ResumePdfHeader,
    event: Event,
  ): void {
    const value = (event.target as HTMLInputElement).value;
    this.patchDraft((doc) => ({
      ...doc,
      header: { ...doc.header, [field]: value },
    }));
  }

  protected onSummaryInput(event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    this.patchDraft((doc) => ({ ...doc, summary: value }));
  }

  // ---- Experiences & Projects ----

  protected addExperience(): void {
    this.patchDraft((doc) => ({
      ...doc,
      experiences: [
        {
          id: createStudioId('exp'),
          included: true,
          company: 'New Company',
          position: 'Software Developer',
          period: '2026 - Present',
          projects: [
            {
              id: createStudioId('proj'),
              included: true,
              title: 'New Project',
              domain: '',
              summary: '',
              techs: [],
              highlights: ['Key engineering contribution'],
            },
          ],
        },
        ...doc.experiences,
      ],
    }));
  }

  protected deleteExperience(expId: string): void {
    this.patchDraft((doc) => ({
      ...doc,
      experiences: doc.experiences.filter((exp) => exp.id !== expId),
    }));
  }

  protected toggleExperience(expId: string): void {
    this.patchDraft((doc) => ({
      ...doc,
      experiences: doc.experiences.map((exp) =>
        exp.id === expId ? { ...exp, included: !exp.included } : exp,
      ),
    }));
  }

  protected onExperienceFieldInput(
    expId: string,
    field: 'company' | 'position' | 'period',
    event: Event,
  ): void {
    const value = (event.target as HTMLInputElement).value;
    this.patchDraft((doc) => ({
      ...doc,
      experiences: doc.experiences.map((exp) =>
        exp.id === expId ? { ...exp, [field]: value } : exp,
      ),
    }));
  }

  protected addProject(expId: string): void {
    this.patchDraft((doc) => ({
      ...doc,
      experiences: doc.experiences.map((exp) =>
        exp.id === expId
          ? {
              ...exp,
              projects: [
                ...exp.projects,
                {
                  id: createStudioId('proj'),
                  included: true,
                  title: 'New Project',
                  domain: '',
                  summary: '',
                  techs: [],
                  highlights: ['Key deliverable or achievement'],
                },
              ],
            }
          : exp,
      ),
    }));
  }

  protected deleteProject(expId: string, projId: string): void {
    this.patchDraft((doc) => ({
      ...doc,
      experiences: doc.experiences.map((exp) =>
        exp.id === expId
          ? {
              ...exp,
              projects: exp.projects.filter((proj) => proj.id !== projId),
            }
          : exp,
      ),
    }));
  }

  protected toggleProject(expId: string, projId: string): void {
    this.patchDraft((doc) => ({
      ...doc,
      experiences: doc.experiences.map((exp) =>
        exp.id === expId
          ? {
              ...exp,
              projects: exp.projects.map((proj) =>
                proj.id === projId
                  ? { ...proj, included: !proj.included }
                  : proj,
              ),
            }
          : exp,
      ),
    }));
  }

  protected onProjectFieldInput(
    expId: string,
    projId: string,
    field: 'title' | 'domain' | 'summary',
    event: Event,
  ): void {
    const value = (event.target as HTMLInputElement | HTMLTextAreaElement).value;
    this.patchDraft((doc) => ({
      ...doc,
      experiences: doc.experiences.map((exp) =>
        exp.id === expId
          ? {
              ...exp,
              projects: exp.projects.map((proj) =>
                proj.id === projId ? { ...proj, [field]: value } : proj,
              ),
            }
          : exp,
      ),
    }));
  }

  protected onProjectTechsInput(
    expId: string,
    projId: string,
    event: Event,
  ): void {
    const value = (event.target as HTMLInputElement).value;
    const techs = value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    this.patchDraft((doc) => ({
      ...doc,
      experiences: doc.experiences.map((exp) =>
        exp.id === expId
          ? {
              ...exp,
              projects: exp.projects.map((proj) =>
                proj.id === projId ? { ...proj, techs } : proj,
              ),
            }
          : exp,
      ),
    }));
  }

  protected addHighlight(expId: string, projId: string): void {
    this.patchDraft((doc) => {
      const proj = doc.experiences
        .find((e) => e.id === expId)
        ?.projects.find((p) => p.id === projId);
      if (proj) {
        proj.highlights.push('');
      }
      return doc;
    });
  }

  protected onHighlightItemInput(
    expId: string,
    projId: string,
    index: number,
    event: Event,
  ): void {
    const value = (event.target as HTMLInputElement).value;
    this.patchDraft((doc) => {
      const proj = doc.experiences
        .find((e) => e.id === expId)
        ?.projects.find((p) => p.id === projId);
      if (proj) {
        proj.highlights[index] = value;
      }
      return doc;
    });
  }

  protected deleteHighlight(
    expId: string,
    projId: string,
    index: number,
  ): void {
    this.patchDraft((doc) => {
      const proj = doc.experiences
        .find((e) => e.id === expId)
        ?.projects.find((p) => p.id === projId);
      if (proj) {
        proj.highlights.splice(index, 1);
      }
      return doc;
    });
  }

  // ---- Skills, Education, Languages ----

  protected addSkill(field: 'coreSkills' | 'softSkills'): void {
    this.patchDraft((doc) => ({
      ...doc,
      [field]: [...doc[field], ''],
    }));
  }

  protected onSkillItemInput(
    field: 'coreSkills' | 'softSkills',
    index: number,
    event: Event,
  ): void {
    const value = (event.target as HTMLInputElement).value;
    this.patchDraft((doc) => {
      doc[field][index] = value;
      return doc;
    });
  }

  protected removeSkill(
    field: 'coreSkills' | 'softSkills',
    index: number,
  ): void {
    this.patchDraft((doc) => ({
      ...doc,
      [field]: doc[field].filter((_, idx) => idx !== index),
    }));
  }

  protected addEducation(): void {
    this.patchDraft((doc) => ({
      ...doc,
      educations: [
        ...doc.educations,
        {
          id: createStudioId('edu'),
          included: true,
          title: 'Degree or Certification',
          institution: 'Institution Name',
          period: '2024 - 2026',
          description: '',
        },
      ],
    }));
  }

  protected deleteEducation(eduId: string): void {
    this.patchDraft((doc) => ({
      ...doc,
      educations: doc.educations.filter((edu) => edu.id !== eduId),
    }));
  }

  protected toggleEducation(eduId: string): void {
    this.patchDraft((doc) => ({
      ...doc,
      educations: doc.educations.map((edu) =>
        edu.id === eduId ? { ...edu, included: !edu.included } : edu,
      ),
    }));
  }

  protected onEducationFieldInput(
    eduId: string,
    field: 'title' | 'institution' | 'period',
    event: Event,
  ): void {
    const value = (event.target as HTMLInputElement).value;
    this.patchDraft((doc) => ({
      ...doc,
      educations: doc.educations.map((edu) =>
        edu.id === eduId ? { ...edu, [field]: value } : edu,
      ),
    }));
  }

  protected onLanguageInput(
    index: number,
    field: 'name' | 'level',
    event: Event,
  ): void {
    const value = (event.target as HTMLInputElement).value;
    this.patchDraft((doc) => ({
      ...doc,
      languages: doc.languages.map((lang, idx) =>
        idx === index ? { ...lang, [field]: value } : lang,
      ),
    }));
  }

  protected addLanguage(): void {
    this.patchDraft((doc) => ({
      ...doc,
      languages: [...doc.languages, { name: '', level: '' }],
    }));
  }

  protected removeLanguage(index: number): void {
    this.patchDraft((doc) => ({
      ...doc,
      languages: doc.languages.filter((_, idx) => idx !== index),
    }));
  }

  private patchDraft(
    updater: (current: ResumePdfDocument) => ResumePdfDocument,
  ): void {
    this.draftDoc.update((current) => updater(structuredClone(current)));
    this.hasUnsavedChanges.set(true);
  }

  private revokePdfBlobUrl(): void {
    if (this.rawPdfBlobUrl) {
      URL.revokeObjectURL(this.rawPdfBlobUrl);
      this.rawPdfBlobUrl = null;
    }
    this.fullPdfUrl.set(null);
  }

  private flashStatus(message: string): void {
    this.statusMessage.set(message);
    setTimeout(() => {
      if (this.statusMessage() === message) {
        this.statusMessage.set('');
      }
    }, 4800);
  }
}
