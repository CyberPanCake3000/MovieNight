import { useState } from 'react';
import { useUpdateTags, type WatchItem } from '../api/watchlist';
import { Button } from './Button';
import { TagPicker } from './TagPicker';
import styles from './EditTags.module.css';

interface EditTagsProps {
  circleId: string;
  item: WatchItem;
  titleId: string;
  onDone: (message: string) => void;
  onCancel: () => void;
}

export function EditTags({ circleId, item, titleId, onDone, onCancel }: EditTagsProps) {
  const [selected, setSelected] = useState(item.tags.map((tag) => tag.label));
  const update = useUpdateTags(circleId);

  return (
    <div className={styles.body}>
      <header>
        <h2 id={titleId} className={styles.title}>
          Edit tags
        </h2>
        <p className={styles.movie}>{item.movie.title}</p>
      </header>

      <TagPicker circleId={circleId} selected={selected} onChange={setSelected} legend="Tags" />

      <div className={styles.actions}>
        <Button
          data-autofocus
          disabled={update.isPending}
          onClick={() => {
            update.mutate(
              { itemId: item.id, tags: selected },
              {
                onSuccess: () => {
                  onDone(`Tags updated for ${item.movie.title}.`);
                },
              },
            );
          }}
        >
          {update.isPending ? 'Saving…' : 'Save tags'}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        {update.isError && (
          <p role="alert" className={styles.error}>
            We couldn’t save the tags. Please try again.
          </p>
        )}
      </div>
    </div>
  );
}
