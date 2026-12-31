const AppError = require('../../shared/errors/app-error');
const { tailorResumeSchema, resumePayload, atsScoreSchema } = require('./resume.validator');
const resumeService = require('./resume.service');

function fileNameFor(resume, ext) {
  const base = (resume?.basics?.name || 'resume').replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '') || 'resume';
  return `${base}_Resume.${ext}`;
}

async function healthCheck(req, res) {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'ai-resume-tailor-backend',
  });
}

async function tailorResume(req, res) {
  const parsed = tailorResumeSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError('Please upload a resume with some content (resumeText is required).', 400, parsed.error.issues);
  }

  const result = await resumeService.tailorResume(parsed.data.resumeText, parsed.data.jobDescription, parsed.data.settings);
  res.json({ success: true, data: result, ...result });
}

async function renderPreview(req, res) {
  const parsed = resumePayload.safeParse(req.body);
  if (!parsed.success) throw new AppError('Invalid resume payload', 400, parsed.error.issues);

  const html = resumeService.renderPreview(parsed.data.resume, parsed.data.settings, parsed.data.level);
  res.type('html').send(html);
}

async function downloadResumePdf(req, res) {
  const parsed = resumePayload.safeParse(req.body);
  if (!parsed.success) throw new AppError('Invalid resume payload', 400, parsed.error.issues);

  const { buffer, pages } = await resumeService.buildPdf(parsed.data.resume, parsed.data.settings, parsed.data.level);

  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${fileNameFor(parsed.data.resume, 'pdf')}"`,
    'Content-Length': buffer.length,
    'X-Resume-Pages': String(pages ?? ''),
    'Access-Control-Expose-Headers': 'X-Resume-Pages, Content-Disposition',
  });
  res.send(buffer);
}

async function downloadResumeDocx(req, res) {
  const parsed = resumePayload.safeParse(req.body);
  if (!parsed.success) throw new AppError('Invalid resume payload', 400, parsed.error.issues);

  const buffer = await resumeService.buildDocx(parsed.data.resume, parsed.data.settings, parsed.data.level);

  res.set({
    'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'Content-Disposition': `attachment; filename="${fileNameFor(parsed.data.resume, 'docx')}"`,
    'Content-Length': buffer.length,
    'Access-Control-Expose-Headers': 'Content-Disposition',
  });
  res.send(buffer);
}

async function atsScore(req, res) {
  const parsed = atsScoreSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError('Invalid ATS payload', 400, parsed.error.issues);

  const { resume, ...options } = parsed.data;
  res.json({ success: true, data: resumeService.atsScore(resume, options) });
}

module.exports = {
  healthCheck,
  tailorResume,
  renderPreview,
  downloadResumePdf,
  downloadResumeDocx,
  atsScore,
};
