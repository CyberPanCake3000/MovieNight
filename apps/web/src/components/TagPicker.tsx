import { useId, useState } from 'react';
import { useCircleTags } from '../api/watchlist';
import styles from './TagPicker.module.css';

export const MAX_TAGS = 10;

interface TagPickerProps {
  circleId: string;
  selected: string[];
  onChange: (selected: string[]) => void;
  legend: string;
}

export function TagPicker({ circleId, selected, onChange, legend }: TagPickerProps) {
  const { data: tags = [] } = useCircleTags(circleId);
  const [newTag, setNewTag] = useState('');
  const inputId = useId();

  const isSelected = (label: string) =>
    selected.some((current) => current.toLowerCase() === label.toLowerCase());

  const toggle = (label: string) => {
    onChange(
      isSelected(label)
        ? selected.filter((current) => current.toLowerCase() !== label.toLowerCase())
        : [...selected, label],
    );
  };

  const full = selected.length >= MAX_TAGS;

  const addCustomTag = () => {
    const label = newTag.trim();
    if (label && !full && !isSelected(label)) onChange([...selected, label]);
    setNewTag('');
  };

  const known = tags.map((tag) => tag.label);
  const extra = selected.filter(
    (label) => !known.some((knownLabel) => knownLabel.toLowerCase() === label.toLowerCase()),
  );

  return (
    <fieldset className={styles.picker}>
      <legend>
        {legend}
        <span className={full ? `${styles.count} ${styles.countFull}` : styles.count}>
          {selected.length} of {MAX_TAGS}
        </span>
      </legend>
      <p className={styles.hint} aria-live="polite">
        {full ? 'That’s the maximum. Unselect a tag to pick another.' : ''}
      </p>
      <div className={styles.options}>
        {[...known, ...extra].map((label) => (
          <button
            key={label}
            type="button"
            className={styles.toggle}
            aria-pressed={isSelected(label)}
            disabled={full && !isSelected(label)}
            onClick={() => {
              toggle(label);
            }}
          >
            {label}
          </button>
        ))}
        <form
          className={styles.newTag}
          onSubmit={(event) => {
            event.preventDefault();
            addCustomTag();
          }}
        >
          <label className="visually-hidden" htmlFor={inputId}>
            New tag
          </label>
          <input
            id={inputId}
            value={newTag}
            maxLength={40}
            disabled={full}
            placeholder="+ New tag"
            onChange={(event) => {
              setNewTag(event.target.value);
            }}
          />
        </form>
      </div>
    </fieldset>
  );
}
