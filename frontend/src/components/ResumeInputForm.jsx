import React, { useState, useCallback, useRef } from 'react';
import { UploadIcon } from './icons/EditorIcons';
import { CheckCircleIcon } from './icons/StatusIcons';
import { ClassicLoader } from './ClassicLoader';
import { LoadingOverlay } from './LoadingOverlay';
import './ResumeInputForm.css';

export function ResumeInputForm({
  fileName: uploadedName,
  resumeText,
  handleFileUpload,
  jobDescription,
  setJobDescription,
  options,
  setOptions,
  handleSubmit,
  isLoading,
  error,
  appState,
  hasSession,
  onResume
}) {
  const [fileName, setFileName] = useState(uploadedName || (resumeText ? 'Previously uploaded resume' : null));
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const handleFileChange = useCallback((event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      setFileName(file.name);
      handleFileUpload(file);
    }
  }, [handleFileUpload]);

  const handleDragOver = useCallback((event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      setFileName(file.name);
      handleFileUpload(file);
    }
  }, [handleFileUpload]);

  const handleUploadKeyDown = useCallback((event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      fileInputRef.current?.click();
    }
  }, []);

  const isProcessingFile = appState === 'PROCESSING_FILE';
  const isFileUploaded = !!fileName && !isProcessingFile && appState !== 'ERROR';

  return (
    <>
      <LoadingOverlay 
        isVisible={isLoading} 
        text="Reading your details and building your resume..." 
        size="large" 
      />
      
      <div className="resume-form-container">
        <div className="resume-form">
          <div className="form-grid">
            <div className="form-section upload-section">
              <label htmlFor="resume-upload" className="form-label">
                Upload Your Details / Resume (.docx)
              </label>
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={handleUploadKeyDown}
                role="button"
                tabIndex={0}
                className={`upload-area ${isDragging ? 'shine-effect' : ''}`}
              >
                <input
                  type="file"
                  className="hidden"
                  accept=".docx,.txt,.md"
                  onChange={handleFileChange}
                  onClick={(event) => event.stopPropagation()}
                  ref={fileInputRef}
                  id="resume-upload"
                />
                {isProcessingFile ? (
                  <div className="upload-content">
                    <UploadIcon className="upload-icon spinning" />
                    <p className="upload-text">Processing file...</p>
                  </div>
                ) : isFileUploaded ? (
                  <div className="upload-content">
                    <CheckCircleIcon className="upload-icon success" />
                    <p className="upload-text">File ready: {fileName}</p>
                    <p className="upload-subtitle">Click anywhere to change</p>
                  </div>
                ) : (
                  <div className="upload-content">
                    <UploadIcon className="upload-icon" />
                    <div className="upload-text-container">
                      <p className="upload-text">
                        Drag and drop your resume here, or{' '}
                        <span className="upload-link">click to browse</span>
                      </p>
                      <p className="upload-subtitle">DOCX (or TXT) up to 10MB. Any layout works; we rebuild it.</p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="form-section description-section">
              <label htmlFor="job-description" className="form-label">
                Job Description <span style={{ fontWeight: 400, opacity: 0.7 }}>(optional, enables keyword tailoring + ATS match)</span>
              </label>
              <div className="job-description-container">
                <textarea
                  id="job-description"
                  className="job-description-input"
                  placeholder="Paste the job description here to tailor keywords, or leave empty to just format your resume..."
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="options-row" style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center', margin: '0.5rem 0 1rem' }}>
            <label style={{ fontSize: '0.85rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              Template
              <select value={options.template} onChange={(e) => setOptions({ ...options, template: e.target.value })}>
                <option value="classic">Classic (Times, centered)</option>
                <option value="modern">Modern (Calibri)</option>
                <option value="compact">Compact (Arial, tight)</option>
              </select>
            </label>
            <label style={{ fontSize: '0.85rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              Length
              <select value={options.maxPages} onChange={(e) => setOptions({ ...options, maxPages: Number(e.target.value) })}>
                <option value={1}>1 page</option>
                <option value={2}>Up to 2 pages</option>
              </select>
            </label>
          </div>

          <div className="button-container">
            {error && (
              <div className="error-message">
                {error.message}
              </div>
            )}
            
            <button
              onClick={handleSubmit}
              disabled={isLoading || !resumeText.trim()}
              className="tailor-button"
            >
              {isLoading ? (
                <ClassicLoader size="small" text="" variant="ring" />
              ) : (
                jobDescription.trim() ? 'Tailor Resume' : 'Build Resume'
              )}
            </button>
            {hasSession && (
              <button type="button" className="tailor-button" style={{ background: 'transparent', color: 'var(--accent-color)', border: '1px solid var(--accent-color)' }} onClick={onResume}>
                Continue editing last resume
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
