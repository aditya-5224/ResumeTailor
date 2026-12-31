const env = require('../../config/env');
const AppError = require('../../shared/errors/app-error');
const withTimeout = require('../../shared/utils/with-timeout');

function getDatasetUrl() {
  const datasetUrl = env.APIFY_JOBS_DATASET_URL || process.env.APIFY_DATASET_ITEMS_URL;
  if (!datasetUrl) {
    throw new AppError('Missing APIFY_JOBS_DATASET_URL for job search', 500);
  }

  return datasetUrl;
}

function normalizeJobItem(item = {}) {
  const title = item.title || item.jobTitle || item.position || item.positionName || '';
  const company = item.company || item.companyName || item.employerName || item.employer || 'Unknown Company';
  const location = item.location || item.city || item.region || item.remote || 'Remote';
  const url = item.url || item.link || item.jobUrl || item.applyUrl || item.externalApplyLink || item.sourceUrl || '';
  const snippet = item.snippet || item.description || item.summary || item.text || '';
  const source = item.source || 'apify';

  return {
    title: String(title).trim(),
    company: String(company).trim(),
    location: String(location).trim(),
    url: String(url).trim(),
    snippet: String(snippet).trim(),
    source: String(source).trim(),
    postedAt: item.postedAt || item.datePosted || item.publishedAt || null,
    salary: item.salary || item.compensation || item.pay || null,
  };
}

async function fetchJobsPage({ offset = 0, limit = env.JOBS_PAGE_SIZE }) {
  const url = new URL(getDatasetUrl());
  url.searchParams.set('offset', String(offset));
  url.searchParams.set('limit', String(limit));

  const response = await withTimeout(
    fetch(url, {
      headers: {
        Accept: 'application/json',
      },
    }),
    env.REQUEST_TIMEOUT_MS,
    'Apify dataset request timeout'
  );

  if (!response.ok) {
    throw new AppError(`Apify dataset failed with status ${response.status}`, 502);
  }

  const payload = await response.json();
  const items = Array.isArray(payload) ? payload : payload?.items || payload?.data || [];

  return items.map(normalizeJobItem).filter((job) => job.title && job.url);
}

module.exports = {
  fetchJobsPage,
  normalizeJobItem,
};
