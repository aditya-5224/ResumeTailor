const app = require('./app');
const env = require('../../config/env');
const logger = require('../../shared/logger/logger');
const { startJobsRefreshCron } = require('../../modules/jobs/jobs.cron');

function startServer() {
  app.listen(env.PORT, () => {
    logger.info(`Server is running on port ${env.PORT}`);
    startJobsRefreshCron();
  });
}

module.exports = {
  startServer,
};
