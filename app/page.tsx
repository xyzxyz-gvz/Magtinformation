import { groupByParty } from "@/lib/voteGroups";
import { shortTitle } from "@/lib/title";
import Link from "next/link";
import { HomeHall, type HallVote } from "@/components/HomeHall";
import { MeetFolketinget } from "@/components/MeetFolketinget";
import { Button } from "@/components/ui/button";
import {
  getEnrichedVote,
  getGovernments,
  getMemberPartyHistory,
  getMembers,
  getParties,
  getVoteTopics,
  getVotesList,
} from "@/lib/data";
import { formatDateRange } from "@/lib/governments";
import type { Government, Vote } from "@/lib/types";

const HALL_LIMIT = 8;
const TOPICS_LIMIT = 12;
const TOPICS_FROM_RECENT = 300;
const TIGHTEST_MIN_DECIDED = 80;

export default async function HomePage() {
  const [governments, parties, votes, members, voteTopics, partyHistory] = await Promise.all([
    getGovernments(),
    getParties(),
    getVotesList(),
    getMembers(),
    getVoteTopics(),
    getMemberPartyHistory(),
  ]);

  const partyByShort = new Map(parties.map((p) => [p.short, p]));

  const totalVotes = votes.length;
  const passed = votes.reduce((n, v) => n + (v.vedtaget ? 1 : 0), 0);
  const passedPct = totalVotes ? Math.round((passed / totalVotes) * 100) : 0;
  const currentMFsList = members.filter((m) => m.isCurrentMF);
  const currentMFs = currentMFsList.length;
  const allMembers = members.length;
  const dates = votes.map((v) => v.dato).filter(Boolean);
  const minDate = dates.length ? dates.reduce((a, b) => (a < b ? a : b)) : null;
  const maxDate = dates.length ? dates.reduce((a, b) => (a > b ? a : b)) : null;

  const toHall = async (v: Vote): Promise<HallVote | null> => {
    const vote = await getEnrichedVote(v.id);
    if (!vote) return null;
    return {
      id: v.id,
      title: v.caseTitel ? shortTitle(v.caseTitel) : `Afstemning #${v.id}`,
      dato: v.dato,
      vedtaget: v.vedtaget,
      forCount: v.forCount,
      imodCount: v.imodCount,
      seats: groupByParty({ vote, members, parties, partyHistory }).map((g) => [
        g.partyShort,
        g.members.map((m) => [m.id, m.voteType]),
      ]),
    };
  };
  const [recent, tightest] = await Promise.all(
    [votes.slice(0, HALL_LIMIT), computeTightest(votes, HALL_LIMIT)].map(
      async (list) =>
        (await Promise.all(list.map(toHall))).filter((v) => v !== null),
    ),
  );
  const seated = new Set(
    [...recent, ...tightest].flatMap((v) =>
      v.seats.flatMap(([, seats]) => seats.map(([id]) => id)),
    ),
  );
  const names = Object.fromEntries(
    members.filter((m) => seated.has(m.id)).map((m) => [m.id, m.navn]),
  );

  const recentTopics = countRecentTopics(votes, voteTopics, TOPICS_FROM_RECENT)
    .slice(0, TOPICS_LIMIT);

  const meetMembers = currentMFsList.map((m) => ({
    id: m.id,
    navn: m.navn,
    fornavn: m.fornavn,
    efternavn: m.efternavn,
    partyShort: m.partyShort,
    photo: m.photo,
  }));

  const sortedGovs = [...governments].sort((a, b) =>
    b.start.localeCompare(a.start),
  );

  return (
    <div className="space-y-16">
      <HomeHall
        recent={recent}
        tightest={tightest}
        names={names}
        parties={parties}
      >
            <h1 className="text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">
              Hvad sker der i Folketinget?
            </h1>
            <p className="mt-5 text-base leading-relaxed text-white/80 sm:text-lg">
              Se hvad der blev stemt om, og hvad hvert medlem stemte.
            </p>
            <form action="/votes" className="mt-7 flex gap-2">
              <input
                type="search"
                name="q"
                aria-label="Søg i afstemninger"
                placeholder="Søg, fx klima"
                className="h-11 min-w-0 flex-1 rounded-md bg-white px-3 text-base text-[var(--color-ink)] placeholder:text-[var(--color-muted)]"
              />
              <Button size="lg" variant="secondary">
                Søg
              </Button>
            </form>
            <p className="mt-4 text-xs text-white/75">
              Uafhængigt projekt med data fra{" "}
              <a
                href="https://oda.ft.dk"
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-2"
              >
                oda.ft.dk
              </a>
              .{" "}
              <Link href="/om" className="underline underline-offset-2">
                Sådan er tallene lavet
              </Link>
            </p>
      </HomeHall>

      {/* MØD FOLKETINGET */}
      <section>
        <SectionHeader
          title="Mød din politiker"
          link={{ href: "/members", label: "Bladr alle MF'er →" }}
        />
        <div className="mt-6">
          <MeetFolketinget members={meetMembers} parties={parties} />
        </div>
      </section>

      {/* AKTUELLE EMNER */}
      {recentTopics.length > 0 && (
        <section>
          <SectionHeader
            title="Hvad er der diskuteret?"
            link={{ href: "/topics", label: "Alle emner →" }}
          />
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Emner i de seneste {TOPICS_FROM_RECENT} afstemninger. Jo større, jo
            flere.
          </p>
          <div className="mt-5 flex flex-wrap items-baseline gap-x-6 gap-y-2">
            {recentTopics.map((t) => (
              <Link
                key={t.topic}
                href={`/topics/${encodeURIComponent(t.topic)}`}
                title={`${t.count} afstemninger`}
                className="font-[family-name:var(--font-display)] font-bold leading-tight tracking-tight"
                style={{
                  fontSize: `${1.125 + 1.5 * (t.count / recentTopics[0].count)}rem`,
                }}
              >
                {t.topic}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* REGERINGER */}
      <section>
        <SectionHeader
          title="Skiftende regeringer"
          link={{ href: "/governments", label: "Sammenlign dem →" }}
        />
        <ol className="mt-6 flex snap-x gap-1 overflow-x-auto pb-3 [scrollbar-width:none]">
          {sortedGovs.map((g) => (
            <li
              key={g.slug}
              className="min-w-32 shrink-0 snap-start"
              style={{ width: `${yearsInOffice(g) * 4}rem` }}
            >
              <Link href={`/governments/${g.slug}`} className="group block">
                <span className="flex h-28 flex-col overflow-hidden rounded-lg">
                  {g.parties.map((short) => (
                    <span
                      key={short}
                      className="flex flex-1 items-center px-3 text-sm font-semibold text-white transition group-hover:brightness-110"
                      style={{ background: partyByShort.get(short)?.color }}
                    >
                      {partyByShort.get(short)?.letter ?? short}
                    </span>
                  ))}
                </span>
                <span className="mt-2 block text-sm font-semibold leading-snug group-hover:underline">
                  {g.name}
                </span>
                <span className="block text-xs text-[var(--color-muted)]">
                  {formatDateRange(g)}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      {/* KPI STRIP */}
      <section className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4">
        <BigStat
          href="/votes"
          value={totalVotes.toLocaleString("da-DK")}
          label="Afstemninger"
          sub={
            minDate && maxDate
              ? `${minDate.slice(0, 4)}–${maxDate.slice(0, 4)}`
              : undefined
          }
        />
        <BigStat
          href="/votes?outcome=passed"
          value={`${passedPct}%`}
          label="Vedtaget"
          sub={`${passed.toLocaleString("da-DK")} af ${totalVotes.toLocaleString("da-DK")}`}
        />
        <BigStat
          href="/members?status=current"
          value={currentMFs.toLocaleString("da-DK")}
          label="Nuværende MF'er"
          sub={`af ${allMembers.toLocaleString("da-DK")} registrerede`}
        />
        <BigStat
          href="/governments"
          value={String(governments.length)}
          label="Regeringer"
          sub="dækket i datasættet"
        />
      </section>

      {/* CLEARING NOTE */}
        <section
          id="clearing"
          className="rounded-xl border border-[var(--color-line)] bg-[var(--color-soft)] p-6 text-sm leading-relaxed"
        >
          <h2 className="font-semibold">
            Hvorfor står der så mange "Fravær"?
          </h2>
          <p className="mt-2 max-w-3xl text-[var(--color-ink)]">
            Mange fravær skyldes <strong>clearingsaftaler</strong> — to MF'er
            fra hver sin fløj aftaler at stemme blank, så magtbalancen ikke
            flyttes når den ene er forhindret. Et højt fraværstal er altså
            ikke automatisk udtryk for sløseri.{" "}
            <Link
              href="/om#metode"
              className="underline underline-offset-2 hover:text-[var(--color-ink)]"
            >
              Læs hvordan vi opgør tallene
            </Link>
            .
          </p>
        </section>
    </div>
  );
}

function SectionHeader({
  title,
  link,
}: {
  title: string;
  link?: { href: string; label: string };
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-[1.75rem]">
          {title}
        </h2>
      </div>
      {link && (
        <Link
          href={link.href}
          className="text-xs text-[var(--color-muted)] underline-offset-2 hover:text-[var(--color-ink)] hover:underline"
        >
          {link.label}
        </Link>
      )}
    </header>
  );
}

function BigStat({
  href,
  value,
  label,
  sub,
}: {
  href: string;
  value: string;
  label: string;
  sub?: string;
}) {
  return (
    <Link
      href={href}
      className="group block no-underline hover:no-underline"
    >
      <div className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight group-hover:underline sm:text-4xl">
        {value}
      </div>
      <div className="mt-1.5 text-xs font-medium">{label}</div>
      {sub && (
        <div className="mt-0.5 text-xs text-[var(--color-muted)]">{sub}</div>
      )}
    </Link>
  );
}

type Tightest = Vote & { decided: number; margin: number; marginPct: number };

function yearsInOffice(g: Government): number {
  const end = g.end ? Date.parse(g.end) : Date.now();
  return (end - Date.parse(g.start)) / (365.25 * 24 * 3600 * 1000);
}

function computeTightest(votes: Vote[], n: number): Tightest[] {
  const enriched = votes
    .map((v) => {
      const decided = v.forCount + v.imodCount;
      const margin = Math.abs(v.forCount - v.imodCount);
      return {
        ...v,
        decided,
        margin,
        marginPct: decided > 0 ? margin / decided : 1,
      };
    })
    .filter((v) => v.decided >= TIGHTEST_MIN_DECIDED);
  enriched.sort(
    (a, b) =>
      a.marginPct - b.marginPct ||
      a.margin - b.margin ||
      b.dato.localeCompare(a.dato),
  );
  return enriched.slice(0, n);
}

function countRecentTopics(
  votes: Vote[],
  voteTopics: Record<string, string[]>,
  recentN: number,
): { topic: string; count: number }[] {
  const counts = new Map<string, number>();
  const slice = votes.slice(0, recentN);
  for (const v of slice) {
    const ts = voteTopics[String(v.id)];
    if (!ts) continue;
    for (const t of ts) {
      counts.set(t, (counts.get(t) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([topic, count]) => ({ topic, count }))
    .sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic, "da"));
}
