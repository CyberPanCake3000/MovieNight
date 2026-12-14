import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { Circle } from '../api/circles';
import styles from './CircleTabs.module.css';

interface CircleTabsProps {
  circles: Circle[];
  activeId: string;
}

function membersLabel(circle: Circle): string {
  if (circle.kind === 'personal') return 'only you';
  return circle.memberCount === 1 ? '1 person' : `${String(circle.memberCount)} people`;
}

function Arrow({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        d={direction === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CircleTabs({ circles, activeId }: CircleTabsProps) {
  const listRef = useRef<HTMLUListElement>(null);
  const [overflow, setOverflow] = useState({ left: false, right: false });

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const update = () => {
      const max = list.scrollWidth - list.clientWidth;
      setOverflow({ left: list.scrollLeft > 1, right: list.scrollLeft < max - 1 });
    };
    update();
    list.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(list);
    return () => {
      list.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [circles.length]);

  useEffect(() => {
    const active = listRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    active?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activeId]);

  const scrollBy = (direction: 1 | -1) => {
    const list = listRef.current;
    if (!list) return;
    list.scrollBy({ left: direction * list.clientWidth * 0.7, behavior: 'smooth' });
  };

  return (
    <nav aria-label="Circles" className={styles.tabs}>
      {overflow.left && (
        <button
          type="button"
          className={`${styles.scroll} ${styles.scrollLeft}`}
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => {
            scrollBy(-1);
          }}
        >
          <Arrow direction="left" />
        </button>
      )}
      <ul
        ref={listRef}
        className={[
          styles.list,
          overflow.left ? styles.fadeLeft : '',
          overflow.right ? styles.fadeRight : '',
        ].join(' ')}
      >
        {circles.map((circle) => {
          const active = circle.id === activeId;
          return (
            <li key={circle.id}>
              <Link
                to={{ search: `?circle=${circle.id}` }}
                className={active ? `${styles.tab} ${styles.active}` : styles.tab}
                aria-current={active ? 'page' : undefined}
                title={circle.name}
              >
                <span className={styles.name}>{circle.name}</span>
                <span className={styles.members}>{membersLabel(circle)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      {overflow.right && (
        <button
          type="button"
          className={`${styles.scroll} ${styles.scrollRight}`}
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => {
            scrollBy(1);
          }}
        >
          <Arrow direction="right" />
        </button>
      )}
    </nav>
  );
}
