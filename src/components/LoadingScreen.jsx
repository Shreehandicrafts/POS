import { useEffect, useRef } from 'react';
import logo from '../assets/logo.png';
import { useStore } from '../store/useStore';

export default function LoadingScreen({ onDone }) {
  const ref = useRef();
  const settings = useStore((s) => s.settings);
  const logoSrc = settings.logo || logo;

  useEffect(() => {
    const t = setTimeout(() => {
      if (ref.current) ref.current.classList.add('fade-out');
      setTimeout(onDone, 650);
    }, 3600);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <div className="loading-screen" ref={ref}>
      <div className="loading-brand">
        <img src={logoSrc} alt="Shree Handicrafts Logo" className="loading-logo" />
        <div className="loading-name">Shree Handicrafts</div>
        <div className="loading-tagline">BRINGS POSITIVE VIBES TO YOUR HOME</div>
        <div className="loading-bar-wrap">
          <div className="loading-bar" />
        </div>
      </div>
    </div>
  );
}
