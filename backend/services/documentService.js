import PDFDocument from 'pdfkit';
import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';
import PptxGenJS from 'pptxgenjs';
import ExcelJS from 'exceljs';
import { DOCUMENT_TYPES, parseStructuredDocument } from '../../shared/documentParser.js';

function sanitizeFileSlug(title) {
  return (
    String(title || 'document')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'document'
  );
}

function accentHex(template) {
  if (template === 'resume') return '0F172A';
  if (template === 'project' || template === 'academic') return '5B21B6';
  if (template === 'letter') return '0F766E';
  if (template === 'data-sheet') return '047857';
  return '1E3A8A';
}

async function buildPdfBuffer(docData, template) {
  const accent = `#${accentHex(template)}`;
  return new Promise((resolve, reject) => {
    const pdf = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks = [];
    pdf.on('data', (chunk) => chunks.push(chunk));
    pdf.on('end', () => resolve(Buffer.concat(chunks)));
    pdf.on('error', reject);

    pdf.fillColor(accent).fontSize(22).font('Helvetica-Bold').text(docData.title);
    pdf.moveDown(0.3);
    pdf.strokeColor(accent).lineWidth(1.5).moveTo(50, pdf.y).lineTo(545, pdf.y).stroke();
    pdf.moveDown(0.8);

    for (const section of docData.sections) {
      if (section.heading) {
        pdf.fillColor(accent).fontSize(14).font('Helvetica-Bold').text(section.heading);
        pdf.moveDown(0.25);
      }
      pdf.fillColor('#111827').fontSize(10.5).font('Helvetica');
      for (const p of section.paragraphs) {
        pdf.text(p, { lineGap: 3 });
        pdf.moveDown(0.35);
      }
      for (const b of section.bullets) {
        pdf.text(`•  ${b}`, { indent: 14, lineGap: 2 });
        pdf.moveDown(0.2);
      }
      pdf.moveDown(0.5);
    }

    if (docData.tables?.length && docData.sections.length === 0) {
      for (const table of docData.tables) {
        pdf.fillColor('#111827').fontSize(10).font('Helvetica-Bold').text(table.headers.join(' | '));
        pdf.font('Helvetica');
        for (const row of table.rows) {
          pdf.text(row.join(' | '));
        }
        pdf.moveDown(0.5);
      }
    }

    pdf.end();
  });
}

async function buildDocxBuffer(docData, template) {
  const color = accentHex(template);
  const children = [
    new Paragraph({
      heading: HeadingLevel.TITLE,
      children: [new TextRun({ text: docData.title, bold: true, color, size: 42 })],
      spacing: { after: 240 },
    }),
  ];

  for (const section of docData.sections) {
    if (section.heading) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          children: [new TextRun({ text: section.heading, bold: true, color, size: 28 })],
          spacing: { before: 220, after: 120 },
        }),
      );
    }
    for (const p of section.paragraphs) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: p, size: 22 })],
          spacing: { after: 100 },
        }),
      );
    }
    for (const b of section.bullets) {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          children: [new TextRun({ text: b, size: 22 })],
          spacing: { after: 60 },
        }),
      );
    }
  }

  const doc = new Document({
    sections: [{ children }],
  });
  return Packer.toBuffer(doc);
}

async function buildPptxBuffer(docData, template) {
  const color = accentHex(template);
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.title = docData.title;

  const titleSlide = pptx.addSlide();
  titleSlide.background = { color: '0F172A' };
  titleSlide.addText(docData.title, {
    x: 0.7,
    y: 2.0,
    w: 8.6,
    h: 1.5,
    fontSize: 36,
    bold: true,
    color: 'FFFFFF',
  });
  titleSlide.addText('Generated locally with Offline AI Studio', {
    x: 0.7,
    y: 3.6,
    w: 8.6,
    h: 0.5,
    fontSize: 16,
    color: '93C5FD',
  });

  for (const slideData of docData.slides) {
    const slide = pptx.addSlide();
    slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: '100%', h: 0.14, fill: { color } });
    slide.addText(slideData.title, {
      x: 0.6,
      y: 0.45,
      w: 8.8,
      h: 0.7,
      fontSize: 24,
      bold: true,
      color,
    });
    const bulletItems = slideData.bullets.length
      ? slideData.bullets.map((text) => ({ text, options: { bullet: true, breakLine: true } }))
      : [{ text: ' ', options: {} }];
    slide.addText(bulletItems, {
      x: 0.7,
      y: 1.35,
      w: 8.6,
      h: 3.8,
      fontSize: 16,
      color: '1F2937',
      valign: 'top',
      paraSpaceAfter: 10,
    });
  }

  const out = await pptx.write({ outputType: 'nodebuffer' });
  return Buffer.from(out);
}

async function buildXlsxBuffer(docData, template) {
  const headerColor = `FF${accentHex(template)}`;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Offline AI Studio';
  workbook.created = new Date();

  docData.tables.forEach((table, idx) => {
    const rawName = (table.title || `Sheet ${idx + 1}`).replace(/[\\/?*[\]:]/g, '').slice(0, 28);
    const sheet = workbook.addWorksheet(rawName || `Sheet ${idx + 1}`);
    const headerRow = sheet.addRow(table.headers);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: headerColor } };

    for (const row of table.rows) {
      sheet.addRow(row);
    }

    sheet.columns.forEach((col) => {
      col.width = Math.min(48, Math.max(14, 18));
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export async function generateDocumentBuffer({ type, template = 'report', title, content }) {
  const meta = DOCUMENT_TYPES.find((t) => t.id === type);
  if (!meta) {
    throw new Error(`Unsupported document type: ${type}`);
  }
  const docData = parseStructuredDocument(content, title || 'Untitled Document');
  let buffer;
  if (type === 'pdf') buffer = await buildPdfBuffer(docData, template);
  else if (type === 'docx') buffer = await buildDocxBuffer(docData, template);
  else if (type === 'pptx') buffer = await buildPptxBuffer(docData, template);
  else if (type === 'xlsx') buffer = await buildXlsxBuffer(docData, template);

  return {
    buffer,
    mime: meta.mime,
    filename: `${sanitizeFileSlug(docData.title)}.${meta.ext}`,
  };
}
