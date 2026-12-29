/** India and the six GCC countries, with the shape of a mobile number in each. */
export const COUNTRIES = [
  { dial: "91", name: "India", local: /^[6-9]\d{9}$/ },
  { dial: "971", name: "UAE", local: /^5\d{8}$/ },
  { dial: "966", name: "Saudi Arabia", local: /^5\d{8}$/ },
  { dial: "974", name: "Qatar", local: /^[3567]\d{7}$/ },
  { dial: "965", name: "Kuwait", local: /^[4569]\d{7}$/ },
  { dial: "968", name: "Oman", local: /^[79]\d{7}$/ },
  { dial: "973", name: "Bahrain", local: /^[36]\d{7}$/ },
] as const;

/** Returns +<country><number>, or null when it is not a mobile number we can reach. */
export function normalizePhone(dial: string, input: string): string | null {
  const country = COUNTRIES.find((c) => c.dial === dial);
  if (!country) return null;
  let n = input.replace(/\D/g, "");
  if (country.local.test(n)) return `+${dial}${n}`;
  n = n.replace(/^00/, "");
  if (n.startsWith(dial)) n = n.slice(dial.length);
  n = n.replace(/^0/, "");
  return country.local.test(n) ? `+${dial}${n}` : null;
}
