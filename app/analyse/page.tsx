import Link from "next/link";

export const metadata = {
  title: "Analyse — Magtinformation",
};

const ANALYSES = [
  {
    href: "/analyse/koalitioner",
    title: "Koalitioner",
    body: "Hvor enige er partierne reelt? Matrice over hvor ofte hvert par stemmer ens.",
  },
  {
    href: "/analyse/afstemninger",
    title: "Tætteste og mest enige afstemninger",
    body: "De afstemninger hvor en håndfuld stemmer kunne have vendt resultatet — og dem hvor Folketinget stemte næsten enstemmigt.",
  },
  {
    href: "/partiskiftere",
    title: "Partiskiftere",
    body: "MF'er der har siddet for mere end én folketingsgruppe — med komplet tidslinje pr. person.",
  },
  {
    href: "/members/sammenlign",
    title: "Sammenlign to MF'er",
    body: "Stil to medlemmer side om side: enighed, demografi og en liste over de afstemninger de stemte forskelligt om.",
  },
  {
    href: "/parties/sammenlign",
    title: "Sammenlign to partier",
    body: "Hvor enige er partiernes flertal? Hvilke emner deler dem, og hvilke afstemninger har de stemt forskelligt om?",
  },
  {
    href: "/topics",
    title: "Emner",
    body: "Bladr i alle emneord. Hver emneside viser partiernes stemmemønster på lige præcis det område.",
  },
];

export default function AnalyseHub() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Analyse</h1>
        <p className="mt-3 max-w-2xl text-[var(--color-muted)]">
          Sider der dykker ned i mønstre på tværs af afstemninger, partier og
          MF'er. De arbejder alle på samme datasæt fra oda.ft.dk.
        </p>
      </div>

      <ul className="divide-y divide-[var(--color-line)] border-y border-[var(--color-line)]">
        {ANALYSES.map((a) => (
          <li key={a.href}>
            <Link
              href={a.href}
              className="group grid gap-1 py-5 no-underline hover:no-underline sm:grid-cols-[2fr_3fr] sm:gap-6"
            >
              <h2 className="text-xl font-semibold tracking-tight group-hover:underline">{a.title}</h2>
              <p className="text-sm leading-relaxed text-[var(--color-muted)]">{a.body}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
