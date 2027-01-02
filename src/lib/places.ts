import "server-only";
import data from "@/data/india-towns.json";

type Town = { name: string; lat: number; lng: number };
let towns: Town[] | undefined;

const load = () => data.towns.split("\n").map((line): Town => {
  const [name, area, lat, lng] = line.split("|");
  const district = data.areas[Number(area)];
  return { name: name === district ? name : `${name}, ${district}`, lat: Number(lat), lng: Number(lng) };
});

/** Beyond this the nearest Indian town says nothing useful. */
const MAX_KM = 50;
export const ELSEWHERE = "Outside India";

/** The nearest town and its district. Looked up in our own list, so a customer's position is never sent to another company. */
export function nearestPlace(lat: number, lng: number) {
  towns ??= load();
  const rad = Math.PI / 180;
  let best = Infinity, name = ELSEWHERE;
  for (const t of towns) {
    // Flat-earth distance: exact enough over a few kilometres.
    const km = 111.2 * Math.hypot(t.lat - lat, (t.lng - lng) * Math.cos(lat * rad));
    if (km < best) { best = km; name = t.name; }
  }
  return best <= MAX_KM ? name : ELSEWHERE;
}
