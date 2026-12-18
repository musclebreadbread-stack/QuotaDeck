import ko from "./ko.json";
import en from "./en.json";

function keys(o: object, prefix = ""): string[] {
  return Object.entries(o).flatMap(([k, v]) => (typeof v === "object" && v !== null ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]));
}

test("ko and en have exactly the same keys", () => {
  expect(keys(ko).sort()).toEqual(keys(en).sort());
});

test("every provider message key used in code exists", async () => {
  const mods = import.meta.glob("../providers/*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
  const used = new Set<string>();
  for (const src of Object.values(mods)) for (const m of src.matchAll(/"((?:error|window)\.[a-z_]+)"/g)) used.add(m[1]);
  const have = new Set(keys(ko));
  const missing = [...used].filter((k) => !have.has(k));
  expect(missing).toEqual([]);
});
