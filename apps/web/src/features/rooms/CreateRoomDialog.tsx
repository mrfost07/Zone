import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { rooms, ApiError } from '@/lib/api';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Input';
import { toast } from '@/components/ui/Toast';

interface Props {
  open: boolean;
  onClose: () => void;
}

const SLUG_RULE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

/**
 * CreateRoomDialog — a small modal that creates a private (unguessable) room and routes
 * the user to it on success.
 */
export function CreateRoomDialog({ open, onClose }: Props) {
  const navigate = useNavigate();
  const [slug, setSlug] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);


  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const norm = slug.trim().toLowerCase();
    if (!SLUG_RULE.test(norm) || norm.length < 3) {
      setError('Use 3–48 lowercase letters, numbers, or dashes');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const created = await rooms.create(norm, false);
      toast('Room created', 'success');
      onClose();
      void navigate({ to: '/r/$slug', params: { slug: created.slug } });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError('That slug is taken — try another');
      } else {
        setError((err as Error).message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Create a room" eyebrow="rooms / new">
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <TextField
          label="Slug"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          placeholder="my-trip-2026"
          help="Lowercase letters, numbers, and dashes. 3–48 characters."
          error={error ?? undefined}
          maxLength={48}
          autoFocus
        />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-3)' }}>
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="accent" disabled={submitting}>
            {submitting ? 'Creating…' : 'Create room'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
