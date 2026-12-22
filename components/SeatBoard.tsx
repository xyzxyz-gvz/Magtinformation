import type { BreakdownGroup } from "@/components/VoteBreakdownClient";
import { VOTE_LABELS } from "@/lib/types";

const ROWS = 7;
const INNER = 42;
const GAP = 9;
const LABEL_RADIUS = INNER + ROWS * GAP + 1;
const LABEL_MIN_SEATS = 4;

/** Seats in a half circle, ordered left to right. */
function layout(n: number) {
  const radii = Array.from({ length: ROWS }, (_, i) => INNER + i * GAP);
  const sum = radii.reduce((a, r) => a + r, 0);
  let placed = 0;
  let cumulative = 0;
  return radii
    .flatMap((r) => {
      cumulative += r;
      const count = Math.round((n * cumulative) / sum) - placed;
      placed += count;
      return Array.from({ length: count }, (_, i) => ({
        r,
        angle: count > 1 ? Math.PI * (1 - i / (count - 1)) : Math.PI / 2,
      }));
    })
    .sort((a, b) => b.angle - a.angle || a.r - b.r);
}

const x = (r: number, angle: number) => (r * Math.cos(angle)).toFixed(2);
const y = (r: number, angle: number) => (-r * Math.sin(angle)).toFixed(2);

/**
 * The chamber as a voting board: one light per member, parties from left to
 * right. Shape as well as colour tells the votes apart (for = round,
 * imod = square, hverken = diamond, fravær = unlit ring).
 */
export function SeatBoard({ groups }: { groups: BreakdownGroup[] }) {
  const members = groups.flatMap((g) => g.members.map((m) => ({ ...m, group: g })));
  const seats = layout(members.length);
  const count = (type: number) => members.filter((m) => m.voteType === type).length;

  let start = 0;
  const labels = groups.flatMap((g) => {
    const middle = seats[start + Math.floor(g.members.length / 2)];
    start += g.members.length;
    return g.members.length >= LABEL_MIN_SEATS && g.partyShort !== "UFG"
      ? [{ letter: g.partyLetter, key: g.partyShort, angle: middle.angle }]
      : [];
  });

  return (
    <svg
      viewBox="-114 -114 228 120"
      role="img"
      aria-label={`Salen: ${count(1)} for, ${count(2)} imod, ${count(4)} hverken for eller imod, ${count(3)} fraværende`}
      className="block w-full"
    >
      {members.map((m, i) => {
        const { r, angle } = seats[i];
        return (
          <g key={m.id} transform={`translate(${x(r, angle)} ${y(r, angle)})`}>
            <g
              className="seat"
              style={{ animationDelay: `${Math.round((1 - angle / Math.PI) * 500)}ms` }}
            >
              <title>
                {`${m.navn} (${m.group.partyName}): ${VOTE_LABELS[m.voteType] ?? "?"}`}
              </title>
              <Mark type={m.voteType} />
            </g>
          </g>
        );
      })}
      <g aria-hidden textAnchor="middle" fill="#fff" fontSize="7" fontWeight="600">
        {labels.map((l) => (
          <text key={l.key} x={x(LABEL_RADIUS, l.angle)} y={y(LABEL_RADIUS, l.angle)} dy="2.4" fillOpacity="0.75">
            {l.letter}
          </text>
        ))}
      </g>
    </svg>
  );
}

function Mark({ type }: { type: number }) {
  if (type === 1) return <circle r="3.1" fill="var(--color-lit-for)" />;
  if (type === 2)
    return (
      <rect x="-2.8" y="-2.8" width="5.6" height="5.6" rx="0.6" fill="var(--color-lit-imod)" />
    );
  if (type === 4)
    return (
      <rect x="-2.5" y="-2.5" width="5" height="5" transform="rotate(45)" fill="var(--color-lit-hverken)" />
    );
  return <circle r="2.6" fill="transparent" stroke="#fff" strokeOpacity="0.45" strokeWidth="0.8" />;
}

/** The same mark, sized for a legend. */
export function SeatMark({ type }: { type: number }) {
  return (
    <svg viewBox="-4 -4 8 8" aria-hidden className="mr-2 inline-block h-3.5 w-3.5">
      <Mark type={type} />
    </svg>
  );
}
