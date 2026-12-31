import React, { useState } from 'react';
import { searchMatchingJobs } from '../../services/geminiService';

export function MatchingJobs({ resume, resumeText }) {
  const [jobs, setJobs] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [started, setStarted] = useState(false);
  const [error, setError] = useState('');

  const load = async (nextPage, replace) => {
    setLoading(true);
    setError('');
    try {
      const data = await searchMatchingJobs({ fields: { resume }, resumeText: resumeText || '', page: nextPage, pageSize: 10 });
      setJobs((current) => (replace ? data.jobs || [] : [...current, ...(data.jobs || [])]));
      setPage(nextPage);
      setHasMore(Boolean(data.meta?.hasMore));
    } catch (err) {
      setError(err.message || 'Failed to load jobs.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="jobs-panel">
      {!started && (
        <div className="ats-card">
          <h4>Find matching jobs</h4>
          <p className="muted-text">Search openings ranked against your skills and target role.</p>
          <button type="button" className="btn primary" onClick={() => { setStarted(true); load(1, true); }}>Explore jobs</button>
        </div>
      )}
      {started && loading && jobs.length === 0 && <p className="muted-text">Searching and ranking jobs…</p>}
      {error && <p className="inline-error">{error}</p>}
      {started && !loading && !error && jobs.length === 0 && <p className="muted-text">No jobs found for this profile yet.</p>}
      <div className="jobs-grid">
        {jobs.map((job) => (
          <article className="job-card" key={job.url}>
            <div className="job-head">
              <h4>{job.title}</h4>
              <span className="job-score">{Math.round((job.matchScore || 0) * 100)}%</span>
            </div>
            <p className="job-meta">{job.company} • {job.location}</p>
            <p className="job-reason">{job.reason || job.snippet}</p>
            <a href={job.url} target="_blank" rel="noreferrer noopener" className="btn small">Apply ↗</a>
          </article>
        ))}
      </div>
      {jobs.length > 0 && hasMore && (
        <button type="button" className="btn" disabled={loading} onClick={() => load(page + 1, false)}>
          {loading ? 'Loading…' : 'Load more jobs'}
        </button>
      )}
    </div>
  );
}
