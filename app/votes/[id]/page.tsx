import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CaseTimeline } from "@/components/CaseTimeline";
import { CaseTypeBadge } from "@/components/CaseTypeBadge";
import { SeatBoard, SeatMark } from "@/components/SeatBoard";
import { VoteBreakdownClient } from "@/components/VoteBreakdownClient";
import { shortTitle } from "@/lib/title";
import { groupByParty } from "@/lib/voteGroups";
import {
  getCaseSummary,
  getCaseTimeline,
  getEnrichedVote,
  getGovernments,
  getMemberPartyHistory,
  getMembers,
  getParties,
  getVote,
} from "@/lib/data";
import { formatDate, getGovernmentForDate } from "@/lib/governments";
import { VOTE_LABELS } from "@/lib/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const vote = await getVote(Number((await params).id));
  if (!vote) return {};
  const title = vote.caseTitel ? shortTitle(vote.caseTitel) : `Afstemning #${vote.id}`;
  return {
    title: `${title} — Magtinformation`,
    description: `${vote.vedtaget ? "Vedtaget" : "Forkastet"} ${formatDate(vote.dato)}: ${vote.forCount} for, ${vote.imodCount} imod.`,
  };
}

export default async function VoteDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const voteId = Number(id);
  if (!Number.isFinite(voteId)) notFound();

  const [vote, enriched, governments, members, parties, partyHistory] = await Promise.all([
    getVote(voteId),
    getEnrichedVote(voteId),
    getGovernments(),
    getMembers(),
    getParties(),
    getMemberPartyHistory(),
  ]);

  if (!vote) notFound();

  const caseSummary = await getCaseSummary(vote.sagstrinid);
  const timeline = await getCaseTimeline(caseSummary?.sagid ?? null);

  const government = getGovernmentForDate(governments, vote.dato);
  const total =
    vote.forCount + vote.imodCount + vote.fraværCount + vote.hverkenCount;

  const groups =
    enriched && groupByParty({ vote: enriched, members, parties, partyHistory });

  return (
    <div className="space-y-10">
      <div>
        <Link href="/votes" className="text-sm text-[var(--color-muted)]">
          ← Afstemninger
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <CaseTypeBadge
            caseNummer={vote.caseNummer}
            caseTitel={vote.caseTitel}
            size="md"
          />
          {vote.caseNummer && (
            <span className="text-sm tabular-nums text-[var(--color-muted)]">
              {vote.caseNummer}
            </span>
          )}
        </div>
        <h1 className="mt-2 max-w-3xl text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
          {vote.caseTitel ? shortTitle(vote.caseTitel) : vote.konklusion ?? `Afstemning #${vote.id}`}
        </h1>
        {vote.caseTitel && shortTitle(vote.caseTitel) !== vote.caseTitel && (
          <p className="mt-2 max-w-3xl text-sm text-[var(--color-muted)]">
            {vote.caseTitel}
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-[var(--color-muted)]">
          <span className="tabular-nums">{formatDate(vote.dato)}</span>
          <span>·</span>
          <span>
            {caseSummary?.stepTitel
              ? `${vote.type ?? "Afstemning"} (${caseSummary.stepTitel})`
              : vote.type ?? "Afstemning"}
          </span>
          {government && (
            <>
              <span>·</span>
              <Link
                href={`/governments/${government.slug}`}
                className="underline-offset-2 hover:underline"
              >
                {government.name}
              </Link>
            </>
          )}
        </div>
      </div>

      <section
        aria-label="Resultat"
        className="grid items-center gap-6 rounded-2xl bg-[var(--color-hall)] p-5 text-white sm:p-8 md:grid-cols-[3fr_2fr]"
      >
        {groups && <SeatBoard groups={groups} />}
        <div>
          <p className="font-[family-name:var(--font-display)] text-4xl font-bold tracking-tight">
            {vote.vedtaget ? "Vedtaget" : "Forkastet"}
          </p>
          <dl className="mt-4 divide-y divide-white/15">
            <Tally type={1} count={vote.forCount} total={total} />
            <Tally type={2} count={vote.imodCount} total={total} />
            <Tally type={4} count={vote.hverkenCount} total={total} />
            <Tally type={3} count={vote.fraværCount} total={total} />
          </dl>
          {vote.fraværCount > total / 4 && (
            <p className="mt-3 text-xs text-white/75">
              Meget fravær er ofte aftalt på forhånd.{" "}
              <Link href="/#clearing" className="underline underline-offset-2">
                Se hvorfor
              </Link>
            </p>
          )}
        </div>
      </section>

      {groups ? (
        <section>
          <h2 className="mb-3 text-lg font-semibold tracking-tight">
            Stemmer pr. parti
          </h2>
          <VoteBreakdownClient groups={groups} />
          <p className="mt-3 text-xs text-[var(--color-muted)]">
            Klik på et parti for at se, hvad hvert medlem stemte. Partiet er
            det, medlemmet sad for på afstemningsdagen.
          </p>
        </section>
      ) : (
        <p className="rounded border border-dashed border-[var(--color-line)] p-4 text-sm text-[var(--color-muted)]">
          Detaljerede stemmer er kun tilgængelige for de seneste afstemninger.
        </p>
      )}

      {caseSummary?.resume && (
        <section>
          <h2 className="mb-2 text-lg font-semibold tracking-tight">
            Om sagen
          </h2>
          <p className="whitespace-pre-line text-sm leading-relaxed">
            {caseSummary.resume}
          </p>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--color-muted)]">
            {caseSummary.sagsstatus && (
              <span>Status: {caseSummary.sagsstatus}</span>
            )}
            {caseSummary.lovnummer && (
              <span>
                Lov nr. {caseSummary.lovnummer}
                {caseSummary.lovnummerdato
                  ? ` af ${formatDate(caseSummary.lovnummerdato)}`
                  : ""}
              </span>
            )}
            {caseSummary.retsinformationsurl && (
              <a
                href={caseSummary.retsinformationsurl}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-2 hover:text-[var(--color-ink)]"
              >
                Retsinformation ↗
              </a>
            )}
            {vote.caseUrl && (
              <a
                href={vote.caseUrl}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-2 hover:text-[var(--color-ink)]"
              >
                Sagsside ↗
              </a>
            )}
          </div>
        </section>
      )}

      {timeline.length > 0 && (
        <details>
          <summary className="mb-2 cursor-pointer py-1 text-lg font-semibold tracking-tight">
            Sagens forløb ({timeline.length} trin)
          </summary>
          <p className="mb-3 max-w-2xl text-xs text-[var(--color-muted)]">
            Tidslinje over sagens behandlingsskridt fra fremsættelse til
            endelig vedtagelse eller forkastelse. Den fremhævede række er
            skridtet denne afstemning hører til.
          </p>
          <CaseTimeline
            timeline={timeline}
            highlightStepId={vote.sagstrinid}
          />
        </details>
      )}

      {vote.konklusion && (
        <section>
          <h2 className="mb-2 text-lg font-semibold tracking-tight">
            Konklusion
          </h2>
          <p className="whitespace-pre-line text-sm leading-relaxed">
            {vote.konklusion}
          </p>
        </section>
      )}

      {caseSummary?.afstemningskonklusion &&
        caseSummary.afstemningskonklusion !== vote.konklusion && (
          <section>
            <h2 className="mb-2 text-lg font-semibold tracking-tight">
              Afstemningskonklusion
            </h2>
            <p className="whitespace-pre-line text-sm leading-relaxed">
              {caseSummary.afstemningskonklusion}
            </p>
          </section>
        )}
    </div>
  );
}

function Tally({
  type,
  count,
  total,
}: {
  type: number;
  count: number;
  total: number;
}) {
  const pct = total ? Math.round((count / total) * 100) : 0;
  return (
    <div className="flex items-baseline gap-3 py-2">
      <dt className="flex-1 text-sm">
        <SeatMark type={type} />
        {VOTE_LABELS[type]}
      </dt>
      <dd className="text-xl font-semibold tabular-nums">{count}</dd>
      <dd className="w-10 text-right text-sm tabular-nums text-white/75">{pct}%</dd>
    </div>
  );
}
