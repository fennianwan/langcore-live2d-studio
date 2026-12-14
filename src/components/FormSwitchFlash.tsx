import React, { useEffect, useRef } from 'react';

/** Short radial burst shown over the stage while a pack switches to another of its `forms`. */
export const FormSwitchFlash: React.FC = () => {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof el.animate !== 'function') return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const anim = el.animate(
      [
        { opacity: 0, transform: 'scale(0.55)' },
        { opacity: 1, transform: 'scale(1)', offset: 0.18 },
        { opacity: 0, transform: 'scale(1.4)' },
      ],
      { duration: reduce ? 10 : 800, easing: 'ease-out', fill: 'forwards' }
    );
    return () => anim.cancel();
  }, []);
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none z-20"
      style={{
        opacity: 0,
        background:
          'radial-gradient(circle at 50% 36%, rgba(255,255,255,0.95) 0%, rgba(196,255,232,0.6) 16%, rgba(255,96,64,0.22) 36%, rgba(255,255,255,0) 64%)',
      }}
    />
  );
};
