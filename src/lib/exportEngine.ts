import type {
  GeneratedDocumentContent,
  MasterProfile,
  PaperSize,
  PaperTemplateStyle,
} from '../types/document';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function detectAttachmentMention(text: string): boolean {
  return /\b(attach|attached|attachment|enclose|enclosed|enclosing|cv attached|resume attached|invoice attached|supporting documents)\b|সংযুক্ত/i.test(
    text
  );
}

export function formatMoney(amount: number, currency = 'USD $'): string {
  const symbol = currency.split(' ')[1] || '$';
  return `${symbol}${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function buildPlainEmailText(content: GeneratedDocumentContent, profile: MasterProfile): string {
  const lines: string[] = [];
  if (content.salutation) {
    lines.push(content.salutation, '');
  }
  lines.push(content.body.trim(), '');
  if (content.closing) {
    lines.push(content.closing);
  }
  lines.push(content.senderName || profile.fullName);
  if (content.senderTitle) lines.push(content.senderTitle);
  if (content.senderContact) lines.push(content.senderContact);
  return lines.join('\n');
}

export function buildAtsPlainText(
  content: GeneratedDocumentContent,
  profile: MasterProfile
): string {
  const lines: string[] = [];
  lines.push((content.documentTitle || profile.fullName).toUpperCase());
  if (content.senderTitle) lines.push(content.senderTitle);
  if (content.senderContact) lines.push(content.senderContact);
  lines.push('------------------------------------------------------------');
  if (content.recipientName || content.recipientOrg) {
    const toParts = [content.recipientName, content.recipientOrg, content.recipientAddress].filter(
      Boolean
    );
    lines.push(`TO: ${toParts.join(' | ')}`);
  }
  if (content.subjectLine) {
    lines.push(`SUBJECT: ${content.subjectLine}`);
  }
  if (content.salutation) {
    lines.push('', content.salutation);
  }
  lines.push('', content.body.replace(/•\s*/g, '- ').trim());
  if (content.lineItems && content.lineItems.length > 0) {
    const curr = content.currency || 'USD $';
    lines.push('', 'ITEMIZED SCHEDULE:');
    content.lineItems.forEach((item, idx) => {
      lines.push(
        `${idx + 1}. ${item.description} (Qty: ${item.quantity} x ${formatMoney(
          item.unitPrice,
          curr
        )} = ${formatMoney(item.quantity * item.unitPrice, curr)})`
      );
    });
  }
  if (content.closing) {
    lines.push('', content.closing, content.senderName || profile.fullName);
    if (content.senderTitle) lines.push(content.senderTitle);
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function exportAsWordDoc(
  content: GeneratedDocumentContent,
  profile: MasterProfile,
  options: {
    showLetterhead: boolean;
    showSignature: boolean;
    verificationHash?: string;
    style: PaperTemplateStyle;
    paperSize?: PaperSize;
    rtl?: boolean;
    fileName?: string;
  }
): void {
  const fontFamily =
    options.style === 'classic' ? 'Georgia, "Times New Roman", serif' : 'Calibri, Arial, sans-serif';
  const accentColor =
    options.style === 'europass'
      ? '#1d4ed8'
      : options.style === 'minimal'
      ? '#0f172a'
      : '#1e293b';
  const pageDims = options.paperSize === 'letter' ? '8.5in 11in' : '21cm 29.7cm';
  const dirAttr = options.rtl ? 'rtl' : 'ltr';
  const alignStart = options.rtl ? 'right' : 'left';

  const safeBlocks = content.body
    .split('\n\n')
    .filter((b) => b.trim())
    .map((block) => {
      const lines = block.split('\n');
      if (lines.length === 1 && /^[A-Z0-9\s&/().-]{4,}$/.test(lines[0].trim())) {
        return `<h3 style="margin:14pt 0 5pt 0;font-size:10.5pt;letter-spacing:0.6pt;color:${accentColor};border-bottom:1pt solid #cbd5e1;padding-bottom:2pt;">${escapeHtml(
          lines[0].trim()
        )}</h3>`;
      }
      if (lines.every((l) => l.trim().startsWith('- '))) {
        const items = lines
          .map((l) => `<li style="margin-bottom:3pt;">${escapeHtml(l.trim().slice(2))}</li>`)
          .join('');
        return `<ul style="margin:4pt 0 8pt 16pt;padding:0;">${items}</ul>`;
      }
      return `<p style="margin:0 0 8pt 0;line-height:1.5;">${lines
        .map((l) => {
          const trimmed = l.trim();
          if (trimmed.startsWith('- ')) {
            return `&bull; ${escapeHtml(trimmed.slice(2))}`;
          }
          return escapeHtml(l);
        })
        .join('<br/>')}</p>`;
    })
    .join('');

  let lineItemsHtml = '';
  if (content.lineItems && content.lineItems.length > 0) {
    const subtotal = content.lineItems.reduce((acc, i) => acc + i.quantity * i.unitPrice, 0);
    const taxRate = content.taxPercent ?? 0;
    const taxAmount = subtotal * (taxRate / 100);
    const grandTotal = subtotal + taxAmount;
    const curr = content.currency || 'USD $';

    const rows = content.lineItems
      .map(
        (item, idx) => `
      <tr>
        <td style="border:1pt solid #cbd5e1;padding:6pt;">${idx + 1}</td>
        <td style="border:1pt solid #cbd5e1;padding:6pt;">${escapeHtml(item.description)}</td>
        <td style="border:1pt solid #cbd5e1;padding:6pt;text-align:right;">${item.quantity}</td>
        <td style="border:1pt solid #cbd5e1;padding:6pt;text-align:right;">${escapeHtml(
          formatMoney(item.unitPrice, curr)
        )}</td>
        <td style="border:1pt solid #cbd5e1;padding:6pt;text-align:right;font-weight:bold;">${escapeHtml(
          formatMoney(item.quantity * item.unitPrice, curr)
        )}</td>
      </tr>`
      )
      .join('');

    lineItemsHtml = `
      <table style="width:100%;border-collapse:collapse;margin:12pt 0;font-size:9.5pt;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th style="border:1pt solid #cbd5e1;padding:6pt;text-align:${alignStart};width:8%;">#</th>
            <th style="border:1pt solid #cbd5e1;padding:6pt;text-align:${alignStart};">Description</th>
            <th style="border:1pt solid #cbd5e1;padding:6pt;text-align:right;width:12%;">Qty</th>
            <th style="border:1pt solid #cbd5e1;padding:6pt;text-align:right;width:18%;">Unit Price</th>
            <th style="border:1pt solid #cbd5e1;padding:6pt;text-align:right;width:18%;">Total</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <table style="width:45%;margin-left:auto;border-collapse:collapse;font-size:9.5pt;margin-bottom:12pt;">
        <tr><td style="padding:4pt;">Subtotal</td><td style="padding:4pt;text-align:right;">${escapeHtml(
          formatMoney(subtotal, curr)
        )}</td></tr>
        <tr><td style="padding:4pt;">Tax / VAT (${taxRate}%)</td><td style="padding:4pt;text-align:right;">${escapeHtml(
          formatMoney(taxAmount, curr)
        )}</td></tr>
        <tr style="border-top:1.5pt solid ${accentColor};font-weight:bold;"><td style="padding:6pt 4pt;">Grand Total</td><td style="padding:6pt 4pt;text-align:right;color:${accentColor};">${escapeHtml(
      formatMoney(grandTotal, curr)
    )}</td></tr>
      </table>`;
  }

  const letterheadHtml = options.showLetterhead
    ? `<div style="border-bottom:2pt solid ${accentColor};padding-bottom:10pt;margin-bottom:14pt;">
        <div style="font-size:15pt;font-weight:bold;color:${accentColor};">${escapeHtml(
          profile.companyName
        )}</div>
        <div style="font-size:9pt;color:#475569;margin-top:2pt;">${escapeHtml(
          profile.companyTagline
        )}</div>
        <div style="font-size:8.5pt;color:#64748b;margin-top:3pt;">${escapeHtml(
          `${profile.companyAddress} · ${profile.companyPhone} · ${profile.companyEmail}`
        )}</div>
      </div>`
    : '';

  const signatureHtml = options.showSignature
    ? `<div style="margin-top:22pt;">
        ${
          content.closing
            ? `<p style="margin:0 0 12pt 0;">${escapeHtml(content.closing)}</p>`
            : ''
        }
        ${
          profile.signatureDataUrl && profile.signatureDataUrl.startsWith('data:image/')
            ? `<img src="${profile.signatureDataUrl}" alt="Signature" style="max-height:46pt;margin-bottom:4pt;" />`
            : `<div style="height:28pt;"></div>`
        }
        <div style="font-weight:bold;color:#0f172a;">${escapeHtml(content.senderName)}</div>
        ${
          content.senderTitle
            ? `<div style="font-size:9.5pt;color:#475569;">${escapeHtml(content.senderTitle)}</div>`
            : ''
        }
      </div>`
    : content.closing
    ? `<div style="margin-top:18pt;">
        <p style="margin:0 0 8pt 0;">${escapeHtml(content.closing)}</p>
        <div style="font-weight:bold;">${escapeHtml(content.senderName)}</div>
      </div>`
    : '';

  const dateLineHtml =
    content.date || content.referenceNo
      ? `<div style="font-size:9.5pt;color:#334155;margin-bottom:10pt;">
          ${content.date ? `<strong>Date:</strong> ${escapeHtml(content.date)}` : ''}${
          content.date && content.referenceNo ? ' &nbsp;&nbsp;|&nbsp;&nbsp; ' : ''
        }${content.referenceNo ? `<strong>Ref:</strong> ${escapeHtml(content.referenceNo)}` : ''}
        </div>`
      : '';

  const verificationHtml = options.verificationHash
    ? `<div style="margin-top:18pt;padding-top:8pt;border-top:1pt solid #e2e8f0;font-size:8pt;color:#64748b;font-family:Consolas,monospace;">
        DOCUMENT VERIFICATION &nbsp;|&nbsp; HASH: ${escapeHtml(options.verificationHash)}${
          content.referenceNo ? ` &nbsp;|&nbsp; REF: ${escapeHtml(content.referenceNo)}` : ''
        }${content.date ? ` &nbsp;|&nbsp; ISSUED: ${escapeHtml(content.date)}` : ''}
      </div>`
    : '';

  const htmlDocument = `
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40"
      dir="${dirAttr}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(content.documentTitle)}</title>
<style>
  @page Section1 { size: ${pageDims}; margin: 1.8cm 1.8cm 1.8cm 1.8cm; }
  div.Section1 { page: Section1; }
  body { font-family: ${fontFamily}; font-size: 10.5pt; color: #0f172a; direction: ${dirAttr}; }
</style>
</head>
<body>
<div class="Section1" dir="${dirAttr}">
  ${letterheadHtml}
  <h1 style="font-size:17pt;margin:0 0 4pt 0;color:${accentColor};">${escapeHtml(
    content.documentTitle
  )}</h1>
  ${
    content.senderTitle && !options.showLetterhead
      ? `<div style="font-size:10.5pt;color:#334155;margin-bottom:3pt;">${escapeHtml(
          content.senderTitle
        )}</div>`
      : ''
  }
  <div style="font-size:9pt;color:#64748b;margin-bottom:12pt;">${escapeHtml(
    content.senderContact
  )}</div>
  ${dateLineHtml}
  ${
    content.recipientName || content.recipientOrg
      ? `<div style="margin-bottom:10pt;font-size:10pt;">
          <strong>To:</strong> ${escapeHtml(
            [content.recipientName, content.recipientOrg, content.recipientAddress]
              .filter(Boolean)
              .join(', ')
          )}
        </div>`
      : ''
  }
  ${
    content.subjectLine && content.date
      ? `<div style="margin-bottom:12pt;padding:6pt 8pt;background:#f8fafc;border:1pt solid #e2e8f0;font-weight:bold;">
          Subject: ${escapeHtml(content.subjectLine)}
        </div>`
      : ''
  }
  ${content.salutation ? `<p style="margin:0 0 8pt 0;">${escapeHtml(content.salutation)}</p>` : ''}
  ${lineItemsHtml}
  ${safeBlocks}
  ${signatureHtml}
  ${verificationHtml}
</div>
</body>
</html>`;

  const blob = new Blob(['\ufeff', htmlDocument], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = (options.fileName || content.documentTitle || 'foliodesk-document')
    .replace(/[^a-z0-9-_ ]/gi, '')
    .trim()
    .replace(/\s+/g, '_')
    .toLowerCase();
  link.href = url;
  link.download = `${safeName || 'document'}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function triggerAtsPrintPdf(): void {
  window.print();
}
