import { forwardRef, type ButtonHTMLAttributes } from 'react';
import clsx from 'clsx';
import styles from './Button.module.css';

type Variant = 'metal' | 'ghost' | 'accent';
type Size = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  /** Render as a full-width block. */
  block?: boolean;
}

/**
 * Button — the primary tactile control.
 *
 * `metal`  : a milled aluminum key. Highlight edge on top, shadow edge below; presses inset.
 * `ghost`  : transparent until hover; for low-emphasis actions in toolbars.
 * `accent` : the only place where vermillion fills a control. Reserve for the single most
 *            important action on a screen (e.g. "Enter the map").
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'metal', size = 'md', block, className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={clsx(
        styles.btn,
        styles[`v_${variant}`],
        styles[`s_${size}`],
        block && styles.block,
        className,
      )}
      {...rest}
    />
  );
});
