/**
 * Responsive artwork: AVIF first, WebP as fallback, 320w or 640w chosen by the
 * browser. Width and height are set so the layout never shifts, and images below
 * the fold are lazy-loaded and decoded off the main thread.
 */
type Props = { id: string; alt: string; sizes?: string; eager?: boolean; className?: string };

export function Picture({ id, alt, sizes = '(max-width: 700px) 92vw, 320px', eager = false, className }: Props) {
  const set = (ext: string) => `/img/${id}-320.${ext} 320w, /img/${id}-640.${ext} 640w`;
  return (
    <picture className={className}>
      <source type="image/avif" srcSet={set('avif')} sizes={sizes} />
      <source type="image/webp" srcSet={set('webp')} sizes={sizes} />
      <img
        src={`/img/${id}-320.webp`}
        alt={alt}
        width={640}
        height={400}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={eager ? 'high' : 'auto'}
      />
    </picture>
  );
}
