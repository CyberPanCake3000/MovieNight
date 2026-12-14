import { useEffect, useRef, useState } from 'react';
import styles from './UndoBar.module.css';

export const UNDO_MS = 8000;

interface UndoBarProps {
  message: string;
  onUndo: () => void;
  onExpire: () => void;
}

export function UndoBar({ message, onUndo, onExpire }: UndoBarProps) {
  const [paused, setPaused] = useState(false);
  const remaining = useRef(UNDO_MS);
  const expire = useRef(onExpire);

  useEffect(() => {
    expire.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    if (paused) return;
    const startedAt = Date.now();
    const timer = window.setTimeout(() => {
      expire.current();
    }, remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current -= Date.now() - startedAt;
    };
  }, [paused]);

  return (
    <div
      className={styles.bar}
      onMouseEnter={() => {
        setPaused(true);
      }}
      onMouseLeave={() => {
        setPaused(false);
      }}
      onFocus={() => {
        setPaused(true);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
      }}
    >
      <p className={styles.message}>{message}</p>
      <button type="button" className={styles.undo} onClick={onUndo}>
        Undo
      </button>
      <button
        type="button"
        className={styles.dismiss}
        aria-label="Dismiss"
        onClick={() => {
          expire.current();
        }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path
            d="M6 6l12 12M18 6L6 18"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      </button>
      <span
        className={styles.progress}
        style={{
          animationDuration: `${String(UNDO_MS)}ms`,
          animationPlayState: paused ? 'paused' : 'running',
        }}
        aria-hidden="true"
      />
    </div>
  );
}
