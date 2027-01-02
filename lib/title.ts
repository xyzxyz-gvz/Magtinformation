/**
 * Everyday version of an official case title. Over half of them open with
 * "Forslag til lov om ændring af lov om …", so lists looked identical.
 */
export function shortTitle(title: string): string {
  const purpose = title.match(/^Forslag til lov om ændring af .*?\. \((.+)\)\.?$/s);
  const short = purpose
    ? purpose[1]
    : title
        .replace(/^Forslag til (lov|folketingsbeslutning) om,? /, "")
        .replace(/ \(borgerforslag\)/i, "")
        .replace(/\.$/, "");
  return short.charAt(0).toUpperCase() + short.slice(1);
}
