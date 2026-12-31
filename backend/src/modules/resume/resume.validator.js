const { z } = require('zod');
const { TEMPLATES, SECTION_KEYS } = require('./resume.schema');

const settingsInput = z
  .object({
    template: z.enum(TEMPLATES).optional(),
    maxPages: z.coerce.number().int().min(1).max(3).optional(),
    sectionOrder: z.array(z.enum(SECTION_KEYS)).optional(),
    hiddenSections: z.array(z.enum(SECTION_KEYS)).optional(),
  })
  .default({});

const tailorResumeSchema = z.object({
  resumeText: z.string().min(30, 'resumeText is required').max(60000),
  // Job description is optional: without one we only structure + polish the resume.
  jobDescription: z.string().max(30000).optional().default(''),
  settings: settingsInput,
});

// resume objects are validated/normalised by resume.schema.normalizeResume (never throws)
const resumePayload = z.object({
  resume: z.record(z.any()),
  settings: settingsInput,
  level: z.enum(['student', 'fresher', 'experienced']).optional(),
});

const atsScoreSchema = z.object({
  resume: z.record(z.any()),
  jobDescription: z.string().max(30000).optional().default(''),
  keywords: z
    .array(
      z.object({
        term: z.string().max(80),
        importance: z.coerce.number().min(1).max(3).optional(),
        type: z.string().max(20).optional(),
      })
    )
    .max(60)
    .optional(),
  pageCount: z.coerce.number().int().min(0).max(10).optional(),
  maxPages: z.coerce.number().int().min(1).max(3).optional(),
});

module.exports = {
  tailorResumeSchema,
  resumePayload,
  atsScoreSchema,
};
