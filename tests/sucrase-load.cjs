// Emulates how PopClip loads the package: sucrase-transpile each .ts file to CommonJS
// and resolve imports through a require() that only knows package files and bundled libs.
const { transform } = require("sucrase");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const pkg = path.join(__dirname, "..", process.argv[2] || "ReMargin.popclipext");
const cache = new Map();
let extension;
const sandbox = {
  defineExtension: (e) => { extension = e; },
  popclip: {
    modifiers: {},
    showText: (t) => console.log("showText:", t),
    settingsRequiredError: (m) => Object.assign(new Error(m), { settings: true }),
  },
  print: (...a) => console.log("print:", ...a),
  pasteboard: { text: "" },
  util: { localeInfo: { languageCode: process.env.LANG_CODE || "en" }, getPreferredSpellingLanguages: () => [process.env.LANG_CODE || "en"] },
  console, Date, Map, Set, JSON, Math, Object, Array, String, RegExp, Error, Promise,
};
function load(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const mod = { exports: {} };
  cache.set(file, mod);
  const src = fs.readFileSync(path.join(pkg, file), "utf8");
  const { code } = transform(src, { transforms: ["typescript", "imports"] });
  const req = (id) => (id.startsWith("./") ? load(id.slice(2)) : id === "axios" ? require("axios") : undefined);
  vm.runInNewContext(`(function (require, module, exports) {${code}\n})`, sandbox)(req, mod, mod.exports);
  return mod.exports;
}
load("Config.ts");
console.log("options:", extension.options.map((o) => o.identifier).join(", "));
if (typeof extension.actions === "function") {
  const [folder] = extension.actions({ text: "Kurz. Dieser zweite Satz ist deutlich länger als der erste Satz, weil er noch einen Nebensatz enthält. Ende." }, {}, { canPaste: true, canCut: true });
  console.log("population:", folder.title, "| buttons:", folder.submenu.map((a) => a.title).join(""));
  sandbox.popclip.pressKeys = async (seq, o) => console.log("pressKeys:", seq.length, "entries, target", o && o.target);
  folder.submenu[1].code({ text: "Kurz. Dieser zweite Satz ist deutlich länger als der erste Satz, weil er noch einen Nebensatz enthält. Ende." }, {}, {});
} else {
  const main = extension.actions[0];
  const label = (a) => (a.title ? (a.title.en ?? a.title) : "---") + (a.submenu ? " [" + a.submenu.map(label).join(", ") + "]" : "");
  console.log("actions:", extension.actions.length, "| submenu:", main.submenu.map(label).join(", "));
  const draft = { text: "Open the console. Enable RBAC for the tenant before you invite anyone." };
  const opts = { lens: "reader", known: "" };
  // Option held: the local readout, no network.
  sandbox.popclip.modifiers.option = true;
  main.code(draft, opts, {});
  sandbox.popclip.modifiers.option = false;
  // A plain click without a key must send the user to the settings, not fail silently.
  const annotate = main.submenu.find((a) => a.title && a.title.en === "Annotate");
  Promise.allSettled([main.code(draft, opts, {}), annotate.code(draft, opts, { canCut: true })]).then((results) => {
    console.log("click without key:", results[0].status, results[0].reason && results[0].reason.message);
    console.log("annotate:", results[1].status);
  });
}
