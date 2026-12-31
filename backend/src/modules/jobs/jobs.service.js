const cache = require('../../shared/utils/cache');
const env = require('../../config/env');
const jobsProvider = require('./jobs.provider');
const {
  extractSkills,
  inferRole,
  inferExperienceLevel,
  normalizeJobResult,
  deduplicateByUrl,
} = require('./jobs.utils');

function createCacheKey(payload) {
  const text = JSON.stringify(payload);
  return Buffer.from(text).toString('base64').slice(0, 160);
}

function scoreJob(job, resumeProfile) {
  const content = [job.title, job.company, job.location, job.snippet].join(' ').toLowerCase();
  const matchedSkills = resumeProfile.skills.filter((skill) => content.includes(skill.toLowerCase()));
  const roleMatches = resumeProfile.role
    .toLowerCase()
    .split(/\s+/)
    .filter((part) => part.length > 2)
    .filter((part) => content.includes(part));

  let score = 0.25;
  score += Math.min(0.35, matchedSkills.length * 0.12);
  score += Math.min(0.2, roleMatches.length * 0.06);

  const experienceHints = {
    'intern/fresher': ['intern', 'fresher', 'graduate', 'junior'],
    'entry level': ['entry', 'junior', 'associate', 'trainee'],
    junior: ['junior', 'associate', 'mid-level', 'mid level'],
    'mid level': ['mid-level', 'mid level', 'intermediate'],
    senior: ['senior', 'lead', 'principal', 'staff'],
  };

  const hintTerms = experienceHints[resumeProfile.experienceLevel.toLowerCase()] || [];
  const experienceMatch = hintTerms.some((term) => content.includes(term));
  if (experienceMatch) {
    score += 0.1;
  }

  if (/remote/.test(content)) {
    score += 0.03;
  }

  const clipped = Math.max(0, Math.min(1, score));
  const reasonParts = [];

  if (matchedSkills.length) {
    reasonParts.push(`Matches skills: ${matchedSkills.slice(0, 3).join(', ')}`);
  }

  if (roleMatches.length) {
    reasonParts.push(`Aligns with role: ${resumeProfile.role}`);
  }

  if (experienceMatch) {
    reasonParts.push(`Fits ${resumeProfile.experienceLevel.toLowerCase()} level`);
  }

  if (!reasonParts.length) {
    reasonParts.push('Broad role match from the Apify dataset');
  }

  return {
    ...job,
    matchScore: Number(clipped.toFixed(2)),
    reason: reasonParts.join(' | '),
  };
}

async function searchJobs({ fields, resumeText, page = 1, pageSize = env.JOBS_PAGE_SIZE }) {
  const role = inferRole(fields, resumeText);
  const skills = extractSkills(fields);
  const experienceLevel = inferExperienceLevel(resumeText, fields);
  const offset = (page - 1) * pageSize;

  const resumeProfile = {
    role,
    experienceLevel,
    skills,
    evidence: [fields.OBJECTIVE, fields.DESIGNATION, resumeText.slice(0, 1200)].filter(Boolean).join(' | ').replace(/\s+/g, ' ').trim(),
  };

  const cacheKey = createCacheKey({ role, skills, experienceLevel, page, pageSize, resumeText: resumeText.slice(0, 300) });
  const cached = await cache.get(cacheKey);
  if (cached) return cached;

  const fetchedJobs = await jobsProvider.fetchJobsPage({ offset, limit: pageSize });
  const normalizedJobs = fetchedJobs
    .map(normalizeJobResult)
    .filter((job) => job.url && job.title);
  const deduplicatedJobs = deduplicateByUrl(normalizedJobs);
  const rankedJobs = deduplicatedJobs
    .map((job) => scoreJob(job, resumeProfile))
    .sort((a, b) => b.matchScore - a.matchScore);

  const response = {
    jobs: rankedJobs.map((job) => ({
      title: job.title,
      company: job.company,
      location: job.location,
      matchScore: job.matchScore,
      reason: job.reason,
      url: job.url,
      source: job.source,
      snippet: job.snippet,
      postedAt: job.postedAt,
      salary: job.salary,
    })),
    meta: {
      role,
      experienceLevel,
      skills,
      page,
      pageSize,
      offset,
      totalFetched: fetchedJobs.length,
      returned: rankedJobs.length,
      hasMore: fetchedJobs.length === pageSize,
      source: 'apify',
    },
  };

  await cache.set(cacheKey, response, env.JOBS_CACHE_TTL_MS);
  return response;
}

async function warmJobSearchCache(payloads = []) {
  for (const payload of payloads) {
    // Warmup is intentionally best-effort.
    // Any failures are handled by the caller scheduler.
    // eslint-disable-next-line no-await-in-loop
    await searchJobs(payload);
  }
}

module.exports = {
  searchJobs,
  warmJobSearchCache,
};
