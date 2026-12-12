import * as Icons from 'lucide-react';
import React, { useRef, useState } from 'react';
import { api, errorText } from '../lib/api.js';
import { Modal } from './Modal.jsx';

export function PhotoGrid({ urls = [], size = 'md' }) {
  const [open, setOpen] = useState(null);
  if (!urls?.length) return null;
  return (
    <>
      <div className={`photos photos-${size}`}>
        {urls.map((u, i) => (
          <button
            type="button"
            key={u + i}
            onClick={() => setOpen(u)}
            aria-label={`View photo ${i + 1}`}
          >
            <img src={u} alt={`Photo ${i + 1}`} loading="lazy" />
          </button>
        ))}
      </div>
      {open && (
        <Modal open onClose={() => setOpen(null)} title="Photo" size="lg">
          <img className="lightbox" src={open} alt="Enlarged" />
        </Modal>
      )}
    </>
  );
}

export function ImageUploader({ urls = [], onChange, max = 5, label = 'Add photos' }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);
  const input = useRef(null);
  async function upload(list) {
    const files = Array.from(list || [])
      .filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type))
      .slice(0, max - urls.length);
    if (!files.length) return setError('Choose JPG, PNG or WebP images.');
    if (files.some((f) => f.size > 5 * 1024 * 1024))
      return setError('Each image must be 5 MB or smaller.');
    setBusy(true);
    setError('');
    try {
      const form = new FormData();
      files.forEach((f) => form.append('images', f));
      const r = await api.post('/media/upload', form);
      onChange([...urls, ...r.data.urls].slice(0, max));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }
  const full = urls.length >= max;
  return (
    <div className="uploader">
      <span className="field-label">
        {label}{' '}
        <span className="muted">
          ({urls.length}/{max})
        </span>
      </span>
      <div className="thumbs">
        {urls.map((u, i) => (
          <div className="thumb" key={u + i}>
            <img src={u} alt={`Upload ${i + 1}`} />
            <button
              type="button"
              aria-label={`Remove photo ${i + 1}`}
              onClick={() => onChange(urls.filter((_, j) => j !== i))}
            >
              <Icons.X size={14} />
            </button>
          </div>
        ))}
        {!full && (
          <button
            type="button"
            className={`drop ${drag ? 'drag' : ''}`}
            disabled={busy}
            onClick={() => input.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              upload(e.dataTransfer.files);
            }}
          >
            {busy ? <Icons.Loader2 className="spin" size={22} /> : <Icons.ImagePlus size={22} />}
            <span>{busy ? 'Uploading…' : 'Add'}</span>
          </button>
        )}
      </div>
      <input
        ref={input}
        hidden
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={max > 1}
        onChange={(e) => upload(e.target.files)}
      />
      {error ? (
        <span className="field-error">{error}</span>
      ) : (
        <span className="field-hint">JPG, PNG or WebP, up to 5 MB each.</span>
      )}
    </div>
  );
}
