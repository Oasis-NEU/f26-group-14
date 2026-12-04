// Single button with visual variants. Pages stay presentation-free by
// passing props instead of styling buttons inline.
//
//   variant      - 'primary' (filled red), 'outline' (border only), 'ghost'
//   size         - 'sm' | 'md' (default) | 'lg'
//   as           - swap the tag out when you need a <Link> or <a> instead of <button>
//   pending      - true while the request this button started is in flight.
//                  Disables the button, shows a spinner, and marks it aria-busy.
//                  Drive it from useAsyncAction so the button and the request
//                  can never disagree.
//   pendingLabel - text to show while pending (defaults to the normal label)
export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  as: Tag = 'button',
  className = '',
  type,
  pending = false,
  pendingLabel,
  disabled,
  ...rest
}) {
  const classes = ['btn', `btn--${variant}`]
  if (size === 'sm') classes.push('btn--sm')
  if (size === 'lg') classes.push('btn--lg')
  if (pending) classes.push('btn--pending')
  if (className) classes.push(className)

  // Default <button> to type="button" so forms don't accidentally submit.
  const buttonType = Tag === 'button' ? type ?? 'button' : type
  return (
    <Tag
      className={classes.join(' ')}
      type={buttonType}
      disabled={Tag === 'button' ? disabled || pending : undefined}
      aria-busy={pending || undefined}
      {...rest}
    >
      {pending && pendingLabel ? pendingLabel : children}
    </Tag>
  )
}
