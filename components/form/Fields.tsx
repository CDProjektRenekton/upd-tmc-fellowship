'use client';

import type { ReactNode } from 'react';
import { Alert, Check } from '../Icons';

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p className="field-error" id={`${id}-err`} role="alert">
      <Alert width={15} height={15} />
      {message}
    </p>
  );
}

interface Base {
  id: string;
  label: ReactNode;
  number?: number;
  required?: boolean;
  hint?: ReactNode;
  error?: string;
  className?: string;
}

function Label({ id, label, number, required }: Pick<Base, 'id' | 'label' | 'number' | 'required'>) {
  return (
    <label htmlFor={id} className="label">
      {number !== undefined && <span className="q-num">{String(number).padStart(2, '0')}</span>}
      <span>
        {label}
        {required ? (
          <span className="req" aria-hidden="true">
            *
          </span>
        ) : (
          <span className="opt">optional</span>
        )}
      </span>
    </label>
  );
}

export function TextField({
  id,
  label,
  number,
  required,
  hint,
  error,
  className,
  value,
  onChange,
  onBlur,
  type = 'text',
  autoComplete,
  placeholder,
  maxLength,
  inputMode,
  autoCapitalize,
}: Base & {
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  type?: string;
  autoComplete?: string;
  placeholder?: string;
  maxLength?: number;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  autoCapitalize?: string;
}) {
  const describedBy = [hint ? `${id}-hint` : '', error ? `${id}-err` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`field${error ? ' has-error' : ''}${className ? ` ${className}` : ''}`}>
      <Label id={id} label={label} number={number} required={required} />
      {hint && (
        <div className="hint" id={`${id}-hint`}>
          {hint}
        </div>
      )}
      <div className="control">
        <input
          id={id}
          name={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          autoComplete={autoComplete}
          placeholder={placeholder}
          maxLength={maxLength}
          inputMode={inputMode}
          autoCapitalize={autoCapitalize}
          aria-invalid={error ? true : undefined}
          aria-required={required || undefined}
          aria-describedby={describedBy}
        />
        <span className="control-line" aria-hidden="true" />
      </div>
      <FieldError id={id} message={error} />
    </div>
  );
}

export function TextArea({
  id,
  label,
  number,
  required,
  hint,
  error,
  className,
  value,
  onChange,
  onBlur,
  placeholder,
  maxLength,
  rows = 4,
}: Base & { value: string; onChange: (v: string) => void; onBlur?: () => void; placeholder?: string; maxLength: number; rows?: number }) {
  const describedBy = [hint ? `${id}-hint` : '', error ? `${id}-err` : ''].filter(Boolean).join(' ') || undefined;
  const near = value.length > maxLength * 0.8;
  return (
    <div className={`field${error ? ' has-error' : ''}${className ? ` ${className}` : ''}`}>
      <Label id={id} label={label} number={number} required={required} />
      {hint && (
        <div className="hint" id={`${id}-hint`}>
          {hint}
        </div>
      )}
      <div className="control control-area">
        <textarea
          id={id}
          name={id}
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          maxLength={maxLength}
          aria-invalid={error ? true : undefined}
          aria-required={required || undefined}
          aria-describedby={describedBy}
        />
        <span className="control-line" aria-hidden="true" />
      </div>
      {near && (
        <p className="char-count" aria-live="polite">
          {value.length} / {maxLength}
        </p>
      )}
      <FieldError id={id} message={error} />
    </div>
  );
}

/**
 * A set of choices drawn as engraved chips: one choice (radio) or several (checkbox).
 * `other` adds a text box beside "Other" when it is chosen, like the Google Form's "Other: ____".
 */
export function Choices({
  id,
  label,
  number,
  required,
  hint,
  error,
  className,
  options,
  multiple = false,
  value,
  onChange,
  columns,
  other,
  disabledOptions = [],
  renderOption,
}: Base & {
  options: readonly string[];
  multiple?: boolean;
  value: string | string[];
  onChange: (v: string | string[]) => void;
  columns?: number;
  other?: { value: string; onChange: (v: string) => void; error?: string; placeholder?: string; maxLength?: number };
  disabledOptions?: string[];
  renderOption?: (option: string) => ReactNode;
}) {
  const selected = Array.isArray(value) ? value : value ? [value] : [];
  const toggle = (o: string) => {
    if (!multiple) return onChange(o);
    onChange(selected.includes(o) ? selected.filter((x) => x !== o) : [...selected, o]);
  };
  const describedBy = [hint ? `${id}-hint` : '', error ? `${id}-err` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <fieldset className={`field choices${error ? ' has-error' : ''}${className ? ` ${className}` : ''}`} aria-describedby={describedBy} aria-required={required || undefined}>
      <legend className="label">
        {number !== undefined && <span className="q-num">{String(number).padStart(2, '0')}</span>}
        <span>
          {label}
          {required ? (
            <span className="req" aria-hidden="true">
              *
            </span>
          ) : (
            <span className="opt">optional</span>
          )}
        </span>
      </legend>
      {hint && (
        <div className="hint" id={`${id}-hint`}>
          {hint}
        </div>
      )}
      <div className="chip-grid" style={columns ? ({ '--cols': columns } as React.CSSProperties) : undefined}>
        {options.map((o) => {
          const on = selected.includes(o);
          const optId = `${id}-${o.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`;
          const disabled = disabledOptions.includes(o);
          return (
            <div key={o} className={`chip-wrap${o === 'Other' && other ? ' has-other' : ''}${on ? ' is-on' : ''}`}>
              <label className={`chip${multiple ? ' is-check' : ' is-radio'}${on ? ' is-on' : ''}${disabled ? ' is-disabled' : ''}`} htmlFor={optId}>
                <input
                  id={optId}
                  type={multiple ? 'checkbox' : 'radio'}
                  name={id}
                  value={o}
                  checked={on}
                  disabled={disabled}
                  onChange={() => toggle(o)}
                  aria-invalid={error ? true : undefined}
                />
                <span className="chip-mark" aria-hidden="true">
                  {multiple ? <Check width={13} height={13} strokeWidth={3} /> : <i />}
                </span>
                <span className="chip-text">{renderOption ? renderOption(o) : o === 'Other' && other ? 'Other:' : o}</span>
              </label>
              {o === 'Other' && other && on && (
                <div className={`other-input${other.error ? ' has-error' : ''}`}>
                  <input
                    id={`${id}-other`}
                    aria-label={`${typeof label === 'string' ? label : 'Answer'}: other`}
                    value={other.value}
                    onChange={(e) => other.onChange(e.target.value)}
                    placeholder={other.placeholder ?? 'Please specify'}
                    maxLength={other.maxLength ?? 120}
                    aria-invalid={other.error ? true : undefined}
                    aria-describedby={other.error ? `${id}-other-err` : undefined}
                    autoFocus
                  />
                  <FieldError id={`${id}-other`} message={other.error} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      <FieldError id={id} message={error} />
    </fieldset>
  );
}
