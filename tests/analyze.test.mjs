import assert from "node:assert/strict";
import { test } from "node:test";
import { proseUnits, splitSentences, countWords, sparkline, bar, undefinedAbbreviations, readout, cleanInline } from "../shared/analyze.ts";

test("sentence splitting: abbreviations, initials, ordinals", () => {
  assert.deepEqual(splitSentences("Use a token, e.g. a PAT. Then log in."), ["Use a token, e.g. a PAT.", "Then log in."]);
  assert.deepEqual(splitSentences("Das gilt z. B. für Admins. Andere Nutzer sehen nichts."), ["Das gilt z. B. für Admins.", "Andere Nutzer sehen nichts."]);
  assert.deepEqual(splitSentences("Das gilt z.B. für Admins, bzw. Owner. Fertig!"), ["Das gilt z.B. für Admins, bzw. Owner.", "Fertig!"]);
  assert.deepEqual(splitSentences("Am 3. Mai startet der Rollout. Version 2.5 folgt."), ["Am 3. Mai startet der Rollout.", "Version 2.5 folgt."]);
  assert.deepEqual(splitSentences("Is it ready? Yes! Ship it."), ["Is it ready?", "Yes!", "Ship it."]);
  assert.deepEqual(splitSentences('He said "stop." Then he left.'), ['He said "stop."', "Then he left."]);
  assert.deepEqual(splitSentences("No terminal punctuation here"), ["No terminal punctuation here"]);
  assert.deepEqual(splitSentences("Open config.yaml and save. done"), ["Open config.yaml and save. done"]);
});

test("prose units drop markup that is not prose", () => {
  const adoc = [
    "= Install the agent",
    ":page-role: howto",
    "",
    "[NOTE]",
    "You need `sudo` rights. See xref:setup.adoc[the setup guide] first.",
    "",
    ".Procedure",
    ". Download the package from https://example.com/dl.",
    ". Run the installer.",
    "+",
    "[source,bash]",
    "----",
    "sudo ./install.sh --yes. Really.",
    "----",
    "// TODO: Step 2 assumes admin rights, never stated.",
    "* Restart the *service*.",
    "image::shot.png[Screenshot]",
  ].join("\n");
  const units = proseUnits(adoc);
  assert.deepEqual(units, [
    "You need code rights. See the setup guide first.",
    "Download the package from link",
    "Run the installer.",
    "Restart the service.",
  ]);
});

test("markdown input", () => {
  const md = "# Title\n\nFirst **bold** sentence with a [link](https://x.y/z). Second one.\n\n```js\nconst a = 1. Then;\n```\n\n- [ ] Task item one\n- Item two\n\n| A | B |\n|---|---|\n| cell one | cell two |\n<!-- TODO: hidden. Note. -->\n";
  assert.deepEqual(proseUnits(md), [
    "First bold sentence with a link. Second one.",
    "Task item one", "Item two", "A", "B", "cell one", "cell two",
  ]);
});

test("bars and sparkline", () => {
  assert.equal([1,5,6,10,11,16,21,26,31,40,41,48].map(bar).join(""), "▁▁▂▂▃▄▅▆▇▇██");
  assert.equal(sparkline([3,48,7]), "▁█▂");
  assert.equal([...sparkline(Array.from({length: 100}, (_, i) => i % 50))].length, 40);
});

test("undefined abbreviations", () => {
  const t = "Enable SSO for the tenant. RBAC rules apply. The API returns JSON. Single sign-on (SSO) is required. See RFC 2119 and the IDP docs. Use the IDPs listed. Chapter IV covers ACLs.";
  assert.deepEqual(undefinedAbbreviations(t), ["RBAC", "RFC", "IDP", "ACL"]);
  assert.deepEqual(undefinedAbbreviations(t, ["rbac", " RFC "]), ["IDP", "ACL"]);
  assert.deepEqual(undefinedAbbreviations("MFA (multi-factor authentication) is on. MFA stays on."), []);
  assert.deepEqual(undefinedAbbreviations("RELEASE NOTES FOR THE NEW VERSION\nThe QPS limit applies."), ["QPS"]);
  assert.deepEqual(undefinedAbbreviations("Set `MAX_RETRIES` and FOO_BAR. Run with X-API-KEY header."), []);
  assert.deepEqual(undefinedAbbreviations("Der ÖPNV fährt. Die DSGVO gilt."), ["ÖPNV", "DSGVO"]);
});

test("readout summary", () => {
  const text = "Open the console. Then, before you do anything else at all, make sure that the tenant you selected in the upper right corner is the one that your administrator assigned to you during onboarding, because every later step writes to it and cannot be undone. Click Save. Enable RBAC.";
  const r = readout(text);
  console.log("   " + r.summary);
  assert.deepEqual(r.lengths, [3, 42, 2, 2]);
  assert.equal(r.summary, "▁█▁▁ · 4 sentences · longest 42 words · undefined: RBAC");
  assert.equal(readout("Just one short sentence here.").summary, "▁ · 1 sentence · 5 words");
  assert.equal(readout("----\ncode only\n----").summary, "No prose in this selection.");
  assert.ok(readout("A B C D E. ".repeat(300)).summary.length <= 160);
});
