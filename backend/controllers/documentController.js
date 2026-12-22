import { generateDocumentBuffer } from '../services/documentService.js';

export async function generateDocument(req, res) {
  const { type, template = 'report', title = 'Document', content } = req.body || {};
  if (!['pdf', 'docx', 'pptx', 'xlsx'].includes(type)) {
    return res.status(400).json({ error: 'type must be pdf, docx, pptx, or xlsx.' });
  }
  if (typeof content !== 'string' || !content.trim()) {
    return res.status(400).json({ error: 'Document content is required.' });
  }
  if (content.length > 500000) {
    return res.status(413).json({ error: 'Document content is too large (max 500 KB text).' });
  }

  try {
    const { buffer, mime, filename } = await generateDocumentBuffer({
      type,
      template: String(template),
      title: String(title).slice(0, 140),
      content,
    });
    res.setHeader('Content-Type', mime);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to generate document.' });
  }
}
