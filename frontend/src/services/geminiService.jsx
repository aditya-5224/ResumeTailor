const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

async function readErrorMessage(response) {
  const contentType = response.headers.get('content-type') || '';
  try {
    if (contentType.includes('application/json')) {
      const payload = await response.json();
      const message = payload?.error?.message ?? payload?.error ?? payload?.message;
      if (typeof message === 'string' && message.trim()) return message;
    } else {
      const text = await response.text();
      if (text?.trim()) return text.trim().slice(0, 300);
    }
  } catch (error) {
    // fall through
  }
  return `Request failed with status ${response.status}`;
}

async function postJson(path, body, { signal } = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw new Error(await readErrorMessage(response));
  return response;
}

/** Raw resume text (+ optional JD) -> structured, tailored resume, keywords and first ATS score. */
export const tailorResume = async ({ resumeText, jobDescription, settings }) => {
  try {
    const response = await postJson('/api/tailor-resume', { resumeText, jobDescription, settings });
    const payload = await response.json();
    return payload.data || payload;
  } catch (error) {
    if (/503|Service Unavailable|high demand/i.test(error.message)) {
      throw new Error('The AI service is busy right now. Please try again in a few moments.');
    }
    throw new Error(error.message);
  }
};

/** Returns the exact HTML used for the PDF, so the on-screen preview is what you download. */
export const fetchPreviewHtml = async ({ resume, settings, level }, options) => {
  const response = await postJson('/api/resume/preview', { resume, settings, level }, options);
  return response.text();
};

export const fetchAtsScore = async ({ resume, keywords, jobDescription, pageCount, maxPages }, options) => {
  const response = await postJson(
    '/api/resume/ats-score',
    { resume, keywords, jobDescription, pageCount, maxPages },
    options
  );
  const payload = await response.json();
  return payload.data;
};

function saveBlob(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
}

function filenameFrom(response, fallback) {
  const header = response.headers.get('content-disposition') || '';
  const match = header.match(/filename="?([^";]+)"?/i);
  return match ? match[1] : fallback;
}

/** format: 'pdf' | 'docx' */
export const downloadResume = async ({ resume, settings, level }, format = 'pdf') => {
  const response = await postJson(`/api/resume/${format}`, { resume, settings, level });
  const blob = await response.blob();
  saveBlob(blob, filenameFrom(response, `resume.${format}`));
  return true;
};

export const searchMatchingJobs = async ({ fields, resumeText, page = 1, pageSize = 10 }) => {
  try {
    const response = await postJson('/api/jobs/search', { fields, resumeText, page, pageSize });
    const payload = await response.json();
    if (!payload.success) throw new Error(payload?.error?.message || 'Jobs API returned failure');
    return payload.data;
  } catch (error) {
    throw new Error(`Failed to search jobs: ${error.message}`);
  }
};
