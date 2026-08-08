import React, { useState, useEffect, useRef } from 'react';

/**
 * CommandBar Component - Fits into Person 2's <CommandBarSlot />
 * 
 * Props:
 * - onNavigateToSeatmap: function(showId, suggestedSeatIds)
 * - onFilterShowcase: function(genre, language)
 * - onSuggestTheatre: function(lat, lng)
 * - currentContext: Object { activeRoute?, currentMovieId?, lat?, lng?, seatSelectionContext? }
 * - token: String (JWT for authentication)
 */
export default function CommandBar({
  onNavigateToSeatmap,
  onFilterShowcase,
  onSuggestTheatre,
  currentContext = {},
  token
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const inputRef = useRef(null);
  const containerRef = useRef(null);

  // Suggested command prompts for the user
  const suggestions = [
    { text: 'cheapest Friday evening show', label: 'Offer' },
    { text: 'show me now showing sci-fi movies', label: 'Browse' },
    { text: 'find nearby theatres', label: 'Location' }
  ];

  // Handle Ctrl+K shortcut to open command bar
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Focus input when opened
  useEffect(() => {
    if (isOpen && inputRef.current) {
      setTimeout(() => inputRef.current.focus(), 50);
    }
  }, [isOpen]);

  // Handle click outside to close
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleSubmit = async (textToSend) => {
    const message = textToSend || query;
    if (!message.trim()) return;

    setIsLoading(true);
    setErrorMsg('');

    try {
      const activeToken = token || localStorage.getItem('jwt');
      const response = await fetch('/api/ai/intent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(activeToken ? { 'Authorization': `Bearer ${activeToken}` } : {})
        },
        body: JSON.stringify({
          message,
          context: {
            ...currentContext,
            // Pass along user location if available
            lat: currentContext.lat || null,
            lng: currentContext.lng || null
          }
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || 'Failed to parse command');
      }

      // Dispatch directive
      const { directive } = data;
      if (directive) {
        if (directive.action === 'filter_showcase' && onFilterShowcase) {
          onFilterShowcase(directive.genre, directive.language);
        } else if (directive.action === 'suggest_theatre' && onSuggestTheatre) {
          onSuggestTheatre(directive.lat, directive.lng);
        } else if (directive.action === 'navigate_to_seatmap' && onNavigateToSeatmap) {
          onNavigateToSeatmap(directive.showId, directive.suggestedSeatIds || []);
        } else {
          setErrorMsg("Action parsed, but target page handler is missing.");
        }
      } else {
        setErrorMsg("Command unrecognized. Try one of the suggested prompts below.");
      }

      setIsOpen(false);
      setQuery('');
    } catch (err) {
      console.error('[CommandBar] submission error:', err);
      setErrorMsg(err.message || 'Could not parse command.');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        style={styles.openButton}
        title="Open Command Assistant (Ctrl+K)"
      >
        <svg style={styles.icon} viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" strokeWidth="2" fill="none">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
        <span style={styles.openButtonText}>Ask Assistant...</span>
        <kbd style={styles.kbd}>Ctrl K</kbd>
      </button>
    );
  }

  return (
    <div style={styles.overlay}>
      <div ref={containerRef} style={styles.modal}>
        {/* Input Bar */}
        <div style={styles.inputContainer}>
          <svg style={styles.inputIcon} viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="2" fill="none">
            <path d="M12 2a10 10 0 0 1 7.54 16.59l3.17 3.18a1 1 0 0 1-1.41 1.41l-3.18-3.17A10 10 0 1 1 12 2zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16z"/>
          </svg>
          <input
            ref={inputRef}
            type="text"
            placeholder="Type a command (e.g. 'cheapest Friday evening show')..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
            style={styles.input}
            disabled={isLoading}
          />
          {isLoading && <div style={styles.spinner}></div>}
        </div>

        {/* Error message */}
        {errorMsg && <div style={styles.error}>{errorMsg}</div>}

        {/* Suggestions Section */}
        <div style={styles.suggestionsContainer}>
          <div style={styles.sectionHeader}>Quick Assistant Actions</div>
          <div style={styles.suggestionsList}>
            {suggestions.map((s, idx) => (
              <button
                key={idx}
                onClick={() => handleSubmit(s.text)}
                style={styles.suggestionItem}
                disabled={isLoading}
              >
                <span style={styles.suggestionTag}>{s.label}</span>
                <span style={styles.suggestionText}>{s.text}</span>
                <span style={styles.suggestionArrow}>↵</span>
              </button>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div style={styles.footer}>
          <span>Press <kbd style={styles.kbdInline}>ESC</kbd> to exit command bar</span>
        </div>
      </div>
    </div>
  );
}

const styles = {
  openButton: {
    display: 'flex',
    alignItems: 'center',
    background: 'rgba(255, 255, 255, 0.08)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: '12px',
    padding: '8px 16px',
    color: '#E2E8F0',
    cursor: 'pointer',
    fontFamily: '"Inter", sans-serif',
    fontSize: '14px',
    gap: '10px',
    transition: 'all 0.2s ease',
    backdropFilter: 'blur(8px)'
  },
  openButtonText: {
    opacity: 0.8
  },
  icon: {
    color: '#8B5CF6'
  },
  kbd: {
    background: 'rgba(255, 255, 255, 0.15)',
    borderRadius: '4px',
    padding: '2px 6px',
    fontSize: '11px',
    fontWeight: 'bold',
    color: '#A0AEC0'
  },
  overlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    backdropFilter: 'blur(6px)',
    display: 'flex',
    justifyContent: 'center',
    paddingTop: '120px',
    zIndex: 9999,
    animation: 'fadeIn 0.2s ease-out'
  },
  modal: {
    width: '600px',
    maxHeight: '400px',
    backgroundColor: 'rgba(26, 32, 44, 0.95)',
    border: '1px solid rgba(139, 92, 246, 0.3)',
    borderRadius: '16px',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 10px 10px -5px rgba(0, 0, 0, 0.4), 0 0 15px rgba(139, 92, 246, 0.2)',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    fontFamily: '"Inter", sans-serif'
  },
  inputContainer: {
    display: 'flex',
    alignItems: 'center',
    padding: '16px 20px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.08)'
  },
  inputIcon: {
    color: '#A0AEC0',
    marginRight: '12px'
  },
  input: {
    flex: 1,
    background: 'none',
    border: 'none',
    outline: 'none',
    color: '#F7FAFC',
    fontSize: '16px',
    lineHeight: '24px'
  },
  spinner: {
    width: '20px',
    height: '20px',
    border: '2px solid rgba(139, 92, 246, 0.2)',
    borderTop: '2px solid #8B5CF6',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite'
  },
  error: {
    backgroundColor: 'rgba(224, 86, 86, 0.15)',
    borderLeft: '4px solid #E53E3E',
    color: '#FEB2B2',
    padding: '10px 20px',
    fontSize: '13px'
  },
  suggestionsContainer: {
    padding: '16px 20px',
    flex: 1,
    overflowY: 'auto'
  },
  sectionHeader: {
    fontSize: '11px',
    fontWeight: 'bold',
    textTransform: 'uppercase',
    color: '#718096',
    letterSpacing: '0.05em',
    marginBottom: '10px'
  },
  suggestionsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  suggestionItem: {
    display: 'flex',
    alignItems: 'center',
    background: 'rgba(255, 255, 255, 0.02)',
    border: '1px solid rgba(255, 255, 255, 0.04)',
    borderRadius: '8px',
    padding: '10px 14px',
    color: '#CBD5E0',
    textAlign: 'left',
    cursor: 'pointer',
    fontSize: '14px',
    transition: 'all 0.15s ease',
    outline: 'none'
  },
  suggestionTag: {
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
    color: '#A78BFA',
    fontSize: '10px',
    fontWeight: 'bold',
    padding: '2px 6px',
    borderRadius: '4px',
    marginRight: '12px',
    textTransform: 'uppercase'
  },
  suggestionText: {
    flex: 1
  },
  suggestionArrow: {
    opacity: 0.3,
    fontSize: '16px'
  },
  footer: {
    padding: '10px 20px',
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    borderTop: '1px solid rgba(255, 255, 255, 0.06)',
    color: '#718096',
    fontSize: '12px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  kbdInline: {
    background: 'rgba(255, 255, 255, 0.1)',
    borderRadius: '3px',
    padding: '1px 4px',
    fontSize: '10px',
    color: '#CBD5E0'
  }
};
