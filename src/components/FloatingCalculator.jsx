import React, { useState, useEffect, useRef } from 'react';
import { Calculator, X, GripHorizontal, Delete } from 'lucide-react';

export default function FloatingCalculator() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [result, setResult] = useState('');
  const [position, setPosition] = useState({ x: window.innerWidth - 300, y: 150 });
  const [isDragging, setIsDragging] = useState(false);
  const offsetRef = useRef({ x: 0, y: 0 });

  // Handle Dragging
  const handleMouseDown = (e) => {
    setIsDragging(true);
    offsetRef.current = {
      x: e.clientX - position.x,
      y: e.clientY - position.y
    };
  };

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isDragging) return;
      
      const newX = e.clientX - offsetRef.current.x;
      const newY = e.clientY - offsetRef.current.y;

      // Keep within bounds
      const boundedX = Math.max(0, Math.min(newX, window.innerWidth - 260));
      const boundedY = Math.max(0, Math.min(newY, window.innerHeight - 350));

      setPosition({ x: boundedX, y: boundedY });
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  // Calculator Logic
  const handleClick = React.useCallback((val) => {
    if (val === '=') {
      if (!input) return;
      try {
        // Safe evaluation
        // eslint-disable-next-line no-eval
        const evaluated = eval(input.replace(/[^-+/*0-9.]/g, ''));
        setResult(evaluated.toString());
      } catch (e) {
        setResult('Error');
      }
    } else if (val === 'C') {
      setInput('');
      setResult('');
    } else if (val === 'del') {
      setInput(input.slice(0, -1));
      setResult('');
    } else {
      // If result exists, start a new calculation or continue
      if (result) {
        if (['+', '-', '*', '/'].includes(val)) {
          setInput(result + val);
        } else {
          setInput(val);
        }
        setResult('');
      } else {
        setInput(input + val);
      }
    }
  }, [input, result]);

  // Keyboard Support
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      const key = e.key;

      // Digits 0-9
      if (/^[0-9.]$/.test(key)) {
        handleClick(key);
      } 
      // Operators
      else if (key === '+') handleClick('+');
      else if (key === '-') handleClick('-');
      else if (key === '*' || key.toLowerCase() === 'x') handleClick('*');
      else if (key === '/' || key === '\\') handleClick('/');
      
      // Equals (Enter/Return)
      else if (key === 'Enter') {
        e.preventDefault();
        handleClick('=');
      }
      
      // Delete (Backspace)
      else if (key === 'Backspace') {
        handleClick('del');
      }
      
      // Clear (C key)
      else if (key.toLowerCase() === 'c') {
        handleClick('C');
      }
      
      // Close (Escape)
      else if (key === 'Escape') {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleClick]);

  return (
    <>
      {/* Floating vertical button */}
      <button 
        className="calc-trigger-btn"
        onClick={() => setIsOpen(!isOpen)}
        title="Open Calculator"
      >
        <Calculator size={18} />
        <span>CALC</span>
      </button>

      {isOpen && (
        <div 
          className="calculator-window"
          style={{ 
            left: position.x, 
            top: position.y,
            zIndex: 9999
          }}
        >
          {/* Header / Drag Handle */}
          <div 
            className="calc-header"
            onMouseDown={handleMouseDown}
            style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
          >
            <div className="flex items-center gap-2">
              <GripHorizontal size={14} className="text-gold" />
              <span className="calc-title">Calculator</span>
            </div>
            <button onClick={() => setIsOpen(false)} className="calc-close">
              <X size={16} />
            </button>
          </div>

          {/* Display */}
          <div className="calc-display">
            <div className="calc-input">{input || '0'}</div>
            <div className="calc-result">{result && `= ${result}`}</div>
          </div>

          {/* Keypad */}
          <div className="calc-grid">
            <button className="calc-btn btn-danger" onClick={() => handleClick('C')}>C</button>
            <button className="calc-btn btn-secondary" onClick={() => handleClick('del')}><Delete size={16} /></button>
            <button className="calc-btn btn-secondary" onClick={() => handleClick('/')}>/</button>
            <button className="calc-btn btn-secondary" onClick={() => handleClick('*')}>×</button>
            
            <button className="calc-btn" onClick={() => handleClick('7')}>7</button>
            <button className="calc-btn" onClick={() => handleClick('8')}>8</button>
            <button className="calc-btn" onClick={() => handleClick('9')}>9</button>
            <button className="calc-btn btn-secondary" onClick={() => handleClick('-')}>-</button>
            
            <button className="calc-btn" onClick={() => handleClick('4')}>4</button>
            <button className="calc-btn" onClick={() => handleClick('5')}>5</button>
            <button className="calc-btn" onClick={() => handleClick('6')}>6</button>
            <button className="calc-btn btn-secondary" onClick={() => handleClick('+')}>+</button>
            
            <button className="calc-btn" onClick={() => handleClick('1')}>1</button>
            <button className="calc-btn" onClick={() => handleClick('2')}>2</button>
            <button className="calc-btn" onClick={() => handleClick('3')}>3</button>
            <button className="calc-btn btn-gold row-span-2" onClick={() => handleClick('=')}>=</button>
            
            <button className="calc-btn col-span-2" onClick={() => handleClick('0')}>0</button>
            <button className="calc-btn" onClick={() => handleClick('.')}>.</button>
          </div>
        </div>
      )}
    </>
  );
}
