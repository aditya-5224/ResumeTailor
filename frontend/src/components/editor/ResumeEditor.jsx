import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { downloadResume, fetchAtsScore } from '../../services/geminiService';
import { EditorForm } from './EditorForm';
import { DesignPanel } from './DesignPanel';
import { AtsPanel } from './AtsPanel';
import { PreviewPane } from './PreviewPane';
import { MatchingJobs } from './MatchingJobs';
import { useDebounced } from './useDebounced';
import './editor.css';

const TABS = [
  { id: 'edit', label: 'Edit' },
  { id: 'design', label: 'Design' },
  { id: 'ats', label: 'ATS Score' },
  { id: 'jobs', label: 'Jobs' },
];

const HISTORY_LIMIT = 60;
const COALESCE_MS = 900;

export default function ResumeEditor({ session, onSessionChange, onBack, resumeText }) {
  const [tab, setTab] = useState('edit');
  const [mobileView, setMobileView] = useState('edit'); // edit | preview (small screens)
  const [fit, setFit] = useState(null);
  const [ats, setAts] = useState(session.ats || null);
  const [atsLoading, setAtsLoading] = useState(false);
  const [downloading, setDownloading] = useState('');
  const [toast, setToast] = useState(null);

  const past = useRef([]);
  const future = useRef([]);
  const lastPush = useRef(0);
  const [, force] = useState(0);

  const { resume, settings, level, keywords = [], jobDescription = '' } = session;

  /* ---------- state changes with undo/redo ---------- */
  const commit = useCallback(
    (patch, { coalesce = true } = {}) => {
      const now = Date.now();
      if (!coalesce || now - lastPush.current > COALESCE_MS) {
        past.current.push({ resume: session.resume, settings: session.settings });
        if (past.current.length > HISTORY_LIMIT) past.current.shift();
      }
      lastPush.current = now;
      future.current = [];
      onSessionChange((current) => ({ ...current, ...patch }));
      force((n) => n + 1);
    },
    [onSessionChange, session.resume, session.settings]
  );

  const undo = () => {
    const previous = past.current.pop();
    if (!previous) return;
    future.current.push({ resume: session.resume, settings: session.settings });
    onSessionChange((current) => ({ ...current, ...previous }));
    lastPush.current = 0;
    force((n) => n + 1);
  };

  const redo = () => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push({ resume: session.resume, settings: session.settings });
    onSessionChange((current) => ({ ...current, ...next }));
    lastPush.current = 0;
    force((n) => n + 1);
  };

  const resetToAi = () => {
    if (!session.original) return;
    if (!window.confirm('Discard all your edits and go back to the version the AI generated?')) return;
    commit({ resume: session.original.resume, settings: session.original.settings }, { coalesce: false });
  };

  useEffect(() => {
    const onKey = (event) => {
      const mod = event.ctrlKey || event.metaKey;
      if (!mod) return;
      if (event.key.toLowerCase() === 'z' && !event.shiftKey && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        event.preventDefault();
        undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  /* ---------- live ATS score ---------- */
  const atsPayload = useMemo(
    () => ({ resume, keywords, jobDescription, pageCount: fit?.pages, maxPages: settings.maxPages }),
    [resume, keywords, jobDescription, fit?.pages, settings.maxPages]
  );
  const debouncedAts = useDebounced(atsPayload, 800);

  useEffect(() => {
    const controller = new AbortController();
    setAtsLoading(true);
    fetchAtsScore(debouncedAts, { signal: controller.signal })
      .then((result) => {
        setAts(result);
        setAtsLoading(false);
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setAtsLoading(false);
      });
    return () => controller.abort();
  }, [debouncedAts]);

  /* ---------- downloads ---------- */
  const handleDownload = async (format) => {
    setDownloading(format);
    try {
      await downloadResume({ resume, settings, level }, format);
      setToast({ type: 'ok', text: `${format.toUpperCase()} downloaded.` });
    } catch (error) {
      setToast({ type: 'error', text: error.message || 'Download failed.' });
    } finally {
      setDownloading('');
    }
  };

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const overflow = fit?.overflow;
  const canUndo = past.current.length > 0;
  const canRedo = future.current.length > 0;
  const edited = session.original && JSON.stringify(session.original.resume) !== JSON.stringify(resume);

  return (
    <div className="editor-page">
      <div className="editor-topbar">
        <div className="topbar-left">
          <button type="button" className="btn ghost" onClick={onBack}>← New resume</button>
          <div className="topbar-title">
            <h2>Review &amp; edit your resume</h2>
            <span>Nothing is downloaded until you click Download.</span>
          </div>
        </div>
        <div className="topbar-right">
          <div className="score-chip" title="Live ATS estimate" onClick={() => setTab('ats')} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setTab('ats')}>
            <span className={`score-dot ${ats ? (ats.score >= 80 ? 'good' : ats.score >= 60 ? 'ok' : 'bad') : ''}`} />
            ATS {ats ? ats.score : '…'}
          </div>
          <div className="history-btns">
            <button type="button" className="btn ghost" onClick={undo} disabled={!canUndo} title="Undo">↶</button>
            <button type="button" className="btn ghost" onClick={redo} disabled={!canRedo} title="Redo">↷</button>
            {session.original && <button type="button" className="btn ghost" onClick={resetToAi} disabled={!edited} title="Back to AI version">Reset</button>}
          </div>
          <button type="button" className="btn" disabled={Boolean(downloading)} onClick={() => handleDownload('docx')}>
            {downloading === 'docx' ? 'Preparing…' : '⬇ Word'}
          </button>
          <button type="button" className="btn primary" disabled={Boolean(downloading)} onClick={() => handleDownload('pdf')}>
            {downloading === 'pdf' ? 'Preparing…' : '⬇ Download PDF'}
          </button>
        </div>
      </div>

      {overflow && (
        <div className="banner warn">
          Your resume is currently <strong>{fit.pages} pages</strong> but the limit is {settings.maxPages}. Trim the weakest
          bullets, switch to the Compact template, or allow 2 pages in the Design tab.
        </div>
      )}
      {fit && !overflow && fit.pages === 1 && fit.scale < 0.93 && (
        <div className="banner info">
          Type was reduced to {Math.round(fit.scale * 100)}% to fit one page. Trimming a few bullets will make it easier to read.
        </div>
      )}

      <div className="mobile-switch">
        <button type="button" className={mobileView === 'edit' ? 'active' : ''} onClick={() => setMobileView('edit')}>Edit</button>
        <button type="button" className={mobileView === 'preview' ? 'active' : ''} onClick={() => setMobileView('preview')}>Preview</button>
      </div>

      <div className="editor-layout">
        <aside className={`editor-left ${mobileView === 'edit' ? 'show' : ''}`}>
          <div className="tab-bar" role="tablist">
            {TABS.map((t) => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} type="button" className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
                {t.label}
                {t.id === 'ats' && ats && <span className="tab-badge">{ats.score}</span>}
              </button>
            ))}
          </div>
          <div className="tab-content">
            {tab === 'edit' && <EditorForm resume={resume} onChange={(next) => commit({ resume: next })} />}
            {tab === 'design' && (
              <DesignPanel settings={settings} onChange={(partial) => commit({ settings: { ...settings, ...partial } }, { coalesce: false })} />
            )}
            {tab === 'ats' && (
              <AtsPanel ats={ats} loading={atsLoading} gaps={session.gaps} changeNotes={session.changeNotes} />
            )}
            {tab === 'jobs' && <MatchingJobs resume={resume} resumeText={resumeText} />}
          </div>
        </aside>

        <main className={`editor-right ${mobileView === 'preview' ? 'show' : ''}`}>
          <PreviewPane resume={resume} settings={settings} level={level} onFit={setFit} />
        </main>
      </div>

      {toast && <div className={`toast ${toast.type}`} role="status">{toast.text}</div>}
    </div>
  );
}
