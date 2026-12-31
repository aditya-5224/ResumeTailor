const express = require('express');
const resumeRoutes = require('./resume.routes');
const jobsRoutes = require('./jobs.routes');

const router = express.Router();

router.use('/api', resumeRoutes);
router.use('/api', jobsRoutes);

module.exports = router;
