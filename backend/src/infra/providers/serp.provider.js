const env = require('../../config/env');
const AppError = require('../../shared/errors/app-error');
const retryWithBackoff = require('../../shared/utils/retry');
const withTimeout = require('../../shared/utils/with-timeout');
const logger = require('../../shared/logger/logger');

function normalizeSerper(organic = []) {
  return organic.map((item) => ({
    title: item.title || '',
    link: item.link || '',
    snippet: item.snippet || '',
  }));
}

function normalizeSerpApi(organic = []) {
  return organic.map((item) => ({
    title: item.title || '',
    link: item.link || '',
    snippet: item.snippet || '',
  }));
}

async function searchWithSerper(query) {
  const response = await withTimeout(fetch('https://google.serper.dev/search', {
    method: 'POST',
    headers: {
      'X-API-KEY': env.SERPER_API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ q: query, num: 10 }),
  }), env.REQUEST_TIMEOUT_MS, 'Serper request timeout');

  if (!response.ok) {
    throw new AppError(`Serper API failed with status ${response.status}`, 502);
  }

  const payload = await response.json();
  return normalizeSerper(payload.organic || []);
}

async function searchWithSerpApi(query) {
  const url = new URL('https://serpapi.com/search.json');
  url.searchParams.set('engine', 'google');
  url.searchParams.set('q', query);
  url.searchParams.set('api_key', env.SERPAPI_API_KEY);

  const response = await withTimeout(fetch(url), env.REQUEST_TIMEOUT_MS, 'SerpAPI request timeout');
  if (!response.ok) {
    throw new AppError(`SerpAPI failed with status ${response.status}`, 502);
  }

  const payload = await response.json();
  return normalizeSerpApi(payload.organic_results || []);
}

async function searchGoogle(query) {
  const doSearch = async () => {
    if (env.SERPAPI_API_KEY) {
      try {
        return await searchWithSerpApi(query);
      } catch (error) {
        const fallbackEligible =
          env.SERPER_API_KEY &&
          (
            error?.status === 403 ||
            error?.status === 429 ||
            error?.status === 503 ||
            (error?.message || '').includes('timeout')
          );

        if (!fallbackEligible) {
          throw error;
        }

        logger.warn('SerpAPI failed, falling back to Serper', {
          query,
          message: error.message,
          status: error.status,
        });

        return searchWithSerper(query);
      }
    }

    if (env.SERPER_API_KEY) {
      return searchWithSerper(query);
    }

    throw new AppError('Missing SERPAPI_API_KEY or SERPER_API_KEY for job search', 500);
  };

  return retryWithBackoff(doSearch, {
    maxRetries: 2,
    initialDelayMs: 500,
    maxDelayMs: 4000,
    isRetryable: (error) => {
      const message = (error && error.message) || '';
      return message.includes('timeout') || message.includes('status 429') || message.includes('status 503');
    },
  });
}

module.exports = {
  searchGoogle,
};
