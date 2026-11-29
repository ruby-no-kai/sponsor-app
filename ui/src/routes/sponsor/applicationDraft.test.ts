import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { decodeDraft, draftKey, encodeDraft } from "./applicationDraft.ts";
import { formValuesFrom } from "./applicationForm.ts";

const initial = formValuesFrom(undefined, { saved: false });

describe("application drafts", () => {
  it("keeps nothing while the answers are those the form started from", () => {
    assert.equal(encodeDraft(initial, { ...initial }), undefined);
  });

  it("restores the answers changed since", () => {
    const values = {
      ...initial,
      name: "Example Inc.",
      contact: { ...initial.contact, email: "a@example.invalid" },
    };
    const raw = encodeDraft(initial, values);

    assert.ok(raw !== undefined);
    assert.deepEqual(decodeDraft(raw, initial), values);
  });

  it("leaves out a logo picked from disk, restoring the one the form started from", () => {
    const file = new File(["logo"], "logo.svg");
    const raw = encodeDraft(initial, {
      ...initial,
      name: "Example Inc.",
      assetFileId: { kind: "file", file },
    });

    assert.ok(raw !== undefined);
    assert.equal(raw.includes("logo.svg"), false);
    assert.deepEqual(decodeDraft(raw, initial)?.assetFileId, initial.assetFileId);
  });

  it("keeps a logo the application has", () => {
    const values = { ...initial, assetFileId: { kind: "existing" as const, id: "12" } };

    assert.deepEqual(
      decodeDraft(encodeDraft(initial, values) ?? "", initial)?.assetFileId,
      values.assetFileId,
    );
  });

  it("drops a draft once the form starts from other values", () => {
    const raw = encodeDraft(initial, { ...initial, name: "Example Inc." }) ?? "";

    assert.equal(
      decodeDraft(raw, { ...initial, url: "https://copied.example.invalid" }),
      undefined,
    );
  });

  it("drops a draft of another shape or none at all", () => {
    const base = JSON.stringify(
      JSON.parse(encodeDraft(initial, { ...initial, name: "x" }) ?? "").base,
    );
    const { name: _, ...withoutName } = initial;

    assert.equal(
      decodeDraft(`{"base":${base},"values":${JSON.stringify(withoutName)}}`, initial),
      undefined,
    );
    assert.equal(decodeDraft("not json", initial), undefined);
  });

  it("keeps drafts apart per conference and per kind of form", () => {
    assert.notEqual(draftKey("rubykaigi2048", "new"), draftKey("rubykaigi2048", "edit"));
    assert.notEqual(draftKey("rubykaigi2048", "new"), draftKey("rubykaigi2049", "new"));
  });
});
