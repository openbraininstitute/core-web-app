'use client';

import { cn } from '@/utils/css-class';

/** Where along the foot of the page the buddy stands, 0 (left) to 1 (right), for slide `index`. */
function along(index: number, count: number) {
  return count > 1 ? index / (count - 1) : 0;
}

/** Nori, a neuron: a round body with a face, dendrites for arms, and an axon for a tail. */
function Nori() {
  return (
    <svg viewBox="0 0 120 120" className="h-full w-full overflow-visible" role="img">
      <title>Nori the neuron</title>
      <defs>
        <radialGradient id="nori-body" cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#ffb3d9" />
          <stop offset="60%" stopColor="#c77dff" />
          <stop offset="100%" stopColor="#8f5cf7" />
        </radialGradient>
      </defs>
      {/* the axon, a wiggling tail with its terminals */}
      <g className="nori-tail">
        <path
          d="M78 86 C 92 98, 100 92, 108 104"
          fill="none"
          stroke="#8f5cf7"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="109" cy="106" r="4" fill="#ffd43b" />
        <circle cx="114" cy="99" r="3" fill="#ffd43b" />
      </g>
      {/* the dendrites, two branching arms */}
      <g className="nori-arm nori-arm-left">
        <path
          d="M34 50 C 22 40, 18 30, 12 22 M22 36 C 14 36, 9 40, 5 38"
          fill="none"
          stroke="#8f5cf7"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="12" cy="21" r="3.5" fill="#ff8fab" />
        <circle cx="5" cy="38" r="3" fill="#ff8fab" />
      </g>
      <g className="nori-arm nori-arm-right">
        <path
          d="M86 50 C 98 40, 102 30, 108 22 M98 36 C 106 36, 111 40, 115 38"
          fill="none"
          stroke="#8f5cf7"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="108" cy="21" r="3.5" fill="#ff8fab" />
        <circle cx="115" cy="38" r="3" fill="#ff8fab" />
      </g>
      {/* feet */}
      <ellipse cx="48" cy="100" rx="9" ry="5" fill="#8f5cf7" />
      <ellipse cx="72" cy="100" rx="9" ry="5" fill="#8f5cf7" />
      {/* the soma, with its face */}
      <circle cx="60" cy="64" r="34" fill="url(#nori-body)" />
      <g className="nori-eyes">
        <ellipse cx="48" cy="58" rx="7" ry="9" fill="#fff" />
        <ellipse cx="72" cy="58" rx="7" ry="9" fill="#fff" />
        <circle cx="49.5" cy="60" r="4" fill="#2b1250" />
        <circle cx="73.5" cy="60" r="4" fill="#2b1250" />
        <circle cx="51" cy="58" r="1.4" fill="#fff" />
        <circle cx="75" cy="58" r="1.4" fill="#fff" />
      </g>
      <ellipse cx="40" cy="72" rx="5" ry="3" fill="#ff6b9d" opacity="0.6" />
      <ellipse cx="80" cy="72" rx="5" ry="3" fill="#ff6b9d" opacity="0.6" />
      <path
        d="M51 74 Q 60 83, 69 74"
        fill="none"
        stroke="#2b1250"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * The buddy of a course told for children: it hops along the foot of the page from slide to slide,
 * further right as the course goes on, and says the slide's `buddy` line in a bubble.
 */
export function Buddy({ index, count, line }: { index: number; count: number; line?: string }) {
  const at = along(index, count);
  // the bubble on the side with more room
  const bubbleLeft = at > 0.55;

  return (
    <div
      className="learn-buddy pointer-events-none fixed bottom-14 z-20 max-sm:bottom-20"
      style={{ left: `calc(1rem + (100vw - 8.5rem) * ${at})` }}
    >
      {/* keyed by the slide, so the hop and the wave play again on every one */}
      <div key={index} className="learn-buddy-hop relative size-28 max-sm:size-16">
        <div className="learn-buddy-float h-full w-full">
          <Nori />
        </div>
        {line && (
          <div
            className={cn(
              'learn-buddy-bubble absolute bottom-[62%] w-max max-w-72 rounded-3xl border-[3px] border-[#c77dff] bg-white px-4 py-2.5 text-lg leading-snug font-medium text-[#3b1d6e] shadow-[0_6px_0_#ead9ff] max-sm:max-w-52 max-sm:text-sm',
              bubbleLeft ? 'right-[104%] origin-bottom-right' : 'left-[104%] origin-bottom-left'
            )}
          >
            {line}
          </div>
        )}
      </div>
    </div>
  );
}
