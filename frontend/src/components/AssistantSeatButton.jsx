import React, { useState } from 'react';

/**
 * AssistantSeatButton - Fits into Person 2's <AssistantSeatSlot />
 * 
 * Props:
 * - showId: Number (ID of the active show)
 * - seatCount: Number (number of tickets/seats to select, e.g. 2)
 * - onSeatSelected: function(suggestedSeatIds)
 * - onSelectionError: function(errorMessage) [Optional]
 * - token: String (JWT for authentication)
 */
export default function AssistantSeatButton({
  showId,
  seatCount = 1,
  onSeatSelected,
  onSelectionError,
  token
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handlePickSeats = async () => {
    if (!showId) {
      const errorMsg = 'No active show selected';
      if (onSelectionError) onSelectionError(errorMsg);
      return;
    }

    setIsLoading(true);
    setIsSuccess(false);

    try {
      const activeToken = token || localStorage.getItem('jwt');
      
      const response = await fetch('/api/ai/intent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(activeToken ? { 'Authorization': `Bearer ${activeToken}` } : {})
        },
        body: JSON.stringify({
          message: `suggest ${seatCount} seats`,
          context: {
            seatSelectionContext: {
              showId: Number(showId),
              count: Number(seatCount)
            }
          }
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || 'Failed to select seats');
      }

      const suggestedSeatIds = data.directive?.suggestedSeatIds || [];
      
      if (suggestedSeatIds.length > 0) {
        setIsSuccess(true);
        if (onSeatSelected) {
          onSeatSelected(suggestedSeatIds);
        }
        
        // Reset success state after a brief moment
        setTimeout(() => setIsSuccess(false), 2000);
      } else {
        throw new Error('No available seats matching your preferences.');
      }
    } catch (err) {
      console.error('[AssistantSeatButton] seat suggestion error:', err);
      const msg = err.message || 'Could not fetch seat suggestions.';
      if (onSelectionError) {
        onSelectionError(msg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <button
      onClick={handlePickSeats}
      disabled={isLoading}
      style={{
        ...styles.button,
        ...(isLoading ? styles.buttonLoading : {}),
        ...(isSuccess ? styles.buttonSuccess : {})
      }}
    >
      {/* Magic/Sparkle Icon */}
      <svg
        style={{
          ...styles.icon,
          ...(isLoading ? styles.iconSpin : {})
        }}
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        {isSuccess ? (
          <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" />
        )}
      </svg>
      <span>
        {isLoading 
          ? 'Finding Best Seats...' 
          : isSuccess 
            ? 'Seats Pre-selected!' 
            : 'Pick Best Seats for Me'}
      </span>
    </button>
  );
}

const styles = {
  button: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    background: 'linear-gradient(135deg, #7C3AED 0%, #4F46E5 100%)',
    border: 'none',
    borderRadius: '10px',
    padding: '10px 18px',
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: '13px',
    fontFamily: '"Inter", sans-serif',
    cursor: 'pointer',
    boxShadow: '0 4px 6px -1px rgba(79, 70, 229, 0.2), 0 2px 4px -1px rgba(124, 58, 237, 0.1)',
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
    outline: 'none',
    userSelect: 'none'
  },
  buttonLoading: {
    opacity: 0.8,
    cursor: 'not-allowed',
    background: '#4B5563',
    boxShadow: 'none'
  },
  buttonSuccess: {
    background: '#10B981',
    boxShadow: '0 4px 6px -1px rgba(16, 185, 129, 0.2)'
  },
  icon: {
    color: '#FFFFFF',
    transition: 'transform 0.2s ease'
  },
  iconSpin: {
    animation: 'spin 1.5s linear infinite'
  }
};
