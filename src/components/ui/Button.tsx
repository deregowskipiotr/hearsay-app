import type { ComponentProps, MouseEventHandler } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
export type ButtonSize = 'md' | 'lg';

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

function assertNever(value: never): never {
  throw new Error(`Unexpected value: ${String(value)}`);
}

function getVariantClasses(variant: ButtonVariant): string {
  switch (variant) {
    case 'primary':
      return [
        'bg-accent text-on-accent border-ink/25',
        'shadow-[inset_0_1px_0_rgba(255,241,214,0.45)]',
        '[&:not(:disabled):not([aria-disabled="true"])]:hover:bg-ink',
        '[&:not(:disabled):not([aria-disabled="true"])]:hover:border-ink',
        '[&:not(:disabled):not([aria-disabled="true"])]:active:bg-accent/90',
      ].join(' ');
    case 'secondary':
      return [
        'bg-mahogany/30 text-ink border-accent/25 backdrop-blur-sm',
        'shadow-[inset_0_1px_0_rgba(255,241,214,0.08)]',
        '[&:not(:disabled):not([aria-disabled="true"])]:hover:bg-mahogany/55',
        '[&:not(:disabled):not([aria-disabled="true"])]:hover:border-accent/50',
        '[&:not(:disabled):not([aria-disabled="true"])]:active:bg-mahogany/70',
      ].join(' ');
    case 'ghost':
      return [
        'bg-transparent text-ink-muted border-transparent',
        '[&:not(:disabled):not([aria-disabled="true"])]:hover:bg-mahogany/32',
        '[&:not(:disabled):not([aria-disabled="true"])]:hover:border-accent/18',
        '[&:not(:disabled):not([aria-disabled="true"])]:hover:text-ink',
        '[&:not(:disabled):not([aria-disabled="true"])]:active:bg-mahogany/48',
      ].join(' ');
    default:
      return assertNever(variant);
  }
}

function getSizeClasses(size: ButtonSize): string {
  switch (size) {
    case 'md':
      return 'min-h-11 px-5 py-2.5 text-[0.95rem]';
    case 'lg':
      return 'min-h-12 px-7 py-3 text-[1.02rem]';
    default:
      return assertNever(size);
  }
}

export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled = false,
  'aria-disabled': ariaDisabled,
  className,
  onClick,
  ref,
  ...rest
}: ButtonProps) {
  const isAriaDisabled = ariaDisabled === true || ariaDisabled === 'true';
  const isDisabled = disabled || isAriaDisabled;

  const handleClick: MouseEventHandler<HTMLButtonElement> = (event) => {
    if (isDisabled) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };

  const classes = [
    'inline-flex items-center justify-center gap-2 rounded-md border font-display font-medium tracking-[0.01em] leading-none select-none',
    'transition-[background-color,border-color,color] duration-180 ease-out',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
    isDisabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer',
    getVariantClasses(variant),
    getSizeClasses(size),
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      aria-disabled={isDisabled ? true : undefined}
      onClick={handleClick}
      className={classes}
      {...rest}
    />
  );
}
