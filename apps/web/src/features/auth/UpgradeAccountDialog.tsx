import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Input';
import { toast } from '@/components/ui/Toast';
import { auth, ApiError } from '@/lib/api';
import { useSession } from '@/stores/session';

interface Props {
  open: boolean;
  onClose: () => void;
}

/**
 * UpgradeAccountDialog — converts the current anonymous identity into a real account by
 * attaching email + password. The server keeps the same user id, so all of the user's
 * existing pins/messages remain theirs.
 *
 * Validation mirrors the shared `UpgradeAccountInputSchema` on the server so the UX and
 * the server message agree on what's allowed.
 */
export function UpgradeAccountDialog({ open, onClose }: Props) {
  const refresh = useSession((s) => s.refresh);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; confirm?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  function validate(): boolean {
    const next: typeof errors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = 'Enter a valid email';
    if (password.length < 12) next.password = 'Use at least 12 characters';
    if (password !== confirm) next.confirm = 'Passwords do not match';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      await auth.upgrade(email.trim(), password);
      await refresh();
      toast('Account created. Your pins kept their owner.', 'success');
      onClose();
      setEmail(''); setPassword(''); setConfirm('');
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setErrors({ email: 'Email already in use' });
      } else {
        toast(`Could not upgrade: ${(err as Error).message}`, 'error');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Claim your account" eyebrow="account / upgrade">
      <p style={{ marginTop: 0, color: 'var(--text-secondary)', fontSize: 'var(--text-14)' }}>
        Attach an email and password to your current anonymous identity. Your pins and
        messages stay yours — only the way you sign in changes.
      </p>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginTop: 'var(--space-3)' }}>
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          autoFocus
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          help="At least 12 characters."
          error={errors.password}
        />
        <TextField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm}
        />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-3)', marginTop: 'var(--space-2)' }}>
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="accent" disabled={submitting}>
            {submitting ? 'Creating…' : 'Create account'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
