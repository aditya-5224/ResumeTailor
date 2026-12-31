import React, { useEffect, useMemo, useState } from 'react';
import { searchMatchingJobs } from '../../services/geminiService';
import './Jobs.css';

const BOOKMARKS_KEY = 'ai-resume-tailor-job-bookmarks';

function getBookmarks() {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

function persistBookmarks(bookmarks) {
  localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
}

const Jobs = ({ resumeText, tailoredResume }) => {
  const [jobs, setJobs] = useState([]);
  const [meta, setMeta] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [bookmarks, setBookmarks] = useState(getBookmarks);
  const [locationFilter, setLocationFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const resumeFields = tailoredResume?.fields || {};

  const searchJobs = async () => {
    if (!resumeText?.trim()) {
      setError('Upload a resume and generate tailored output before searching jobs.');
      return;
    }

    setError('');
    setIsLoading(true);
    try {
      const result = await searchMatchingJobs({
        fields: resumeFields,
        resumeText,
      });

      setJobs(result.jobs || []);
      setMeta(result.meta || null);
    } catch (err) {
      setError(err.message || 'Failed to fetch jobs.');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleBookmark = (job) => {
    const exists = bookmarks.some((item) => item.url === job.url);
    const next = exists
      ? bookmarks.filter((item) => item.url !== job.url)
      : [...bookmarks, job];

    setBookmarks(next);
    persistBookmarks(next);
  };

  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      const locationOk = locationFilter
        ? (job.location || '').toLowerCase().includes(locationFilter.toLowerCase())
        : true;
      const roleOk = roleFilter
        ? (job.title || '').toLowerCase().includes(roleFilter.toLowerCase())
        : true;
      return locationOk && roleOk;
    });
  }, [jobs, locationFilter, roleFilter]);

  useEffect(() => {
    persistBookmarks(bookmarks);
  }, [bookmarks]);

  return (
    <div className="jobs-page">
      <div className="jobs-container">
        <div className="jobs-header">
          <h1>AI Job Discovery</h1>
          <p>Discover and rank jobs matched to your resume profile.</p>
        </div>

        <div className="jobs-toolbar">
          <button className="jobs-search-button" onClick={searchJobs} disabled={isLoading}>
            {isLoading ? 'Searching jobs...' : 'Search Matching Jobs'}
          </button>

          <input
            className="jobs-filter-input"
            placeholder="Filter by location"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
          />

          <input
            className="jobs-filter-input"
            placeholder="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          />
        </div>

        {meta && (
          <div className="jobs-meta">
            <span><b>Role:</b> {meta.role}</span>
            <span><b>Experience:</b> {meta.experienceLevel}</span>
            <span><b>Unique jobs:</b> {meta.totalUnique}</span>
          </div>
        )}

        {error && <div className="jobs-error">{error}</div>}

        {!isLoading && filteredJobs.length === 0 && !error && (
          <div className="jobs-empty">No jobs found yet. Start by running a search.</div>
        )}

        <div className="jobs-grid">
          {filteredJobs.map((job) => {
            const isBookmarked = bookmarks.some((item) => item.url === job.url);
            return (
              <article key={job.url} className="job-card">
                <div className="job-card-top">
                  <h3>{job.title}</h3>
                  <span className="match-badge">{Math.round((job.matchScore || 0) * 100)}% match</span>
                </div>

                <p className="job-company">{job.company} • {job.location}</p>
                <p className="job-snippet">{job.reason || job.snippet}</p>

                <div className="job-actions">
                  <a className="apply-button" href={job.url} target="_blank" rel="noreferrer">
                    Apply
                  </a>
                  <button className="bookmark-button" onClick={() => toggleBookmark(job)}>
                    {isBookmarked ? 'Bookmarked' : 'Bookmark'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default Jobs;
