const AppError = require('../../shared/errors/app-error');
const logger = require('../../shared/logger/logger');
const { generateStructuredText, defaultGenerationConfig } = require('../ai/ai.service');
const { buildTailorPrompt } = require('./resume.prompt');
const { normalizeResume, normalizeSettings } = require('./resume.schema');
const { renderResumeHtml } = require('./resume.render');
const { generateResumePdf, measureFit } = require('./resume.pdf');
const { generateResumeDocx } = require('./resume.docx');
const { scoreResume } = require('../ats/ats.service');
const { extractKeywordsFromText } = require('../ats/ats.keywords');

function extractJson(rawText) {
  if (!rawText) return null;
  const text = rawText.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  try {
    return JSON.parse(text);
  } catch (error) {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch (innerError) {
      return null;
    }
  }
}

function normalizeKeywords(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((k) => (typeof k === 'string' ? { term: k, importance: 2, type: 'hard' } : k))
    .filter((k) => k && typeof k.term === 'string' && k.term.trim())
    .map((k) => ({
      term: k.term.trim().slice(0, 80),
      importance: Math.min(3, Math.max(1, Number(k.importance) || 2)),
      type: ['hard', 'soft', 'tool', 'domain'].includes(k.type) ? k.type : 'hard',
    }))
    .slice(0, 40);
}

/**
 * Raw resume text (+ optional JD) -> structured, tailored resume + ATS analysis.
 */
async function tailorResume(resumeText, jobDescription, settingsInput = {}) {
  const settings = normalizeSettings(settingsInput);
  const prompt = buildTailorPrompt(resumeText, jobDescription, { maxPages: settings.maxPages });

  let parsed = null;
  // One retry if the model returns malformed JSON.
  for (let attempt = 0; attempt < 2 && !parsed; attempt += 1) {
    const rawText = await generateStructuredText(prompt, { ...defaultGenerationConfig, temperature: attempt ? 0 : 0.2 });
    parsed = extractJson(rawText);
    if (!parsed) logger.warn('Gemini returned invalid JSON', { attempt });
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new AppError('The AI did not return a valid resume. Please try again.', 502);
  }

  const resume = normalizeResume(parsed.resume || parsed);
  if (!resume.basics.name && !resume.experience.length && !resume.education.length && !resume.projects.length) {
    throw new AppError('Could not read any resume content. Check that the uploaded file contains your details.', 422);
  }

  const level = ['student', 'fresher', 'experienced'].includes(parsed.candidateLevel) ? parsed.candidateLevel : 'fresher';
  const finalSettings = normalizeSettings({ ...settingsInput, sectionOrder: settingsInput.sectionOrder }, level);

  let keywords = normalizeKeywords(parsed.jdAnalysis?.keywords);
  if (!keywords.length && jobDescription && jobDescription.trim()) {
    keywords = extractKeywordsFromText(jobDescription);
  }

  const ats = scoreResume(resume, { jobDescription, keywords, maxPages: finalSettings.maxPages });

  return {
    resume,
    settings: finalSettings,
    level,
    keywords,
    roleTitle: parsed.jdAnalysis?.roleTitle || '',
    gaps: Array.isArray(parsed.gaps) ? parsed.gaps.filter((g) => typeof g === 'string').slice(0, 8) : [],
    changeNotes: Array.isArray(parsed.changeNotes) ? parsed.changeNotes.filter((g) => typeof g === 'string').slice(0, 8) : [],
    ats,
  };
}

function renderPreview(resume, settings, level) {
  return renderResumeHtml(resume, settings, { mode: 'preview', level });
}

async function buildPdf(resume, settings, level) {
  return generateResumePdf(resume, settings, level);
}

async function buildDocx(resume, settings, level) {
  // Word has no auto-fit, so reuse the scale the PDF engine computed to keep both exports the same length.
  let scale = 1;
  try {
    const fit = await measureFit(resume, settings, level);
    scale = fit?.scale || 1;
  } catch (error) {
    logger.warn('Could not measure fit for DOCX; using default size', { message: error.message });
  }
  return generateResumeDocx(resume, settings, level, { scale });
}

function atsScore(resume, options) {
  return scoreResume(resume, options);
}

module.exports = {
  tailorResume,
  renderPreview,
  buildPdf,
  buildDocx,
  atsScore,
};
