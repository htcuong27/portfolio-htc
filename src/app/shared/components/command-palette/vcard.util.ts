import { PersonalInfo } from '../../models/portfolio.model';

export function downloadPersonalVCard(info: PersonalInfo, organization?: string): void {
  if (!info.name) {
    return;
  }

  const parts = info.name.trim().split(/\s+/);
  const familyName = parts.length > 1 ? parts[parts.length - 1] : info.name;
  const givenName = parts.length > 1 ? parts[0] : '';
  const middleName = parts.length > 2 ? parts.slice(1, -1).join(' ') : '';
  const linkedInUrl = info.socialLinks.find((item) =>
    item.platform.toLowerCase().includes('linkedin'),
  )?.url;

  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${info.name}`,
    `N:${familyName};${givenName};${middleName};;`,
    info.title ? `TITLE:${info.title}` : '',
    organization ? `ORG:${organization}` : '',
    info.email ? `EMAIL;TYPE=INTERNET:${info.email}` : '',
    info.phone ? `TEL;TYPE=CELL:${info.phone}` : '',
    info.location ? `ADR;TYPE=WORK:;;${info.location};;;;` : '',
    linkedInUrl ? `URL:${linkedInUrl}` : '',
    'END:VCARD',
  ].filter((line) => line.length > 0);

  const blob = new Blob([lines.join('\r\n')], { type: 'text/vcard;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = `${info.name.toLowerCase().replace(/\s+/g, '-')}.vcf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) {
    return false;
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to selection copy below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    textarea.remove();
    return copied;
  } catch {
    return false;
  }
}
