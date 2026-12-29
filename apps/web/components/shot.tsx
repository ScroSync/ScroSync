import type { CSSProperties } from 'react';
import Image, { type StaticImageData } from 'next/image';

const GLOW = { blue: 'rgba(47,111,168,0.35)', amber: 'rgba(122,90,30,0.4)' };

/**
 * A screen of the app at phone size, showing the sample library, in a plain frame. `overlay` is a later state of the
 * same screen: it lies on top, so a scroll animation can fade it in. `fixed` is the status bar and the tabs: with it,
 * `src` is a page taller than the phone, and a scroll animation can move that page behind them.
 */
export function Shot({ src, alt, fixed, overlay, overlayClassName = '', priority, glow, className = '', sizes = '(min-width: 1024px) 390px, 78vw' }: {
  src: StaticImageData;
  alt: string;
  fixed?: StaticImageData;
  overlay?: StaticImageData;
  overlayClassName?: string;
  priority?: boolean;
  glow?: keyof typeof GLOW;
  className?: string;
  sizes?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      {glow ? (
        <div
          aria-hidden
          className="pointer-events-none absolute top-[30%] left-1/2 aspect-square w-[280%] -translate-x-1/2 -translate-y-1/2"
          style={{ background: `radial-gradient(closest-side, ${GLOW[glow]}, transparent)` }}
        />
      ) : null}
      {/* Radii are shares of the width and height, so the frame keeps its shape at every size. */}
      <div className={`relative overflow-clip rounded-[13.6%/6.5%] border-[7px] border-[#26262c] bg-bg shadow-[0_36px_80px_rgba(0,0,0,0.7)] ${fixed ? 'aspect-[404/858]' : ''}`}>
        <Image
          src={src}
          alt={alt}
          preload={priority}
          fetchPriority={priority ? 'high' : undefined}
          sizes={sizes}
          className={`block h-auto w-full ${fixed ? 'screen' : ''}`}
          style={fixed ? ({ '--travel': `${(fixed.height / src.height - 1) * 100}%` } as CSSProperties) : undefined}
        />
        {fixed ? <div aria-hidden className="absolute inset-x-0 top-0 h-[7%] bg-linear-to-b from-bg from-60% to-transparent" /> : null}
        {fixed ? <Image src={fixed} alt="" sizes={sizes} className="absolute inset-x-0 top-0 h-auto w-full" /> : null}
        {overlay ? <Image src={overlay} alt="" sizes={sizes} className={`absolute inset-0 h-full w-full ${overlayClassName}`} /> : null}
      </div>
    </div>
  );
}
