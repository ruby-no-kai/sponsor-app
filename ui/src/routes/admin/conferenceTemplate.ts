import { clone, create, fromJsonString, toJsonString } from "@bufbuild/protobuf";
import { ConferenceTemplateSchema } from "../../gen/rubykaigi/sponsor_app/admin_conference_templates_pb.ts";
import type { ConferenceTemplate } from "../../gen/rubykaigi/sponsor_app/admin_conference_templates_pb.ts";
import { ConferenceInputSchema } from "../../gen/rubykaigi/sponsor_app/admin_conferences_pb.ts";

// The file a conference's template downloads as, such as "rubykaigi2026.template.json".
export function templateFileName(slug: string): string {
  return `${slug}.template.json`;
}

export function encodeTemplate(template: ConferenceTemplate): string {
  return `${toJsonString(ConferenceTemplateSchema, template, { prettySpaces: 2 })}\n`;
}

export type DecodedTemplate =
  | { kind: "ok"; template: ConferenceTemplate }
  | { kind: "invalid"; message: string };

// Unknown fields are ignored, so a template another version of the app wrote still loads.
export function decodeTemplate(text: string): DecodedTemplate {
  let template: ConferenceTemplate;
  try {
    template = fromJsonString(ConferenceTemplateSchema, text, { ignoreUnknownFields: true });
  } catch (error) {
    return { kind: "invalid", message: error instanceof Error ? error.message : String(error) };
  }
  if (template.conference === undefined) {
    return { kind: "invalid", message: "The file holds no conference settings." };
  }
  return { kind: "ok", template };
}

// The name or slug of the next edition, the last year in it moved one later, as in
// "RubyKaigi 2026" to "RubyKaigi 2027". One without a year stays as it is.
export function nextEdition(text: string): string {
  return text.replace(/(\d{4})(?!.*\d{4})/, (year) => String(Number(year) + 1));
}

export type ConferenceNames = { name: string; slug: string; contactEmailAddress: string };

// The template with its conference named as given.
export function templateNamed(
  template: ConferenceTemplate,
  names: ConferenceNames,
): ConferenceTemplate {
  const named = clone(ConferenceTemplateSchema, template);
  named.conference = Object.assign(named.conference ?? create(ConferenceInputSchema), names);
  return named;
}
