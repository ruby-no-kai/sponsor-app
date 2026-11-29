import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { create } from "@bufbuild/protobuf";
import { ConferenceTemplateSchema } from "../../gen/rubykaigi/sponsor_app/admin_conference_templates_pb.ts";
import {
  decodeTemplate,
  encodeTemplate,
  nextEdition,
  templateFileName,
  templateNamed,
} from "./conferenceTemplate.ts";

const template = create(ConferenceTemplateSchema, {
  conference: {
    name: "RubyKaigi 2026",
    slug: "rubykaigi2026",
    contactEmailAddress: "sponsorships@rubykaigi.example.invalid",
    boothCapacity: 30,
    titoBoothPaidFlatDiscountAmount: "15000",
  },
  plans: [{ name: "Ruby", rank: 1, priceText: "3,000,000 JPY", price: "3000000", capacity: 4 }],
  formDescriptions: [{ locale: "en", head: "Welcome" }],
});

describe("templateFileName", () => {
  it("names the file after the conference's slug", () => {
    assert.equal(templateFileName("rubykaigi2026"), "rubykaigi2026.template.json");
  });
});

describe("encodeTemplate and decodeTemplate", () => {
  it("read back the template they wrote", () => {
    const decoded = decodeTemplate(encodeTemplate(template));

    assert.equal(decoded.kind, "ok");
    assert.deepEqual(decoded.kind === "ok" && decoded.template, template);
  });

  it("write ProtoJSON in lowerCamelCase", () => {
    assert.match(encodeTemplate(template), /"formDescriptions": \[/);
  });

  it("ignore fields the app does not know", () => {
    const decoded = decodeTemplate(
      JSON.stringify({ conference: { name: "RubyKaigi 2026", futureField: 1 }, extra: true }),
    );

    assert.equal(decoded.kind === "ok" && decoded.template.conference?.name, "RubyKaigi 2026");
  });

  it("refuse a file that is not a template", () => {
    assert.equal(decodeTemplate("not json").kind, "invalid");
    assert.equal(decodeTemplate(JSON.stringify({ plans: "many" })).kind, "invalid");
  });

  it("refuse a template without conference settings", () => {
    assert.deepEqual(decodeTemplate("{}"), {
      kind: "invalid",
      message: "The file holds no conference settings.",
    });
  });
});

describe("nextEdition", () => {
  it("moves the last year in a name or slug one later", () => {
    assert.equal(nextEdition("RubyKaigi 2026"), "RubyKaigi 2027");
    assert.equal(nextEdition("rubykaigi2026"), "rubykaigi2027");
    assert.equal(nextEdition("2025 kaigi 2026"), "2025 kaigi 2027");
  });

  it("leaves one without a year as it is", () => {
    assert.equal(nextEdition("Kaigi on Rails"), "Kaigi on Rails");
  });
});

describe("templateNamed", () => {
  it("renames the conference, keeping the rest of the template", () => {
    const named = templateNamed(template, {
      name: "RubyKaigi 2027",
      slug: "rubykaigi2027",
      contactEmailAddress: "team@rubykaigi.example.invalid",
    });

    assert.equal(named.conference?.name, "RubyKaigi 2027");
    assert.equal(named.conference?.slug, "rubykaigi2027");
    assert.equal(named.conference?.contactEmailAddress, "team@rubykaigi.example.invalid");
    assert.equal(named.conference?.boothCapacity, 30);
    assert.deepEqual(named.plans, template.plans);
    assert.equal(template.conference?.name, "RubyKaigi 2026");
  });
});
