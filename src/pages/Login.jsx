import React, { useState } from 'react';
import { useStore } from '../store/useStore';
import logo from '../assets/logo.png';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  
  const login = useStore((s) => s.login);
  const settings = useStore((s) => s.settings) || {};
  const logoSrc = settings.logo || logo;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) return setErrorMsg('Please enter both email and password.');
    
    setLoading(true);
    setErrorMsg('');
    try {
      await login(email, password);
    } catch (err) {
      setErrorMsg(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container" style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      background: 'var(--bg)',
      color: 'var(--text)',
      fontFamily: 'var(--font-primary)'
    }}>
      <div className="login-card" style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: '16px',
        padding: '2.5rem',
        width: '100%',
        maxWidth: '420px',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.2)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '1.5rem'
      }}>
        <div style={{ textAlign: 'center' }}>
          <img 
            src={logoSrc} 
            alt="Logo" 
            style={{ width: '80px', height: '80px', objectFit: 'contain', marginBottom: '1rem' }} 
            onError={(e) => (e.target.style.display = 'none')}
          />
          <h1 style={{ 
            fontFamily: 'Cinzel, serif', 
            fontSize: '1.8rem', 
            color: 'var(--gold)', 
            margin: 0,
            textTransform: 'uppercase'
          }}>
            Shree Handicrafts
          </h1>
          <p style={{ 
            fontSize: '0.85rem', 
            color: 'var(--text-secondary)', 
            marginTop: '0.5rem',
            letterSpacing: '1px'
          }}>
            SYSTEM ACCESS
          </p>
        </div>

        {errorMsg && (
          <div style={{
            background: 'rgba(255, 60, 60, 0.1)',
            color: '#ff4d4d',
            padding: '0.75rem',
            borderRadius: '8px',
            fontSize: '0.9rem',
            width: '100%',
            textAlign: 'center',
            border: '1px solid rgba(255, 60, 60, 0.2)'
          }}>
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-group">
            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Email Account</label>
            <input 
              type="email" 
              className="input" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@shreehandicrafts.com"
              style={{ 
                width: '100%', 
                boxSizing: 'border-box',
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid var(--border)',
                borderRadius: '8px',
                padding: '0.8rem',
                color: 'var(--text)',
                outline: 'none',
                fontFamily: 'inherit'
              }}
              required
            />
          </div>
          <div className="form-group">
            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Secure Password</label>
            <input 
              type="password" 
              className="input" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={{ 
                width: '100%', 
                boxSizing: 'border-box',
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid var(--border)',
                borderRadius: '8px',
                padding: '0.8rem',
                color: 'var(--text)',
                outline: 'none',
                fontFamily: 'inherit'
              }}
              required
            />
          </div>
          
          <button 
            type="submit" 
            className="btn btn-gold" 
            style={{ 
              width: '100%', 
              marginTop: '1rem', 
              padding: '0.8rem',
              opacity: loading ? 0.7 : 1,
              pointerEvents: loading ? 'none' : 'auto'
            }}
          >
            {loading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
