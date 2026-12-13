// Free VIN decoding through NHTSA's vPIC service (needs signal; everything else works offline).

export type VinInfo = { year: number | null; make: string; model: string; trim: string; error?: string };

export function cleanVin(vin: string) {
  return vin.toUpperCase().replace(/[^A-HJ-NPR-Z0-9]/g, ""); // VINs never use I, O, Q
}

const TRANSLIT: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8, J: 1, K: 2, L: 3, M: 4, N: 5,
  P: 7, R: 9, S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};
const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

/** North American VINs carry a check digit in position 9. */
export function vinCheckDigitOk(vin: string): boolean {
  if (vin.length !== 17) return false;
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    const ch = vin[i];
    const v = /\d/.test(ch) ? Number(ch) : TRANSLIT[ch];
    if (v === undefined) return false;
    sum += v * WEIGHTS[i];
  }
  const r = sum % 11;
  return vin[8] === (r === 10 ? "X" : String(r));
}

/**
 * Pull a VIN out of scanned barcode text. Door-jamb Code 39 labels often
 * add a leading "I" (imported) or extra characters, so try every
 * 17-character window and prefer one whose check digit is correct.
 */
export function extractVin(raw: string): string | null {
  const t = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const windows: string[] = [];
  for (let i = 0; i + 17 <= t.length; i++) {
    const w = t.slice(i, i + 17);
    if (!/[IOQ]/.test(w)) windows.push(w);
  }
  return windows.find(vinCheckDigitOk) ?? (t.length === 17 || t.length === 18 ? windows[0] ?? null : null);
}

export async function decodeVin(vinRaw: string): Promise<VinInfo> {
  const vin = cleanVin(vinRaw);
  if (vin.length !== 17) {
    return { year: null, make: "", model: "", trim: "", error: "A VIN is 17 characters." };
  }
  try {
    const res = await fetch(
      `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${vin}?format=json`
    );
    const json = await res.json();
    const r = json?.Results?.[0] ?? {};
    const titleCase = (s: string) =>
      (s || "").toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
    return {
      year: r.ModelYear ? Number(r.ModelYear) : null,
      make: titleCase(r.Make),
      model: r.Model || "",
      trim: r.Trim || "",
      error: r.Make ? undefined : "Couldn't decode that VIN.",
    };
  } catch {
    return { year: null, make: "", model: "", trim: "", error: "No connection. Enter year/make/model by hand." };
  }
}
