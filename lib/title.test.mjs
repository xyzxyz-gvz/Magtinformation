// Run: node --experimental-strip-types lib/title.test.mjs
import assert from "node:assert/strict";
import { shortTitle } from "./title.ts";

assert.equal(
  shortTitle("Forslag til lov om ændring af kursgevinstloven. (Indførelse af beskatning (EU) m.v.)."),
  "Indførelse af beskatning (EU) m.v.",
);
assert.equal(shortTitle("Forslag til lov om ændring af straffeloven."), "Ændring af straffeloven");
assert.equal(
  shortTitle("Forslag til folketingsbeslutning om, at Danmark gør noget (borgerforslag)."),
  "At Danmark gør noget",
);
assert.equal(shortTitle("Forslag til finanslov for finansåret 2027."), "Forslag til finanslov for finansåret 2027");
console.log("ok");
