import React, { useState, useEffect, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate, Navigate } from 'react-router-dom';
import { ResumeInputForm } from './components/ResumeInputForm';
import ResumeEditor from './components/editor/ResumeEditor';
import About from './components/pages/About';
import Contact from './components/pages/Contact';
import { tailorResume } from './services/geminiService';
import { readResumeFile } from './utils/readResumeFile';
import Navbar from './components/Navbar/Navbar';
import Footer from './components/layout/Footer';
import './styles/global.css';
import './styles/layout.css';

const AppState = {
  Idle: 'IDLE',
  ProcessingFile: 'PROCESSING_FILE',
  Generating: 'GENERATING',
  Success: 'SUCCESS',
  Error: 'ERROR',
};

const SESSION_KEY = 'ai-resume-tailor-session-v2';
const DEFAULT_OPTIONS = { template: 'classic', maxPages: 1 };

function loadSession() {
  try {
    const saved = localStorage.getItem(SESSION_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch (error) {
    return null;
  }
}

const AppContent = () => {
  const [resumeText, setResumeText] = useState(() => localStorage.getItem('ai-resume-tailor-resume') || '');
  const [fileName, setFileName] = useState(null);
  const [jobDescription, setJobDescription] = useState('');
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [session, setSession] = useState(loadSession);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [appState, setAppState] = useState(AppState.Idle);
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      localStorage.getItem('theme') === 'dark' ||
      (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)
    );
  });

  const navigate = useNavigate();

  useEffect(() => {
    try {
      localStorage.setItem('ai-resume-tailor-resume', resumeText);
    } catch (e) { /* storage full: ignore */ }
  }, [resumeText]);

  useEffect(() => {
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) { /* ignore */ }
  }, [session]);

  useEffect(() => {
    document.body.classList.toggle('dark-mode', darkMode);
    document.body.classList.toggle('light-mode', !darkMode);
    localStorage.setItem('theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const toggleDarkMode = useCallback(() => setDarkMode((prev) => !prev), []);

  const handleFileUpload = async (file) => {
    if (!file) {
      setError({ message: 'No file selected.' });
      setAppState(AppState.Error);
      return;
    }
    if (!/\.(docx|txt|md)$/i.test(file.name)) {
      setError({ message: 'Invalid file type. Please upload a .docx, .txt, or .md file.' });
      setAppState(AppState.Error);
      setResumeText('');
      setFileName(null);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError({ message: 'The file is larger than 10MB. Please choose a smaller file.' });
      setAppState(AppState.Error);
      setResumeText('');
      setFileName(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    setAppState(AppState.ProcessingFile);
    try {
      const text = await readResumeFile(file);
      if (text.length < 30) throw new Error('The file looks empty.');
      setResumeText(text);
      setFileName(file.name);
      setAppState(AppState.Idle);
    } catch (err) {
      console.error('Error reading resume file:', err);
      setError({ message: 'Could not read that file. It may be corrupted or password protected.' });
      setAppState(AppState.Error);
      setResumeText('');
      setFileName(null);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = useCallback(async () => {
    if (!resumeText.trim()) {
      setError({ message: 'Please upload your details as a .docx file first.' });
      setAppState(AppState.Error);
      return;
    }

    setIsLoading(true);
    setError(null);
    setAppState(AppState.Generating);
    try {
      const result = await tailorResume({ resumeText, jobDescription, settings: options });
      setSession({
        resume: result.resume,
        settings: result.settings,
        level: result.level,
        keywords: result.keywords,
        gaps: result.gaps,
        changeNotes: result.changeNotes,
        roleTitle: result.roleTitle,
        ats: result.ats,
        jobDescription,
        // untouched AI version, so "Reset" can restore it
        original: { resume: result.resume, settings: result.settings },
      });
      setAppState(AppState.Success);
      navigate('/results');
    } catch (err) {
      console.error('Error tailoring resume:', err);
      setError({ message: err.message || 'Failed to generate resume.' });
      setAppState(AppState.Error);
    } finally {
      setIsLoading(false);
    }
  }, [resumeText, jobDescription, options, navigate]);

  return (
    <div className={`app-container ${darkMode ? 'dark-mode' : 'light-mode'}`} style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div className="pattern-background" />
      <Navbar darkMode={darkMode} toggleDarkMode={toggleDarkMode} />
      <div className="page-content" style={{ flex: 1, marginTop: '70px', paddingBottom: '60px' }}>
        <Routes>
          <Route
            path="/"
            element={
              <div className="app-content">
                <div className="content-wrapper">
                  <ResumeInputForm
                    fileName={fileName}
                    resumeText={resumeText}
                    jobDescription={jobDescription}
                    setJobDescription={setJobDescription}
                    options={options}
                    setOptions={setOptions}
                    isLoading={isLoading}
                    error={error}
                    appState={appState}
                    handleSubmit={handleSubmit}
                    handleFileUpload={handleFileUpload}
                    hasSession={Boolean(session)}
                    onResume={() => navigate('/results')}
                  />
                </div>
              </div>
            }
          />
          <Route
            path="/results"
            element={
              session ? (
                <ResumeEditor
                  session={session}
                  onSessionChange={setSession}
                  resumeText={resumeText}
                  onBack={() => navigate('/')}
                />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
        </Routes>
      </div>
      <Footer darkMode={darkMode} />
    </div>
  );
};

export default function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}
