'use client';

import { Fragment, useState } from 'react';
import { displayName, EVENT, venueParts } from '@/lib/config';
import { buildInvite, inviteFileName } from '@/lib/ics';
import { ticketPayload } from '@/lib/ticket';
import type { RegistrationInput } from '@/lib/types';
import Fellowship from '../Fellowship';
import { Check, Copy } from '../Icons';
import TicketQR from '../TicketQR';

export function CopyRef({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2200);
        } catch {
          /* clipboard blocked */
        }
      }}
    >
      {copied ? <Check width={16} height={16} /> : <Copy width={16} height={16} />}
      {copied ? 'Copied' : 'Copy reference'}
    </button>
  );
}

const startTime = EVENT.time.split(' – ')[0];
const endTime = EVENT.time.split(' – ')[1] ?? '';

/**
 * The guest's invitation: a wine card edged in gold with the script title, their name and the
 * evening's details, and an ivory stub with the QR code for the door. Shown as a live preview while
 * the form is filled in, then for real (with the reference number) once the RSVP is saved.
 */
export function Invitation({ data, refNo }: { data: RegistrationInput; refNo?: string }) {
  const name = displayName(data) || 'Your name';
  const who = [data.affiliations.join(' · '), data.batch].filter(Boolean).join(' — ');
  return (
    <article className={`invite${refNo ? ' is-issued' : ' is-preview'}`} aria-label="Your invitation to the UPD TMC Fellowship">
      <div className="invite-card">
        <span className="invite-corner c-tl" aria-hidden="true" />
        <span className="invite-corner c-tr" aria-hidden="true" />
        <span className="invite-corner c-bl" aria-hidden="true" />
        <span className="invite-corner c-br" aria-hidden="true" />
        <header className="invite-head">
          <span>✦ Invitation</span>
          <span>Admit one</span>
        </header>
        <div className="invite-seals">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/up-seal.png" alt="University of the Philippines" width={480} height={480} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/tmc-logo.png" alt="UP Technology Management Center" width={400} height={400} />
        </div>
        <p className="invite-kicker">
          <span>{EVENT.university}</span>
          <span>{EVENT.center}</span>
        </p>
        <h3 className="invite-title">
          <Fellowship className="invite-script" />
        </h3>
        <p className="invite-tagline">{EVENT.taglineLower}</p>
        <div className="invite-guest">
          <span className="invite-label">Reserved for</span>
          <strong className="invite-name">{name}</strong>
          {who && <span className="invite-who">{who}</span>}
        </div>
        <dl className="invite-meta">
          <div>
            <dt>Date</dt>
            <dd>
              {EVENT.dateShort}
              <small>{EVENT.weekday}</small>
            </dd>
          </div>
          <div>
            <dt>Time</dt>
            <dd>
              {startTime}
              <small>until {endTime}</small>
            </dd>
          </div>
          <div>
            <dt>Venue</dt>
            <dd>
              <span>
                {venueParts().map((p, i, all) => (
                  <Fragment key={p}>
                    <span style={{ whiteSpace: 'nowrap' }}>
                      {p}
                      {i < all.length - 1 ? ',' : ''}
                    </span>
                    {i < all.length - 1 ? ' ' : ''}
                  </Fragment>
                ))}
              </span>
              <small>{EVENT.venueDetail}</small>
            </dd>
          </div>
        </dl>
      </div>
      <div className="invite-stub">
        <span className="invite-perf" aria-hidden="true" />
        {refNo ? <TicketQR className="invite-qr" value={ticketPayload(refNo)} /> : <span className="invite-qr is-pending">Your QR code appears here once you RSVP</span>}
        <span className="invite-label">Reference No.</span>
        <strong className="invite-ref">{refNo ?? 'Pending'}</strong>
        <span className="invite-door">Present at the door</span>
      </div>
    </article>
  );
}

export function downloadInvite(refNo: string, name: string) {
  const ics = buildInvite({ ref: refNo, name });
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = inviteFileName(refNo);
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
