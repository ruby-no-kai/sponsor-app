import type { ApplicationValues } from "./applicationForm.ts";

// Answers not saved yet, kept for the tab so a reload of the form restores them. The values the
// form started from go with them, so a draft is dropped once the form starts from anything else:
// another application to copy, or a saved application changed since. A logo picked from disk
// cannot be stored and is left out.
type Draft = { base: string; values: StoredValues };

type StoredValues = Omit<ApplicationValues, "assetFileId"> & {
  assetFileId?: ApplicationValues["assetFileId"];
};

export function draftKey(slug: string, kind: "new" | "edit"): string {
  return `sponsor-app.application-draft.${slug}.${kind}`;
}

function stored(values: ApplicationValues): StoredValues {
  const { assetFileId, ...rest } = values;
  return assetFileId.kind === "file" ? rest : { ...rest, assetFileId };
}

// The draft to keep for values, or undefined when they are the values the form started from.
export function encodeDraft(
  initial: ApplicationValues,
  values: ApplicationValues,
): string | undefined {
  const base = JSON.stringify(stored(initial));
  if (JSON.stringify(stored(values)) === base) return undefined;
  return JSON.stringify({ base, values: stored(values) } satisfies Draft);
}

// The values a draft restores, or undefined when it belongs to another starting point or to
// another shape of the form.
export function decodeDraft(
  raw: string,
  initial: ApplicationValues,
): ApplicationValues | undefined {
  let draft: Draft;
  try {
    draft = JSON.parse(raw) as Draft;
  } catch {
    return undefined;
  }
  if (draft.base !== JSON.stringify(stored(initial))) return undefined;
  const { assetFileId = initial.assetFileId, ...values } = draft.values;
  const { assetFileId: _, ...initialValues } = initial;
  if (!sameShape(values, initialValues) || !isStoredAsset(assetFileId)) return undefined;
  return { ...values, assetFileId };
}

function isStoredAsset(value: unknown): value is ApplicationValues["assetFileId"] {
  if (!isRecord(value)) return false;
  return value.kind === "none" || (value.kind === "existing" && typeof value.id === "string");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Whether a has the keys b has, at every level, with values of the same types.
function sameShape(a: unknown, b: unknown): boolean {
  if (!isRecord(b)) return typeof a === typeof b && Array.isArray(a) === Array.isArray(b);
  if (b instanceof Blob) return a instanceof Blob;
  if (!isRecord(a)) return false;
  const keys = Object.keys(b).sort();
  return (
    Object.keys(a).sort().join() === keys.join() && keys.every((key) => sameShape(a[key], b[key]))
  );
}
