import type { HTMLAttributes } from 'react';
import { cx } from '../../../lib/cx';
import styles from './Container.module.css';

type ContainerElement = 'div' | 'header' | 'footer' | 'section' | 'nav';

export interface ContainerProps extends HTMLAttributes<HTMLElement> {
  as?: ContainerElement;
}

/** Centred page-width wrapper with the shared fluid side padding. */
export function Container({ as: Tag = 'div', className, ...rest }: ContainerProps) {
  return <Tag className={cx(styles.container, className)} {...rest} />;
}
