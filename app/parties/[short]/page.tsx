import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DemographicStats } from "@/components/DemographicStats";
import { PartyBadge } from "@/components/PartyBadge";
import {
  PartyVotesExplorer,
  type PartyVoteRow,
} from "@/components/PartyVotesExplorer";
import { PartyFinances } from "@/components/PartyFinances";
import { ProfileTabs, type TabSpec } from "@/components/ProfileTabs";
import { buttonVariants } from "@/components/ui/button";
import {
  getGovernments,
  getMemberPartyHistory,
  getMembers,
  getParties,
  getPartyAgreement,
  getPartyFinances,
  getVoteMajorities,
  getVoteTopics,
  getVotesList,
} from "@/lib/data";
import { formatDateRange } from "@/lib/governments";
import { cn } from "@/lib/utils";
import type { Government, Member, MemberPartyHistory, Vote } from "@/lib/types";

export async function generateStaticParams() {
  const parties = await getParties();
  return parties.map((p) => ({ short: p.short }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ short: string }>;
}) {
  const { short } = await params;
  const party = (await getParties()).find((p) => p.short === short);
  return party ? { title: `${party.navn} — Magtinformation` } : {};
}

const FAR_FUTURE = "9999-99-99";
const TOPIC_MIN_VOTES = 5;

function membersDuring(
  members: Member[],
  partyHistory: Record<string, MemberPartyHistory>,
  partyShort: string,
  gov: Government | null,
): Member[] {
  return members.filter((m) => {
    if (!m.firstVoteDate || !m.lastVoteDate) return false;
    if (!gov) return m.isCurrentMF && m.partyShort === partyShort;
    const govEnd = gov.end ?? FAR_FUTURE;
    return (
      m.firstVoteDate <= govEnd &&
      m.lastVoteDate >= gov.start &&
      partyHistory[String(m.id)]?.timeline.some(
        (t) =>
          t.partyShort === partyShort &&
          (t.start ?? "") < govEnd &&
          (t.end ?? FAR_FUTURE) >= gov.start,
      )
    );
  });
}

export default async function PartyDetail({
  params,
  searchParams,
}: {
  params: Promise<{ short: string }>;
  searchParams: Promise<{ gov?: string }>;
}) {
  const { short } = await params;
  const sp = await searchParams;
  const govSlug = sp.gov ?? "";

  const [parties, members, governments, votes, majorities, agreement, voteTopics, finances, partyHistory] =
    await Promise.all([
      getParties(),
      getMembers(),
      getGovernments(),
      getVotesList(),
      getVoteMajorities(),
      getPartyAgreement(),
      getVoteTopics(),
      getPartyFinances(short),
      getMemberPartyHistory(),
    ]);

  const party = parties.find((p) => p.short === short);
  if (!party) notFound();
  const partyByShort = new Map(parties.map((p) => [p.short, p]));

  const selectedGov = governments.find((g) => g.slug === govSlug) ?? null;

  // Votes scoped to the selected government period (or all-time if none)
  const scopedVotes = selectedGov
    ? votes.filter(
        (v) =>
          v.dato >= selectedGov.start &&
          (selectedGov.end === null || v.dato < selectedGov.end),
      )
    : votes;

  const currentMembers = membersDuring(members, partyHistory, short, null);
  const totalEver = members.filter((m) =>
    partyHistory[String(m.id)]?.distinctParties.includes(short),
  ).length;

  // Voting pattern + cohesion (scoped)
  const voteCounts = { for: 0, imod: 0, hverken: 0, total: 0 };
  for (const v of scopedVotes) {
    const t = majorities[String(v.id)]?.[short];
    if (!t) continue;
    voteCounts.total++;
    if (t === 1) voteCounts.for++;
    else if (t === 2) voteCounts.imod++;
    else if (t === 4) voteCounts.hverken++;
  }
  const decided = voteCounts.for + voteCounts.imod + voteCounts.hverken;
  const cohesionPct = voteCounts.total
    ? Math.round((decided / voteCounts.total) * 100)
    : null;

  // Closest / furthest parties — agreement matrix is all-time only.
  // (Per-period agreement would require recomputing, which is heavy.)
  // We pre-build display strings here so AllyList doesn't need any lookups
  // or locale-formatters — the rows it receives are already render-ready,
  // which avoids hydration mismatches when this lives inside ProfileTabs.
  let closest: AllyListItem[] = [];
  let furthest: AllyListItem[] = [];
  if (agreement) {
    const i = agreement.parties.indexOf(short);
    if (i >= 0) {
      type Raw = { short: string; agreement: number; shared: number };
      const raw: Raw[] = agreement.parties
        .map((p, j) => ({
          short: p,
          agreement: agreement.matrix[i][j] ?? 0,
          shared: agreement.shared[i][j] ?? 0,
        }))
        .filter((r) => r.short !== short && r.shared >= 200);

      const toItem = (r: Raw): AllyListItem => {
        const p = partyByShort.get(r.short);
        return {
          short: r.short,
          navn: p?.navn ?? r.short,
          color: p?.color ?? "#888",
          letter: p?.letter ?? "?",
          partyOrder: p?.left_order ?? 99,
          agreementPct: (r.agreement * 100).toFixed(1),
          sharedFormatted: formatThousands(r.shared),
        };
      };

      closest = [...raw]
        .sort((a, b) => b.agreement - a.agreement)
        .slice(0, 5)
        .map(toItem);
      furthest = [...raw]
        .sort((a, b) => a.agreement - b.agreement)
        .slice(0, 5)
        .map(toItem);
    }
  }

  // Per-topic stance (scoped)
  type TopicStance = {
    topic: string;
    for: number;
    imod: number;
    hverken: number;
    total: number;
  };
  const topicStanceMap = new Map<string, TopicStance>();
  for (const v of scopedVotes) {
    const partyMaj = majorities[String(v.id)]?.[short];
    if (!partyMaj) continue;
    const ts = voteTopics[String(v.id)];
    if (!ts || ts.length === 0) continue;
    for (const t of ts) {
      const row = topicStanceMap.get(t) ?? {
        topic: t,
        for: 0,
        imod: 0,
        hverken: 0,
        total: 0,
      };
      if (partyMaj === 1) row.for++;
      else if (partyMaj === 2) row.imod++;
      else if (partyMaj === 4) row.hverken++;
      row.total++;
      topicStanceMap.set(t, row);
    }
  }
  const topicStanceAll = [...topicStanceMap.values()].filter(
    (r) => r.total >= TOPIC_MIN_VOTES,
  );
  const topicByVolume = [...topicStanceAll]
    .sort((a, b) => b.total - a.total)
    .slice(0, 12);
  const topicMostFor = [...topicStanceAll]
    .filter((r) => r.total >= 10)
    .sort((a, b) => b.for / b.total - a.for / a.total)
    .slice(0, 5);
  const topicMostImod = [...topicStanceAll]
    .filter((r) => r.total >= 10)
    .sort((a, b) => b.imod / b.total - a.imod / a.total)
    .slice(0, 5);

  // Per-vote rows for the explorer (scoped)
  const partyVoteRows: PartyVoteRow[] = [];
  for (const v of scopedVotes) {
    const stance = majorities[String(v.id)]?.[short];
    if (stance !== 1 && stance !== 2 && stance !== 4) continue;
    partyVoteRows.push({
      id: v.id,
      d: v.dato,
      v: !!v.vedtaget,
      ct: v.caseTitel,
      cn: v.caseNummer,
      s: stance,
    });
  }
  partyVoteRows.sort((a, b) => b.d.localeCompare(a.d));

  const tabs: TabSpec[] = [
    { id: "oversigt", label: "Oversigt" },
    { id: "stemmer", label: "Stemmer", count: partyVoteRows.length },
    { id: "emner", label: "Emner", count: topicByVolume.length },
    { id: "medlemmer", label: "Medlemmer" },
    {
      id: "okonomi",
      label: "Økonomi",
      count: finances.years.length || null,
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <Link href="/parties" className="text-sm text-[var(--color-muted)]">
          ← Partier
        </Link>
      </div>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <PartyBadge party={party} size="lg" />
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              {party.navn}
            </h1>
            <div className="mt-1 flex items-center gap-2 text-sm text-[var(--color-muted)]">
              <span>Bogstav {party.letter}</span>
              <span>·</span>
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ background: party.color }}
              />
              <span className="font-mono text-xs">{party.color}</span>
            </div>
          </div>
        </div>
        <Link
          href={`/parties/sammenlign?a=${party.short}`}
          className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
        >
          Sammenlign med…
        </Link>
      </header>

      <div className="grid grid-cols-3 gap-3">
        <Stat
          label="Nuværende MF'er"
          value={String(currentMembers.length)}
        />
        <Stat label="Medlemmer i alt" value={String(totalEver)} />
        <Stat
          label="Partienhed"
          value={cohesionPct != null ? `${cohesionPct}%` : "—"}
          hint={
            cohesionPct != null
              ? `flertal valgt i ${voteCounts.total.toLocaleString("da-DK")} afstemninger`
              : undefined
          }
        />
      </div>

      <GovFilter governments={governments} active={govSlug} short={short} />

      <ProfileTabs
        tabs={tabs}
        defaultTab="oversigt"
        panels={[
          {
            id: "oversigt",
            node: (
              <div className="space-y-10">
                <section>
                  <h2 className="mb-3 text-lg font-semibold tracking-tight">
                    Stemmemønster
                    {selectedGov && ` · ${selectedGov.name}`}
                  </h2>
                  {voteCounts.total === 0 ? (
                    <p className="text-sm text-[var(--color-muted)]">
                      Ingen data i denne periode.
                    </p>
                  ) : (
                    <PatternBar counts={voteCounts} />
                  )}
                </section>

                {(closest.length > 0 || furthest.length > 0) && (
                  <section className="grid gap-6 md:grid-cols-2">
                    <AllyList title="Stemmer mest med" rows={closest} />
                    <AllyList title="Stemmer mindst med" rows={furthest} />
                    <p className="text-xs text-[var(--color-muted)] md:col-span-2">
                      Beregnet på alle delte afstemninger i datasættet — ikke
                      filtreret af regering ovenfor.
                    </p>
                  </section>
                )}

                {currentMembers.length > 0 && (
                  <section>
                    <h2 className="mb-3 text-lg font-semibold tracking-tight">
                      Demografi · nuværende MF'er
                    </h2>
                    <DemographicStats
                      members={currentMembers}
                      refDate={new Date().toISOString().slice(0, 10)}
                      showParty={false}
                    />
                  </section>
                )}
              </div>
            ),
          },
          {
            id: "stemmer",
            node:
              partyVoteRows.length === 0 ? (
                <p className="text-sm text-[var(--color-muted)]">
                  Ingen afstemninger i denne periode.
                </p>
              ) : (
                <section>
                  <p className="mb-4 max-w-2xl text-xs text-[var(--color-muted)]">
                    {selectedGov
                      ? `Alle afstemninger under ${selectedGov.name} hvor ${party.navn}s flertal har taget stilling.`
                      : `Alle afstemninger hvor ${party.navn}s flertal har taget stilling.`}
                  </p>
                  <Suspense fallback={null}>
                    <PartyVotesExplorer
                      votes={partyVoteRows}
                      partyName={party.navn}
                    />
                  </Suspense>
                </section>
              ),
          },
          {
            id: "emner",
            node:
              topicByVolume.length === 0 ? (
                <p className="text-sm text-[var(--color-muted)]">
                  Ingen emnedata i denne periode.
                </p>
              ) : (
                <section className="space-y-6">
                  <p className="max-w-2xl text-xs text-[var(--color-muted)]">
                    Hvordan {party.navn}s flertal stemte fordelt på emneord.
                    Kun emner hvor partiet har stemt mindst{" "}
                    {TOPIC_MIN_VOTES} gange er med.
                  </p>

                  {(topicMostFor.length > 0 || topicMostImod.length > 0) && (
                    <div className="grid gap-6 md:grid-cols-2">
                      {topicMostFor.length > 0 && (
                        <div>
                          <h3 className="mb-2 text-sm font-semibold text-emerald-700">
                            Mest stemt for
                          </h3>
                          <ul className="space-y-1.5">
                            {topicMostFor.map((r) => (
                              <TopicRow
                                key={r.topic}
                                topic={r.topic}
                                forCount={r.for}
                                imodCount={r.imod}
                                hverkenCount={r.hverken}
                                total={r.total}
                                partyShort={short}
                              />
                            ))}
                          </ul>
                        </div>
                      )}
                      {topicMostImod.length > 0 && (
                        <div>
                          <h3 className="mb-2 text-sm font-semibold text-rose-700">
                            Mest stemt imod
                          </h3>
                          <ul className="space-y-1.5">
                            {topicMostImod.map((r) => (
                              <TopicRow
                                key={r.topic}
                                topic={r.topic}
                                forCount={r.for}
                                imodCount={r.imod}
                                hverkenCount={r.hverken}
                                total={r.total}
                                partyShort={short}
                              />
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  <div>
                    <h3 className="mb-2 text-sm font-semibold text-[var(--color-muted)]">
                      Hyppigste emner
                    </h3>
                    <ul className="space-y-1.5">
                      {topicByVolume.map((r) => (
                        <TopicRow
                          key={r.topic}
                          topic={r.topic}
                          forCount={r.for}
                          imodCount={r.imod}
                          hverkenCount={r.hverken}
                          total={r.total}
                          partyShort={short}
                        />
                      ))}
                    </ul>
                  </div>
                </section>
              ),
          },
          {
            id: "medlemmer",
            node: (
              <section className="space-y-6">
                <GovernmentBlock
                  heading="Aktive nu"
                  members={currentMembers}
                  party={party.color}
                />
                {governments.map((g) => {
                  const list = membersDuring(members, partyHistory, short, g);
                  if (list.length === 0) return null;
                  return (
                    <GovernmentBlock
                      key={g.slug}
                      heading={
                        <span className="flex flex-wrap items-baseline gap-3">
                          <Link
                            href={`/governments/${g.slug}`}
                            className="underline-offset-2 hover:underline"
                          >
                            {g.name}
                          </Link>
                          <span className="text-xs text-[var(--color-muted)]">
                            {formatDateRange(g)}
                          </span>
                        </span>
                      }
                      members={list}
                      party={party.color}
                    />
                  );
                })}
              </section>
            ),
          },
          {
            id: "okonomi",
            node: (
              <PartyFinances
                partyName={party.navn}
                years={finances.years}
                meta={finances.meta}
              />
            ),
          },
        ]}
      />
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────
// Government filter — server component, posts to ?gov=<slug>
// ────────────────────────────────────────────────────────────────────
function GovFilter({
  governments,
  active,
  short,
}: {
  governments: Government[];
  active: string;
  short: string;
}) {
  return (
    <form
      method="GET"
      action={`/parties/${short}`}
      className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-soft)] p-3 text-sm"
    >
      <label
        htmlFor="gov"
        className="text-xs text-[var(--color-muted)]"
      >
        Periode
      </label>
      <select
        id="gov"
        name="gov"
        defaultValue={active}
        className="rounded border border-[var(--color-line)] bg-white px-2 py-1.5"
      >
        <option value="">Alle perioder</option>
        {governments.map((g) => (
          <option key={g.slug} value={g.slug}>
            {g.name}
          </option>
        ))}
      </select>
      <button
        type="submit"
        className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
      >
        Anvend
      </button>
      {active && (
        <Link
          href={`/parties/${short}`}
          className="text-xs text-[var(--color-muted)] underline-offset-2 hover:text-[var(--color-ink)] hover:underline"
        >
          Nulstil
        </Link>
      )}
      <span className="ml-auto text-xs text-[var(--color-muted)]">
        Filtrer Stemmer + Emner + Stemmemønster
      </span>
    </form>
  );
}

type AllyListItem = {
  short: string;
  navn: string;
  color: string;
  letter: string;
  partyOrder: number;
  agreementPct: string;
  sharedFormatted: string;
};

/** Format an integer with Danish thousand-separators ("1234567" → "1.234.567")
 *  without using toLocaleString — Node and browser ICU data can disagree on
 *  the exact output, which causes hydration mismatches. */
function formatThousands(n: number): string {
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function AllyList({
  title,
  rows,
}: {
  title: string;
  rows: AllyListItem[];
}) {
  return (
    <div>
      <h2 className="mb-3 text-lg font-semibold tracking-tight">
        {title}
      </h2>
      <ul className="divide-y divide-[var(--color-line)] border-y border-[var(--color-line)]">
        {rows.map((r) => (
          <li key={r.short}>
            <Link
              href={`/parties/${r.short}`}
              className="flex items-center justify-between gap-3 py-2 hover:bg-[var(--color-soft)]"
            >
              <div className="flex items-center gap-2">
                <PartyBadge
                  party={{
                    short: r.short,
                    navn: r.navn,
                    color: r.color,
                    letter: r.letter,
                    left_order: r.partyOrder,
                  }}
                  size="sm"
                />
                <span className="text-sm">{r.navn}</span>
              </div>
              <div className="text-sm tabular-nums">
                {r.agreementPct}%
                <span className="ml-1 text-xs text-[var(--color-muted)]">
                  / {r.sharedFormatted}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function GovernmentBlock({
  heading,
  members,
  party,
}: {
  heading: React.ReactNode;
  members: Member[];
  party: string;
}) {
  const sorted = [...members].sort((a, b) =>
    (a.efternavn ?? "").localeCompare(b.efternavn ?? "", "da"),
  );
  return (
    <div className="rounded-lg border px-4 py-3" style={{ borderColor: party }}>
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <h3 className="text-sm font-medium">{heading}</h3>
        <span className="text-xs tabular-nums text-[var(--color-muted)]">
          {members.length}
        </span>
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
        {sorted.map((m) => (
          <li key={m.id}>
            <Link
              href={`/members/${m.id}`}
              className="block py-0.5 hover:underline"
            >
              {m.navn}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TopicRow({
  topic,
  forCount,
  imodCount,
  hverkenCount,
  total,
  partyShort,
}: {
  topic: string;
  forCount: number;
  imodCount: number;
  hverkenCount: number;
  total: number;
  partyShort: string;
}) {
  const fp = total ? Math.round((forCount / total) * 100) : 0;
  const ip = total ? Math.round((imodCount / total) * 100) : 0;
  const hp = Math.max(0, 100 - fp - ip);
  return (
    <li>
      <Link
        href={`/topics/${encodeURIComponent(topic)}`}
        className="block rounded px-2 py-1.5 hover:bg-[var(--color-soft)]"
        title={`${partyShort}'s flertal: ${forCount} for · ${imodCount} imod · ${hverkenCount} hverken · ${total} i alt`}
      >
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="truncate">{topic}</span>
          <span className="shrink-0 text-xs tabular-nums text-[var(--color-muted)]">
            {forCount}/{total}
          </span>
        </div>
        <div className="mt-1 flex h-1.5 overflow-hidden rounded-full">
          <div style={{ width: `${fp}%`, background: "#16a34a" }} />
          <div style={{ width: `${ip}%`, background: "#dc2626" }} />
          <div style={{ width: `${hp}%`, background: "#eab308" }} />
        </div>
      </Link>
    </li>
  );
}

function PatternBar({
  counts,
}: {
  counts: { for: number; imod: number; hverken: number; total: number };
}) {
  const decided = counts.for + counts.imod + counts.hverken;
  const pct = (n: number) => (decided ? (n / decided) * 100 : 0);
  return (
    <div className="space-y-2">
      <div className="flex h-3 overflow-hidden rounded-full">
        <div style={{ width: `${pct(counts.for)}%`, background: "#16a34a" }} />
        <div style={{ width: `${pct(counts.imod)}%`, background: "#dc2626" }} />
        <div style={{ width: `${pct(counts.hverken)}%`, background: "#eab308" }} />
      </div>
      <div className="flex flex-wrap gap-4 text-xs">
        <Item color="#16a34a" label="For" count={counts.for} pct={pct(counts.for)} />
        <Item color="#dc2626" label="Imod" count={counts.imod} pct={pct(counts.imod)} />
        <Item color="#eab308" label="Hverken" count={counts.hverken} pct={pct(counts.hverken)} />
      </div>
    </div>
  );
}

function Item({
  color,
  label,
  count,
  pct,
}: {
  color: string;
  label: string;
  count: number;
  pct: number;
}) {
  return (
    <span className="inline-flex items-center gap-2 tabular-nums">
      <span
        className="inline-block h-2 w-2 rounded-full"
        style={{ background: color }}
      />
      {label} {count.toLocaleString("da-DK")} ({Math.round(pct)}%)
    </span>
  );
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded border border-[var(--color-line)] p-3">
      <div className="text-xs text-[var(--color-muted)]">
        {label}
      </div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="text-xs text-[var(--color-muted)]">{hint}</div>}
    </div>
  );
}
