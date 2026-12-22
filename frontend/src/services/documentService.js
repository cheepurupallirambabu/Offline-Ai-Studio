import { DOCUMENT_TYPES, parseStructuredDocument } from '../../../shared/documentParser.js';
import { downloadBlob, slugFilename } from './conversationService.js';

async function generateInBrowser({ type, title, content }) {
  const docData = parseStructuredDocument(content, title || 'Untitled Document');
  const meta = DOCUMENT_TYPES.find((t) => t.id === type);
  const filename = slugFilename(docData.title, meta?.ext || type);

  if (type === 'pdf') {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const margin = 44;
    const maxW = doc.internal.pageSize.getWidth() - margin * 2;
    const pageH = doc.internal.pageSize.getHeight();
    let y = margin;
    const writeLines = (text, size = 10.5, bold = false) => {
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.setFontSize(size);
      for (const line of doc.splitTextToSize(String(text || ''), maxW)) {
        if (y > pageH - margin) {
          doc.addPage();
          y = margin;
        }
        doc.text(line, margin, y);
        y += size * 1.4;
      }
    };
    writeLines(docData.title, 18, true);
    y += 10;
    for (const s of docData.sections) {
      if (s.heading) {
        writeLines(s.heading, 13, true);
        y += 3;
      }
      for (const p of s.paragraphs) {
        writeLines(p, 10.5, false);
        y += 5;
      }
      for (const b of s.bullets) {
        writeLines(`• ${b}`, 10.5, false);
        y += 2;
      }
      y += 6;
    }
    doc.save(filename);
    return { filename, engine: 'browser-jspdf' };
  }

  if (type === 'docx') {
    const { Document, HeadingLevel, Packer, Paragraph, TextRun } = await import('docx');
    const children = [
      new Paragraph({
        heading: HeadingLevel.TITLE,
        children: [new TextRun({ text: docData.title, bold: true, size: 40 })],
      }),
    ];
    for (const s of docData.sections) {
      if (s.heading) {
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: s.heading, bold: true, size: 28 })],
          }),
        );
      }
      s.paragraphs.forEach((p) => children.push(new Paragraph({ text: p })));
      s.bullets.forEach((b) => children.push(new Paragraph({ text: b, bullet: { level: 0 } })));
    }
    const blob = await Packer.toBlob(new Document({ sections: [{ children }] }));
    downloadBlob(blob, filename);
    return { filename, engine: 'browser-docx' };
  }

  if (type === 'pptx') {
    const PptxGenJS = (await import('pptxgenjs')).default;
    const pptx = new PptxGenJS();
    pptx.layout = 'LAYOUT_16x9';
    const cover = pptx.addSlide();
    cover.background = { color: '0F172A' };
    cover.addText(docData.title, { x: 0.7, y: 2.2, w: 8.6, h: 1.4, fontSize: 34, bold: true, color: 'FFFFFF' });
    for (const slideData of docData.slides) {
      const slide = pptx.addSlide();
      slide.addText(slideData.title, { x: 0.6, y: 0.45, w: 8.8, h: 0.7, fontSize: 24, bold: true, color: '1E3A8A' });
      slide.addText(
        slideData.bullets.map((text) => ({ text, options: { bullet: true, breakLine: true } })),
        { x: 0.7, y: 1.35, w: 8.6, h: 3.8, fontSize: 16, color: '1F2937', valign: 'top' },
      );
    }
    await pptx.writeFile({ fileName: filename });
    return { filename, engine: 'browser-pptxgenjs' };
  }

  if (type === 'xlsx') {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    docData.tables.forEach((t, idx) => {
      const ws = XLSX.utils.aoa_to_sheet([t.headers, ...t.rows]);
      const sheetName = (t.title || `Sheet ${idx + 1}`).replace(/[\\/?*[\]:]/g, '').slice(0, 28) || `Sheet ${idx + 1}`;
      XLSX.utils.book_append_sheet(wb, ws, sheetName);
    });
    XLSX.writeFile(wb, filename);
    return { filename, engine: 'browser-sheetjs' };
  }

  throw new Error(`Unsupported document type: ${type}`);
}

export async function generateAndDownloadDocument(
  { type, template = 'report', title, content },
  { preferBrowser = false } = {},
) {
  if (!preferBrowser) {
    try {
      const response = await fetch('/api/documents/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, template, title, content }),
      });
      if (!response.ok) {
        const err = await response.json().catch(() => null);
        throw new Error(err?.error || `Server generation failed (${response.status}).`);
      }
      const disposition = response.headers.get('content-disposition') || '';
      const match = /filename="?([^"]+)"?/i.exec(disposition);
      const filename = match?.[1] || slugFilename(title, type);
      const blob = await response.blob();
      downloadBlob(blob, filename);
      return { filename, engine: 'desktop-node' };
    } catch {
      // Offline or backend unavailable: fall back cleanly to browser libraries.
    }
  }
  return generateInBrowser({ type, title, content });
}
