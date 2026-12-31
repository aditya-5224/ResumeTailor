const express = require('express');
const asyncHandler = require('../shared/utils/async-handler');
const jobsController = require('../modules/jobs/jobs.controller');

const router = express.Router();

router.post('/jobs/search', asyncHandler(jobsController.searchJobs));

module.exports = router;
