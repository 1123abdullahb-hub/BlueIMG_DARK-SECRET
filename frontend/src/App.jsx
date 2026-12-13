import { useEffect, useState } from 'react';
import Dashboard from './pages/Dashboard.jsx';

export default function App() {
  const [showSplash, setShowSplash] = useState(() => (
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ));

  useEffect(() => {
    if (!showSplash) return undefined;
    const timer = window.setTimeout(() => {
      setShowSplash(false);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [showSplash]);

  useEffect(() => {
    const handleShortcut = (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.target instanceof HTMLElement && (
        event.target.isContentEditable || event.target.closest('input, textarea, select, [contenteditable="true"]')
      )) return;
      const targetId = { w: 'workspace', a: 'analysis-panel' }[event.key.toLowerCase()];
      if (!targetId) return;
      event.preventDefault();
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  const dismissSplash = () => {
    setShowSplash(false);
  };

  return (
    <div className="app-shell">
      {showSplash && (
        <div className="splash-screen" role="status" aria-label="Opening BlueIMJ">
          <div className="splash-content">
            <div className="splash-impact" aria-hidden="true">
              <span className="splash-drop" />
              <span className="impact-ring ring-one" />
              <span className="impact-ring ring-two" />
              <span className="impact-spray spray-one" />
              <span className="impact-spray spray-two" />
              <span className="impact-spray spray-three" />
              <span className="impact-spray spray-four" />
            </div>
            <p className="splash-kicker">UNDERWATER IMAGE STUDIO</p>
            <h1>Blue<span>IMJ</span></h1>
            <p className="splash-caption">A clearer view beneath the surface</p>
          </div>
          <div className="splash-water" aria-hidden="true"><span /><span /><span /></div>
          <button type="button" className="splash-skip" onClick={dismissSplash}>Skip intro</button>
        </div>
      )}
      <header className="topbar">
        <a className="brand" href="#top" aria-label="BlueIMJ home">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 48 48" fill="none">
              <path d="M24 4.5 40 11v11.2c0 10.1-6.8 17.4-16 21.3C14.8 39.6 8 32.3 8 22.2V11l16-6.5Z" fill="url(#brand-gradient)" />
              <path d="M13 25c4.2-4.2 8.4-4.2 12.6 0s8.4 4.2 12.6 0M15.5 31c3.4-3.1 6.8-3.1 10.2 0s6.8 3.1 10.2 0" stroke="#E4FFF5" strokeWidth="2" strokeLinecap="round" />
              <circle cx="30.5" cy="16.5" r="2.4" fill="#D6FFF1" />
              <defs><linearGradient id="brand-gradient" x1="8" y1="5" x2="40" y2="44" gradientUnits="userSpaceOnUse"><stop stopColor="#2B9D91" /><stop offset="1" stopColor="#0B5262" /></linearGradient></defs>
            </svg>
          </span>
          <span className="brand-copy"><strong>Blue<span>IMJ</span></strong><small>UNDERWATER IMAGE STUDIO</small></span>
        </a>
        <div className="masthead-status"><span className="status-dot" /><span><strong>READY</strong><small>LOCAL IMAGE STUDIO</small></span></div>
      </header>
      <Dashboard />
      <footer className="site-footer">
        <span>BlueIMJ <span className="footer-separator">/</span> UNDERWATER IMAGE ENHANCEMENT</span>
        <span>Classical enhancement · Before / after comparison</span>
      </footer>
    </div>
  );
}
