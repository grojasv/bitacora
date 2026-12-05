// Every text Sello may say, for the recording tool (kit/tools/speech.mjs). A text that is not here is read by the phone's voice.
// lines(vars) is every line of data/lines.json; a line with {place} is said once per place given.
// Places come from the example trip only: what a traveller types is never known in advance, so those stamps use the phone's voice.
export default function phrases({ json, lines }) {
  const demo = json('data/demo.json') || { items: [] };
  const text = (v, l) => (v && typeof v === 'object' ? v[l] : v);
  const place = Object.fromEntries(['es', 'ca', 'en'].map((l) => [l,
    [...new Set(demo.items.map((it) => text(it.kind === 'leg' ? it.to : it.name, l)).filter(Boolean))]]));
  return lines({ place });
}
