"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { MemberPhoto } from "@/components/MemberPhoto";
import type { Party } from "@/lib/types";

export type MeetMember = {
  id: number;
  navn: string;
  fornavn: string | null;
  efternavn: string | null;
  partyShort: string;
  photo: string | null;
};

type Props = {
  members: MeetMember[];
  parties: Party[];
};

export function MeetFolketinget({ members, parties }: Props) {
  const [party, setParty] = useState<string | null>(null);
  const row = useRef<HTMLUListElement>(null);
  const partyByShort = new Map(parties.map((p) => [p.short, p]));
  const present = parties
    .filter((p) => members.some((m) => m.partyShort === p.short))
    .sort((a, b) => a.left_order - b.left_order);

  // Fixed shuffle by id, so no party always comes first.
  const shown = members
    .filter((m) => !party || m.partyShort === party)
    .sort((a, b) => ((a.id * 2654435761) >>> 0) - ((b.id * 2654435761) >>> 0));

  const scroll = (direction: 1 | -1) =>
    row.current?.scrollBy({
      left: direction * row.current.clientWidth * 0.8,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });

  return (
    <div>
      <div className="flex items-center gap-4">
        <div role="group" aria-label="Vis ét parti" className="flex flex-1 flex-wrap gap-1.5">
          {present.map((p) => (
            <button
              key={p.short}
              type="button"
              title={p.navn}
              aria-label={p.navn}
              aria-pressed={party === p.short}
              onClick={() => setParty(party === p.short ? null : p.short)}
              className={`h-9 w-9 rounded-full text-sm font-semibold text-white transition active:scale-90 ${
                party && party !== p.short ? "opacity-35 hover:opacity-100" : ""
              }`}
              style={{ background: p.color }}
            >
              {p.letter}
            </button>
          ))}
        </div>
        <div className="hidden gap-2 sm:flex">
          <RowButton label="Bladr tilbage" onClick={() => scroll(-1)}>
            <ArrowLeft className="h-4 w-4" />
          </RowButton>
          <RowButton label="Bladr frem" onClick={() => scroll(1)}>
            <ArrowRight className="h-4 w-4" />
          </RowButton>
        </div>
      </div>
      <p aria-live="polite" className="mt-3 text-sm text-[var(--color-muted)]">
        {party ? partyByShort.get(party)?.navn : "Alle partier"}, {shown.length}{" "}
        {shown.length === 1 ? "medlem" : "medlemmer"}
      </p>

      {/* The key starts a new party from the first portrait */}
      <ul
        key={party}
        ref={row}
        className={`mt-4 grid snap-x auto-cols-max grid-flow-col justify-start gap-3 overflow-x-auto pb-3 [scrollbar-width:none] ${
          shown.length > 12 ? "grid-rows-2" : ""
        }`}
      >
        {shown.map((m) => {
          const p = partyByShort.get(m.partyShort);
          return (
            <li key={m.id} className="w-40 snap-start sm:w-48">
              <Link
                href={`/members/${m.id}`}
                className="group relative block aspect-square overflow-hidden rounded-xl no-underline"
                style={{ background: p?.color }}
              >
                {m.photo?.startsWith("/") ? (
                  <MemberPhoto
                    member={m}
                    className="h-full w-full border-0 transition duration-300 motion-safe:group-hover:scale-105"
                  />
                ) : (
                  <span
                    aria-hidden
                    className="absolute left-3 top-1 font-[family-name:var(--font-display)] text-7xl font-bold tracking-tighter text-white/35"
                  >
                    {(m.fornavn ?? m.navn).charAt(0)}
                    {m.efternavn?.charAt(0)}
                  </span>
                )}
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pb-2.5 pt-10 text-sm font-semibold leading-tight text-white">
                  {m.fornavn ? `${m.fornavn} ${m.efternavn ?? ""}`.trim() : m.navn}
                  <span className="block text-xs font-normal text-white/85">
                    {p?.navn ?? m.partyShort}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function RowButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--color-line)] transition hover:border-[var(--color-ink)] active:scale-90"
    >
      {children}
    </button>
  );
}
