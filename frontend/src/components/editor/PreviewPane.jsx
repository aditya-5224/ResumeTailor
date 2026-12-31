import React, { useEffect, useMemo, useRef, useState } from 'react';
import { fetchPreviewHtml } from '../../services/geminiService';
import { useDebounced } from './useDebounced';

const PAPER_WIDTH = 820; // iframe width in px (A4 = 794px + breathing room)

/**
 * Live, pixel-accurate preview. The HTML comes from the SAME renderer that produces the PDF,
 * so what you see here is what you download.
 */
export function PreviewPane({ resume, settings, level, onFit }) {
  const iframeRef = useRef(null);
  const wrapRef = useRef(null);
  const [html, setHtml] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [height, setHeight] = useState(1123);
  const [containerWidth, setContainerWidth] = useState(PAPER_WIDTH);
  const [manualZoom, setManualZoom] = useState(null); // null = fit to width

  const payload = useMemo(() => ({ resume, settings, level }), [resume, settings, level]);
  const debounced = useDebounced(payload, 350);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    fetchPreviewHtml(debounced, { signal: controller.signal })
      .then((result) => {
        setHtml(result);
        setError('');
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err.message || 'Preview failed');
        setLoading(false);
      });
    return () => controller.abort();
  }, [debounced]);

  useEffect(() => {
    const onMessage = (event) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (event.data?.type !== 'resume-fit') return;
      setHeight(Math.max(600, event.data.height || 1123));
      onFit?.(event.data);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onFit]);

  useEffect(() => {
    if (!wrapRef.current) return undefined;
    const observer = new ResizeObserver((entries) => setContainerWidth(entries[0].contentRect.width));
    observer.observe(wrapRef.current);
    return () => observer.disconnect();
  }, []);

  const fitZoom = Math.min(1.25, Math.max(0.4, (containerWidth - 8) / PAPER_WIDTH));
  const zoom = manualZoom ?? fitZoom;
  const step = (delta) => setManualZoom(Math.min(1.6, Math.max(0.4, +(zoom + delta).toFixed(2))));

  return (
    <div className="preview-pane">
      <div className="preview-toolbar">
        <span className="preview-title">Live preview <small>(exactly what the PDF will look like)</small></span>
        <div className="zoom-controls">
          <button type="button" onClick={() => step(-0.1)} aria-label="Zoom out">−</button>
          <span>{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => step(0.1)} aria-label="Zoom in">+</button>
          <button type="button" className={manualZoom === null ? 'active' : ''} onClick={() => setManualZoom(null)}>Fit</button>
        </div>
      </div>

      <div className="preview-scroll" ref={wrapRef}>
        {error && <div className="preview-error">Preview unavailable: {error}</div>}
        <div style={{ width: PAPER_WIDTH * zoom, height: height * zoom, margin: '0 auto', position: 'relative' }}>
          {html && (
            <iframe
              ref={iframeRef}
              title="Resume preview"
              sandbox="allow-scripts"
              srcDoc={html}
              style={{
                width: PAPER_WIDTH,
                height,
                border: 0,
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
                opacity: loading ? 0.65 : 1,
                transition: 'opacity .15s',
              }}
            />
          )}
          {loading && <div className="preview-spinner" aria-label="Updating preview" />}
        </div>
      </div>
    </div>
  );
}
