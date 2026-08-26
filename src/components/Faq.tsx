import { useState } from 'react';
import { faqs } from '../data/site';

export default function Faq() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      {faqs.map((f, i) => {
        const isOpen = open === i;
        return (
          <div
            key={f.q}
            style={{ borderBottom: i === faqs.length - 1 ? 'none' : '1px solid var(--edge)' }}
          >
            <button
              onClick={() => setOpen(isOpen ? null : i)}
              aria-expanded={isOpen}
              style={{
                width: '100%',
                display: 'flex',
                gap: 16,
                alignItems: 'center',
                justifyContent: 'space-between',
                textAlign: 'left',
                font: 'inherit',
                fontSize: 18,
                fontWeight: 600,
                padding: '20px 24px',
                background: isOpen ? 'var(--moss-light)' : 'transparent',
                color: isOpen ? 'var(--moss-2)' : 'var(--bark)',
                border: 0,
                cursor: 'pointer',
              }}
            >
              <span>{f.q}</span>
              <span
                aria-hidden="true"
                style={{
                  flex: 'none',
                  width: 26,
                  height: 26,
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 17,
                  background: isOpen ? 'var(--moss)' : 'var(--sand-2)',
                  color: isOpen ? 'var(--on-accent)' : 'var(--bark-2)',
                }}
              >
                {isOpen ? '−' : '+'}
              </span>
            </button>
            {isOpen && (
              <p className="muted" style={{ padding: '18px 24px 24px', margin: 0, maxWidth: '72ch' }}>
                {f.a}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
