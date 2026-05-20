import { useState } from 'react';
import type { CreatePinInput, PinType } from '@zone/shared';
import { LIMITS, PIN_TYPES } from '@zone/shared';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { TextArea, TextField } from '@/components/ui/Input';
import { toast } from '@/components/ui/Toast';
import { media } from '@/lib/api';
import { PIN_LABEL } from './pinIcons';
import styles from './PinForm.module.css';

interface Props {
  open: boolean;
  lat: number;
  lng: number;
  roomId: string | null;
  onSubmit: (input: CreatePinInput) => Promise<void>;
  onCancel: () => void;
}

/**
 * PinForm — the drop-pin dialog.
 *
 * Tabs across the four pin types. Each tab is a controlled mini-form whose result is
 * normalized into a `CreatePinInput`. Submits go through the parent so the toast + map
 * marker updates can happen there.
 */
export function PinForm({ open, lat, lng, roomId, onSubmit, onCancel }: Props) {
  const [active, setActive] = useState<PinType>('NOTE');
  const [submitting, setSubmitting] = useState(false);

  // Per-type controlled state.
  const [noteText, setNoteText] = useState('');
  const [songUrl, setSongUrl] = useState('');
  const [gifQuery, setGifQuery] = useState('');
  const [gifResults, setGifResults] = useState<{ id: string; mp4Url: string; previewUrl: string; width: number; height: number; title: string }[]>([]);
  const [chosenGif, setChosenGif] = useState<typeof gifResults[number] | null>(null);
  const [emoji, setEmoji] = useState('');

  function reset() {
    setActive('NOTE');
    setNoteText(''); setSongUrl(''); setGifQuery(''); setGifResults([]);
    setChosenGif(null); setEmoji('');
  }

  async function searchGifs() {
    if (!gifQuery.trim()) return;
    try {
      const hits = await media.giphy(gifQuery.trim(), 12);
      setGifResults(hits);
    } catch (err) {
      toast(`Could not search Giphy: ${(err as Error).message}`, 'error');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const input = await buildInput();
      if (!input) return;
      await onSubmit(input);
      reset();
    } catch (err) {
      toast((err as Error).message ?? 'Could not save the pin', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function buildInput(): Promise<CreatePinInput | null> {
    const base = { lat, lng, roomId: roomId ?? null };
    switch (active) {
      case 'NOTE': {
        const text = noteText.trim();
        if (!text) { toast('Note cannot be empty', 'warn'); return null; }
        if (text.length > LIMITS.NOTE_TEXT_MAX) {
          toast(`Notes are limited to ${LIMITS.NOTE_TEXT_MAX} characters`, 'warn'); return null;
        }
        return { ...base, payload: { type: 'NOTE', text } };
      }
      case 'SONG': {
        try {
          const resolved = await media.oembed(songUrl.trim());
          return { ...base, payload: { type: 'SONG', provider: resolved.provider, embedId: resolved.embedId } };
        } catch {
          toast('Paste a YouTube or Spotify link', 'warn');
          return null;
        }
      }
      case 'GIF': {
        if (!chosenGif) { toast('Pick a GIF first', 'warn'); return null; }
        return {
          ...base,
          payload: {
            type: 'GIF',
            giphyId: chosenGif.id,
            mp4Url: chosenGif.mp4Url,
            width: chosenGif.width,
            height: chosenGif.height,
          },
        };
      }
      case 'EMOJI': {
        const ch = emoji.trim();
        if (!ch) { toast('Enter a short symbol', 'warn'); return null; }
        return { ...base, payload: { type: 'EMOJI', char: ch.slice(0, LIMITS.EMOJI_MAX) } };
      }
    }
  }

  return (
    <Modal
      open={open}
      onClose={onCancel}
      title="Drop a pin"
      eyebrow={`${lat.toFixed(4)}°, ${lng.toFixed(4)}°`}
    >
      <form className={styles.form} onSubmit={handleSubmit}>
        <div className={styles.tabs} role="tablist">
          {PIN_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={active === t}
              className={`${styles.tab} ${active === t ? styles.tabActive : ''}`}
              onClick={() => setActive(t)}
            >
              {PIN_LABEL[t]}
            </button>
          ))}
        </div>

        <div className={styles.body}>
          {active === 'NOTE' && (
            <TextArea
              label="Note"
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              maxLength={LIMITS.NOTE_TEXT_MAX}
              placeholder="What happened here?"
              help={`${noteText.length} / ${LIMITS.NOTE_TEXT_MAX}`}
              autoFocus
            />
          )}

          {active === 'SONG' && (
            <TextField
              label="YouTube or Spotify link"
              value={songUrl}
              onChange={(e) => setSongUrl(e.target.value)}
              placeholder="https://open.spotify.com/track/…"
              autoFocus
            />
          )}

          {active === 'GIF' && (
            <div className={styles.gifSection}>
              <div className={styles.gifSearch}>
                <TextField
                  label="Search Giphy"
                  value={gifQuery}
                  onChange={(e) => setGifQuery(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void searchGifs(); } }}
                  placeholder="cats, sunset, applause"
                />
                <Button type="button" variant="metal" size="md" onClick={() => void searchGifs()}>
                  Search
                </Button>
              </div>
              <div className={styles.gifGrid} role="listbox">
                {gifResults.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    role="option"
                    aria-selected={chosenGif?.id === g.id}
                    className={`${styles.gifCard} ${chosenGif?.id === g.id ? styles.gifCardActive : ''}`}
                    onClick={() => setChosenGif(g)}
                  >
                    <img src={g.previewUrl} alt={g.title} loading="lazy" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {active === 'EMOJI' && (
            <TextField
              label="Short symbol (1–8 chars)"
              value={emoji}
              onChange={(e) => setEmoji(e.target.value)}
              maxLength={LIMITS.EMOJI_MAX}
              placeholder="!"
              autoFocus
            />
          )}
        </div>

        <div className={styles.actions}>
          <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
          <Button type="submit" variant="accent" size="md" disabled={submitting}>
            {submitting ? 'Saving…' : 'Drop pin'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
