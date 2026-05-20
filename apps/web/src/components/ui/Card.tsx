import type { HTMLAttributes } from 'react';
import clsx from 'clsx';
import styles from './Card.module.css';

type Material = 'paper' | 'glass' | 'flat';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  material?: Material;
}

/**
 * Card — a surface primitive bound to a material.
 *
 * `paper` : warm off-white, soft warm shadow, deckle edge optional via `--card-deckle`.
 * `glass` : frosted backdrop-filter; only valid on top of busy backgrounds (e.g. the map).
 * `flat`  : pressed-into-page surface with inset hairlines (used for "principles" cards).
 */
export function Card({ material = 'paper', className, ...rest }: CardProps) {
  return <div className={clsx(styles.card, styles[`m_${material}`], className)} {...rest} />;
}
