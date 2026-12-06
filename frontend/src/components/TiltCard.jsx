import { useRef } from 'react';

export default function TiltCard({
  children,
  className = '',
  spotlightColor = 'rgba(6, 182, 212, 0.16)',
  maxTilt = 8,
  cursorLabel,
}) {
  const cardRef = useRef(null);

  const handleMove = (e) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const nx = x / rect.width - 0.5;
    const ny = y / rect.height - 0.5;

    el.style.setProperty('--rx', `${(-ny * maxTilt).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${(nx * maxTilt * 1.15).toFixed(2)}deg`);
    el.style.setProperty('--mx', `${x}px`);
    el.style.setProperty('--my', `${y}px`);
    el.style.setProperty('--spot-opacity', '1');
  };

  const handleLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--spot-opacity', '0');
  };

  return (
    <div style={{ perspective: '1100px' }} className="w-full h-full">
      <div
        ref={cardRef}
        data-cursor={cursorLabel}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        className={`relative transition-[transform,box-shadow,border-color] duration-300 ease-out will-change-transform ${className}`}
        style={{
          transformStyle: 'preserve-3d',
          transform: 'rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg))',
        }}
      >
        {/* Pointer-following radial spotlight */}
        <div
          className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300 z-10"
          style={{
            opacity: 'var(--spot-opacity, 0)',
            background: `radial-gradient(320px circle at var(--mx, 50%) var(--my, 50%), ${spotlightColor}, transparent 68%)`,
          }}
        />
        {children}
      </div>
    </div>
  );
}
