import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import clsx from 'clsx';
import styles from './Input.module.css';

interface FieldProps {
  label?: string;
  help?: string;
  error?: string;
}

export interface TextFieldProps extends FieldProps, InputHTMLAttributes<HTMLInputElement> {}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, help, error, id, className, ...rest },
  ref,
) {
  const fieldId = id ?? `f-${rest.name ?? Math.random().toString(36).slice(2, 8)}`;
  return (
    <label htmlFor={fieldId} className={styles.field}>
      {label ? <span className={styles.label}>{label}</span> : null}
      <input
        ref={ref}
        id={fieldId}
        className={clsx(styles.control, className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${fieldId}-err` : help ? `${fieldId}-help` : undefined}
        {...rest}
      />
      {error ? (
        <span id={`${fieldId}-err`} className={styles.error}>
          {error}
        </span>
      ) : help ? (
        <span id={`${fieldId}-help`} className={styles.help}>
          {help}
        </span>
      ) : null}
    </label>
  );
});

export interface TextAreaProps extends FieldProps, TextareaHTMLAttributes<HTMLTextAreaElement> {}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { label, help, error, id, className, ...rest },
  ref,
) {
  const fieldId = id ?? `f-${rest.name ?? Math.random().toString(36).slice(2, 8)}`;
  return (
    <label htmlFor={fieldId} className={styles.field}>
      {label ? <span className={styles.label}>{label}</span> : null}
      <textarea
        ref={ref}
        id={fieldId}
        className={clsx(styles.control, styles.textarea, className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${fieldId}-err` : help ? `${fieldId}-help` : undefined}
        {...rest}
      />
      {error ? (
        <span id={`${fieldId}-err`} className={styles.error}>
          {error}
        </span>
      ) : help ? (
        <span id={`${fieldId}-help`} className={styles.help}>
          {help}
        </span>
      ) : null}
    </label>
  );
});
