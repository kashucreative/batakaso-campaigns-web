import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cx } from '../../../lib/cx';
import { RollText } from '../RollText';
import styles from './Button.module.css';

export type ButtonVariant = 'primary' | 'secondary';
export type ButtonSize = 'md' | 'lg';

interface ButtonOwnProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Trailing icon, e.g. <ArrowRightIcon />. */
  icon?: ReactNode;
  className?: string;
  /** String labels get the slot-reel hover roll; other content renders as-is. */
  children: ReactNode;
}

type AnchorButtonProps = ButtonOwnProps &
  Omit<ComponentPropsWithRef<'a'>, keyof ButtonOwnProps> & { href: string };

type NativeButtonProps = ButtonOwnProps &
  Omit<ComponentPropsWithRef<'button'>, keyof ButtonOwnProps> & { href?: undefined };

/** Renders an <a> when `href` is given, otherwise a <button type="button">. */
export type ButtonProps = AnchorButtonProps | NativeButtonProps;

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  className,
  children,
  ...rest
}: ButtonProps) {
  const classes = cx(styles.button, styles[variant], styles[size], className);
  const content = (
    <>
      {typeof children === 'string' ? <RollText text={children} /> : children}
      {icon && <span className={styles.icon}>{icon}</span>}
    </>
  );

  if (rest.href !== undefined) {
    return (
      <a {...rest} className={classes} data-roll-trigger="">
        {content}
      </a>
    );
  }

  return (
    <button type="button" {...rest} className={classes} data-roll-trigger="">
      {content}
    </button>
  );
}
