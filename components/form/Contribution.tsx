'use client';

import { useId, useRef, useState } from 'react';
import { Alert, Download, External, FileText, X } from '../Icons';

/** The optional receipt, ready to send: a data URL of a (shrunk) image or a PDF. */
export interface ReceiptFile {
  name: string;
  type: string;
  size: number;
  data: string;
  /** Image receipts only: shown as a thumbnail. */
  preview?: string;
}

export const CONTRIBUTION_QR = '/contribution-qr.jpg';
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_SIDE = 1600;

const kb = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
const readAsDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
const bytesOf = (dataUrl: string) => Math.floor(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4);

/** Phone screenshots can be several MB: redraw them at most 1600 px on the long side as JPEG. */
async function shrink(file: File): Promise<string | null> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#fff'; // transparent PNGs onto white, not black
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    return canvas.toDataURL('image/jpeg', 0.85);
  } catch {
    return null; // a format this browser can't draw (e.g. HEIC on Chrome): send it as it is
  }
}

export async function prepareReceipt(file: File): Promise<ReceiptFile> {
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  const isImage = file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
  if (!isPdf && !isImage) throw new Error('Please attach a screenshot or photo of the receipt (JPG or PNG), or a PDF.');
  if (isImage) {
    const small = await shrink(file);
    if (small && (bytesOf(small) < file.size || file.size > MAX_BYTES)) {
      return { name: file.name, type: 'image/jpeg', size: bytesOf(small), data: small, preview: small };
    }
  }
  if (file.size > MAX_BYTES) throw new Error('That file is over 3 MB. A screenshot of the receipt works best.');
  const data = await readAsDataUrl(file);
  return { name: file.name, type: file.type || (isPdf ? 'application/pdf' : 'image/jpeg'), size: file.size, data, preview: isImage && !/heic|heif/i.test(file.type + file.name) ? data : undefined };
}

/**
 * Question 11 (attending guests): the BPI QR code for the event contribution, and an optional
 * receipt. Neither is required to RSVP.
 */
export function Contribution({ number, value, onChange }: { number: number; value: ReceiptFile | null; onChange: (v: ReceiptFile | null) => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [over, setOver] = useState(false);

  async function take(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      onChange(await prepareReceipt(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That file could not be read.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <div className="field contrib">
      <p className="label" id={`${id}-label`}>
        <span className="q-num">{String(number).padStart(2, '0')}</span>
        <span>
          Your contribution
          <span className="opt">optional</span>
        </span>
      </p>
      <div className="hint">
        Chipping in for the evening? Send your contribution through the QR code below, then attach the receipt so we can match it to your RSVP.
      </div>

      <div className="contrib-body">
        <figure className="contrib-qr">
          <a href={CONTRIBUTION_QR} target="_blank" rel="noopener noreferrer" aria-label="Open the contribution QR code in full size">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={CONTRIBUTION_QR} alt="BPI QR code for contributions — account name Mayatiz, account number ending 245" width={778} height={1282} loading="lazy" />
          </a>
          <figcaption>
            <a className="contrib-link" href={CONTRIBUTION_QR} download="TMC-Fellowship-contribution-QR.jpg">
              <Download width={15} height={15} /> Save QR
            </a>
            <a className="contrib-link" href={CONTRIBUTION_QR} target="_blank" rel="noopener noreferrer">
              <External width={14} height={14} /> Open
            </a>
          </figcaption>
        </figure>

        <div className="contrib-side">
          <ol className="contrib-steps">
            <li>Open your banking app and choose to pay or send money by QR.</li>
            <li>Scan the code, or upload the saved image from your gallery.</li>
            <li>Send your contribution and take a screenshot of the receipt.</li>
          </ol>

          {value ? (
            <div className="receipt-chip">
              {value.preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={value.preview} alt="" />
              ) : (
                <span className="receipt-icon" aria-hidden="true">
                  <FileText width={22} height={22} />
                </span>
              )}
              <span className="receipt-meta">
                <b>{value.name}</b>
                <small>Receipt attached · {kb(value.size)}</small>
              </span>
              <button type="button" className="receipt-remove" onClick={() => onChange(null)} aria-label="Remove the receipt">
                <X width={16} height={16} />
              </button>
            </div>
          ) : (
            <label
              className={`receipt-drop${over ? ' is-over' : ''}${busy ? ' is-busy' : ''}`}
              htmlFor={`${id}-file`}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(false);
                void take(e.dataTransfer.files[0]);
              }}
            >
              <input
                ref={input}
                id={`${id}-file`}
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => void take(e.target.files?.[0])}
                aria-labelledby={`${id}-label ${id}-cta`}
                aria-describedby={error ? `${id}-err` : undefined}
              />
              <span className="receipt-cta" id={`${id}-cta`}>
                {busy ? <span className="spinner" aria-hidden="true" /> : null}
                {busy ? 'Preparing…' : 'Attach your receipt'}
              </span>
              <small>Screenshot, photo or PDF · optional</small>
            </label>
          )}
          {error && (
            <p className="field-error" id={`${id}-err`} role="alert">
              <Alert width={15} height={15} />
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
