import { useEffect, useState } from 'react';

/**
 * Whether a logo is mostly light (made for a dark background). Shop logos are uploaded
 * for the dark sidebar, so a white logo would vanish on a white bar.
 */
const SAMPLE_SIZE = 32;
const LIGHT_LUMINANCE = 0.75;
const MIN_ALPHA = 32;

export type LogoTone = 'light' | 'dark' | 'unknown';

function toneOf(image: HTMLImageElement): LogoTone {
  const canvas = document.createElement('canvas');
  canvas.width = SAMPLE_SIZE;
  canvas.height = SAMPLE_SIZE;
  const context = canvas.getContext('2d');
  if (!context) return 'unknown';
  context.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  const { data } = context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  let total = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < MIN_ALPHA) continue;
    total += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
    count += 1;
  }
  if (count === 0) return 'unknown';
  return total / count > LIGHT_LUMINANCE ? 'light' : 'dark';
}

/** 'unknown' while loading or when the file can't be read (e.g. no CORS). */
export function useLogoTone(url: string | null): LogoTone {
  const [tone, setTone] = useState<LogoTone>('unknown');
  useEffect(() => {
    if (!url) return undefined;
    let isCancelled = false;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      try {
        if (!isCancelled) setTone(toneOf(image));
      } catch (error) {
        console.error('Could not read the logo colours:', error);
      }
    };
    image.onerror = () => console.error('Could not load the logo to check its colours.');
    image.src = url;
    return () => {
      isCancelled = true;
    };
  }, [url]);
  return tone;
}
