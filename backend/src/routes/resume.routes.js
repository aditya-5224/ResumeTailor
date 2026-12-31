const express = require('express');
const rateLimit = require('express-rate-limit');
const asyncHandler = require('../shared/utils/async-handler');
const resumeController = require('../modules/resume/resume.controller');

const router = express.Router();

// Live preview + ATS score are called while the user types (debounced), so they get a higher ceiling.
const liveLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 90,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, data: null, error: { message: 'Too many live updates. Please slow down for a moment.' } },
});

// Tailoring calls the paid LLM; keep it tighter.
const tailorLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, data: null, error: { message: 'Tailoring limit reached. Please try again in a few minutes.' } },
});

router.get('/test', asyncHandler(resumeController.healthCheck));
router.post('/tailor-resume', tailorLimiter, asyncHandler(resumeController.tailorResume));
router.post('/resume/preview', liveLimiter, asyncHandler(resumeController.renderPreview));
router.post('/resume/ats-score', liveLimiter, asyncHandler(resumeController.atsScore));
router.post('/resume/pdf', asyncHandler(resumeController.downloadResumePdf));
router.post('/resume/docx', asyncHandler(resumeController.downloadResumeDocx));
// legacy alias kept so old clients keep working
router.post('/download-resume-pdf', asyncHandler(resumeController.downloadResumePdf));

module.exports = router;
