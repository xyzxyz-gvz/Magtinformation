"use client";

import Link from "next/link";
import { useState } from "react";
import { SeatBoard } from "@/components/SeatBoard";
import type { BreakdownGroup } from "@/components/VoteBreakdownClient";
import { formatDate } from "@/lib/governments";
import type { Party } from "@/lib/types";

export type HallVote = {
  id: number;
  title: string;
  dato: string;
  vedtaget: boolean;
  forCount: number;
  imodCount: number;
  /** Party, then [member id, vote type]. Compact: every visitor downloads it. */
  seats: [string, [number, number][]][];
};

type Props = {
  recent: HallVote[];
  tightest: HallVote[];
  names: Record<number, string>;
  parties: Party[];
  children: React.ReactNode;
};

const LISTS = [
  { key: "recent", label: "Seneste afstemninger" },
  { key: "tightest", label: "Tætteste" },
] as const;

export function HomeHall({ recent, tightest, names, parties, children }: Props) {
  const lists = { recent, tightest };
  const [list, setList] = useState<keyof typeof lists>("recent");
  const [vote, setVote] = useState(recent[0]);

  const partyByShort = new Map(parties.map((p) => [p.short, p]));
  const groups = vote?.seats.map(([short, members]): BreakdownGroup => {
    const p = partyByShort.get(short);
    return {
      partyShort: short,
      partyName: p?.navn ?? short,
      partyLetter: p?.letter ?? "?",
      partyColor: p?.color ?? "#cbd5e1",
      partyOrder: p?.left_order ?? 99,
      members: members.map(([id, voteType]) => ({ id, navn: names[id], voteType })),
      counts: { for: 0, imod: 0, fravær: 0, hverken: 0 },
    };
  });

  return (
    <section className="mx-[calc(50%-50vw)] -mt-10 bg-[var(--color-hall)] pb-10 text-white">
      <div className="mx-auto grid max-w-5xl items-center gap-8 px-6 pb-8 pt-10 md:grid-cols-[4fr_5fr] md:gap-12 md:pt-12">
        <div>{children}</div>
        {vote && groups && (
          <div>
            {/* The key restarts the lights, so each vote sweeps in anew */}
            <SeatBoard key={vote.id} groups={groups} />
            <div aria-live="polite" className="mt-4">
              <p className="line-clamp-2 min-h-[3.25rem] text-lg font-semibold leading-snug">
                {vote.title}
              </p>
              <p className="mt-1 text-sm text-white/80">
                {vote.vedtaget ? "Vedtaget" : "Forkastet"} med {vote.forCount} for
                og {vote.imodCount} imod, {formatDate(vote.dato)}.{" "}
                <Link
                  href={`/votes/${vote.id}`}
                  className="whitespace-nowrap text-white underline underline-offset-2"
                >
                  Se hvem der stemte hvad
                </Link>
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="mx-auto flex max-w-5xl items-center gap-5 px-6">
        {LISTS.map((l) => (
          <button
            key={l.key}
            type="button"
            aria-pressed={list === l.key}
            onClick={() => {
              setList(l.key);
              setVote(lists[l.key][0]);
            }}
            className={`border-b-2 py-2 text-sm font-semibold transition active:opacity-60 ${
              list === l.key
                ? "border-[var(--color-lit-for)]"
                : "border-transparent text-white/75 hover:text-white"
            }`}
          >
            {l.label}
          </button>
        ))}
        <Link
          href={list === "recent" ? "/votes" : "/analyse/afstemninger"}
          className="ml-auto text-sm text-white/80 underline-offset-2 hover:text-white"
        >
          Se alle
        </Link>
      </div>

      <div className="mx-auto max-w-5xl px-6">
      <ul
        key={list}
        className="mt-3 flex snap-x gap-3 overflow-x-auto pb-3 [scrollbar-width:none]"
      >
        {lists[list].map((v) => {
          const active = v.id === vote?.id;
          return (
            <li key={v.id} className="w-60 shrink-0 snap-start">
              <button
                type="button"
                aria-pressed={active}
                onClick={() => setVote(v)}
                className={`flex h-full w-full flex-col rounded-xl p-4 text-left transition active:scale-[0.97] ${
                  active
                    ? "bg-white text-[var(--color-ink)]"
                    : "bg-white/10 hover:bg-white/15"
                }`}
              >
                <span className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight">
                  {v.forCount}–{v.imodCount}
                </span>
                <span className="mt-1 line-clamp-2 text-sm leading-snug">{v.title}</span>
                <span className="mt-auto pt-3 text-xs opacity-75">
                  {v.vedtaget ? "Vedtaget" : "Forkastet"} · {formatDate(v.dato)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      </div>
    </section>
  );
}
