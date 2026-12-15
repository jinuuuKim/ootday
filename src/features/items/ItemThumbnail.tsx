import { useBlobUrl } from '@/shared/hooks/useBlobUrl';

type ItemThumbnailProps = {
  imageKey: string | undefined;
  alt: string;
  className?: string;
};

export function ItemThumbnail({ imageKey, alt, className = '' }: ItemThumbnailProps) {
  const url = useBlobUrl(imageKey);
  return url ? (
    <img src={url} alt={alt} className={`h-full w-full object-contain ${className}`} />
  ) : (
    <div className={`h-full w-full animate-pulse rounded-xl bg-accent-soft ${className}`} />
  );
}
