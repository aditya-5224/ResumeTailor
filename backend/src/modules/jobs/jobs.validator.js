const { z } = require('zod');

const jobsSearchSchema = z.object({
  fields: z.record(z.any()).default({}),
  resumeText: z.string().min(1, 'resumeText is required'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

module.exports = {
  jobsSearchSchema,
};
