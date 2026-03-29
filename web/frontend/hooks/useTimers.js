// web/frontend/hooks/useTimers.js
import { useState, useEffect, useCallback } from 'react';
import { fetchTimers, deleteTimer } from '../services/client';

export function useTimers() {
  const [timers, setTimers]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  // Load all timers from the backend
  const loadTimers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchTimers();
      setTimers(data);
    } catch (err) {
      setError('Failed to load timers. Please refresh.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load on first render
  useEffect(() => {
    loadTimers();
  }, [loadTimers]);

  // Delete a timer and refresh the list
  const removeTimer = useCallback(async (id) => {
    try {
      await deleteTimer(id);
      // Optimistically remove from local state without a refetch
      setTimers((prev) => prev.filter((t) => t._id !== id));
    } catch (err) {
      setError('Failed to delete timer.');
      console.error(err);
    }
  }, []);

  return { timers, loading, error, loadTimers, removeTimer };
}