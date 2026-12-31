const cron = require('node-cron');
const env = require('../../config/env');
const logger = require('../../shared/logger/logger');
const { warmJobSearchCache } = require('./jobs.service');

const defaultWarmPayloads = [
  {
    fields: {
      SKILLS: 'React, Node.js, JavaScript',
      OBJECTIVE: 'Software Engineer Intern',
      DESIGNATION: 'Software Engineer Intern',
    },
    resumeText: 'Intern candidate with JavaScript, React, and Node.js project experience.',
  },
  {
    fields: {
      SKILLS: 'Java, Spring Boot, SQL',
      OBJECTIVE: 'Backend Developer Fresher',
      DESIGNATION: 'Backend Developer',
    },
    resumeText: 'Fresher backend candidate with Java, Spring Boot, and SQL coursework.',
  },
];

function startJobsRefreshCron() {
  if (!env.JOBS_REFRESH_ENABLED) {
    logger.info('Jobs refresh cron disabled by configuration.');
    return null;
  }

  if (!cron.validate(env.JOBS_REFRESH_CRON)) {
    logger.warn('Invalid cron expression for jobs refresh. Skipping schedule.', {
      expression: env.JOBS_REFRESH_CRON,
    });
    return null;
  }

  const task = cron.schedule(env.JOBS_REFRESH_CRON, async () => {
    try {
      logger.info('Starting jobs cache warmup run.');
      await warmJobSearchCache(defaultWarmPayloads);
      logger.info('Completed jobs cache warmup run.');
    } catch (error) {
      logger.warn('Jobs cache warmup run failed', { message: error.message });
    }
  });

  logger.info('Jobs refresh cron scheduled', {
    expression: env.JOBS_REFRESH_CRON,
  });

  return task;
}

module.exports = {
  startJobsRefreshCron,
};
