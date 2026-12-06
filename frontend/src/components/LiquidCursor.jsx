import { useEffect, useRef, useState } from 'react';

export default function LiquidCursor({ theme = 'dark' }) {
  const dotRef = useRef(null);
  const blobRef = useRef(null);
  const [enabled, setEnabled] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [cursorText, setCursorText] = useState('');
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || window.matchMedia('(pointer: coarse)').matches) {
      return;
    }
    setEnabled(true);

    const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const dot = { x: mouse.x, y: mouse.y };
    const blob = { x: mouse.x, y: mouse.y };
    let rafId;

    const onMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      const target = e.target;
      setCursorText('');

      const isInteractive = Boolean(
        target?.closest?.('a, button, input, select, textarea, [role="button"]')
      );
      setHovering(isInteractive);
    };

    const onDown = () => setPressed(true);
    const onUp = () => setPressed(false);

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);

    const tick = () => {
      dot.x += (mouse.x - dot.x) * 0.48;
      dot.y += (mouse.y - dot.y) * 0.48;

      const dx = mouse.x - blob.x;
      const dy = mouse.y - blob.y;
      blob.x += dx * 0.15;
      blob.y += dy * 0.15;

      const speed = Math.min(26, Math.hypot(dx, dy));
      const angle = Math.atan2(dy, dx) * (180 / Math.PI);
      const stretchX = 1 + speed * 0.014;
      const stretchY = Math.max(0.78, 1 - speed * 0.007);

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${dot.x}px, ${dot.y}px, 0) translate(-50%, -50%)`;
      }
      if (blobRef.current) {
        blobRef.current.style.transform = `translate3d(${blob.x}px, ${blob.y}px, 0) translate(-50%, -50%) ${
          cursorText ? '' : `rotate(${angle}deg) scale(${stretchX}, ${stretchY})`
        }`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
    };
  }, [cursorText]);

  if (!enabled) return null;

  const isLight = theme === 'light';

  return (
    <>
      {/* Liquid trailing aura / labeled pill */}
      <div
        ref={blobRef}
        className={`fixed top-0 left-0 pointer-events-none z-[90] rounded-full flex items-center justify-center transition-[width,height,background-color,border-color] duration-200 ease-out ${
          cursorText
            ? 'w-16 h-16 bg-[#f59e0b]/95 border border-[#fbbf24] shadow-[0_0_30px_rgba(245,158,11,0.45)]'
            : hovering
            ? `w-14 h-14 bg-[#f59e0b]/20 border border-[#d97706]/80 ${isLight ? '' : 'mix-blend-screen shadow-[0_0_24px_rgba(245,158,11,0.3)]'}`
            : `w-9 h-9 ${isLight ? 'bg-[#0891b2]/10 border border-[#0891b2]/60' : 'bg-[#06b6d4]/12 border border-[#06b6d4]/55 mix-blend-screen shadow-[0_0_16px_rgba(6,182,212,0.22)]'}`
        } ${pressed ? 'scale-75' : ''}`}
      >
        {cursorText && (
          <span className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.08em] text-[#080d14]">
            {cursorText}
          </span>
        )}
      </div>

      {/* Inner telemetry dot */}
      <div
        ref={dotRef}
        className={`fixed top-0 left-0 pointer-events-none z-[91] rounded-full transition-[width,height,opacity,background-color] duration-150 ${
          cursorText
            ? 'w-0 h-0 opacity-0'
            : hovering
            ? 'w-2 h-2 bg-[#d97706]'
            : isLight
            ? 'w-1.5 h-1.5 bg-[#0f172a]'
            : 'w-1.5 h-1.5 bg-[#f1f5f9]'
        }`}
      />
    </>
  );
}
