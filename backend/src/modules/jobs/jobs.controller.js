const AppError = require('../../shared/errors/app-error');
const { ok } = require('../../shared/utils/api-response');
const { jobsSearchSchema } = require('./jobs.validator');
const jobsService = require('./jobs.service');

async function searchJobs(req, res) {
  const parsed = jobsSearchSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError('Invalid request body for jobs search', 400, parsed.error.flatten());
  }

  const result = await jobsService.searchJobs(parsed.data);
  res.status(200).json(ok(result));
}

module.exports = {
  searchJobs,
};
