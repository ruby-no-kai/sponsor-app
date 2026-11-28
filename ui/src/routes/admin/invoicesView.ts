import type { MessageInitShape } from "@bufbuild/protobuf";
import { generatePath } from "react-router";
import { InvoiceFilter_Customization } from "../../gen/rubykaigi/sponsor_app/admin_invoices_pb.ts";
import type { AdminPreviewInvoicesRequestSchema } from "../../gen/rubykaigi/sponsor_app/admin_invoices_pb.ts";
import { paths } from "../paths.ts";

export type Customization = "all" | "with" | "without";

export const CUSTOMIZATION_ITEMS: readonly { value: Customization; label: string }[] = [
  { value: "all", label: "All" },
  { value: "with", label: "Customized only" },
  { value: "without", label: "Non-customized only" },
];

export type InvoiceFilterValues = {
  locales: string[];
  // Plan IDs as decimal strings.
  planIds: string[];
  customization: Customization;
};

// The invoices page's query as the HAML page spells it, so a URL works on either page and the
// CSV download takes it as it is. An absent filter keeps every active sponsorship.
export type InvoiceQuery = {
  invoiceDate?: string;
  deliveryDate?: string;
  startingInvoiceNumber?: number;
  filter?: InvoiceFilterValues;
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function isCustomization(value: string | null): value is Customization {
  return CUSTOMIZATION_ITEMS.some((item) => item.value === value);
}

function dateParam(params: URLSearchParams, name: string): string | undefined {
  const value = params.get(name);
  return value !== null && DATE.test(value) ? value : undefined;
}

// A number below 1 or none at all is left to the server, which starts from 1 as the HAML page does.
function startingNumberParam(params: URLSearchParams): number | undefined {
  const value = Number.parseInt(params.get("starting_invoice_number") ?? "", 10);
  return Number.isSafeInteger(value) && value >= 1 && value <= 2 ** 31 - 1 ? value : undefined;
}

export function invoiceQueryFrom(params: URLSearchParams): InvoiceQuery {
  const customization = params.get("customization_filter");
  return {
    invoiceDate: dateParam(params, "invoice_date"),
    deliveryDate: dateParam(params, "delivery_date"),
    startingInvoiceNumber: startingNumberParam(params),
    filter: params.has("filters")
      ? {
          locales: params.getAll("locales[]"),
          planIds: params.getAll("plan_ids[]").filter((id) => /^\d+$/.test(id)),
          customization: isCustomization(customization) ? customization : "all",
        }
      : undefined,
  };
}

export function searchParamsFrom(query: InvoiceQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.filter !== undefined) params.set("filters", "1");
  if (query.invoiceDate !== undefined) params.set("invoice_date", query.invoiceDate);
  if (query.deliveryDate !== undefined) params.set("delivery_date", query.deliveryDate);
  if (query.startingInvoiceNumber !== undefined) {
    params.set("starting_invoice_number", String(query.startingInvoiceNumber));
  }
  if (query.filter !== undefined) {
    for (const locale of query.filter.locales) params.append("locales[]", locale);
    for (const id of query.filter.planIds) params.append("plan_ids[]", id);
    params.set("customization_filter", query.filter.customization);
  }
  return params;
}

const CUSTOMIZATIONS: Readonly<Record<Customization, InvoiceFilter_Customization>> = {
  all: InvoiceFilter_Customization.UNSPECIFIED,
  with: InvoiceFilter_Customization.WITH,
  without: InvoiceFilter_Customization.WITHOUT,
};

export function previewRequestFrom(
  slug: string,
  query: InvoiceQuery,
): MessageInitShape<typeof AdminPreviewInvoicesRequestSchema> {
  return {
    conferenceSlug: slug,
    invoiceDate: query.invoiceDate,
    startingInvoiceNumber: query.startingInvoiceNumber,
    filter: query.filter && {
      locales: query.filter.locales,
      planIds: query.filter.planIds.map(BigInt),
      customization: CUSTOMIZATIONS[query.filter.customization],
    },
  };
}

// The HAML page's CSV download, which the dev server proxies to Rails.
export function csvHref(slug: string, query: InvoiceQuery): string {
  const search = searchParamsFrom(query).toString();
  return `${generatePath(paths.invoices, { slug })}.csv${search === "" ? "" : `?${search}`}`;
}

// What stops the CSV download, as the HAML page answers either with a redirect and an alert.
export function exportBlocker(query: InvoiceQuery, invoiceCount: number): string | undefined {
  if (query.deliveryDate === undefined) return "Set the delivery date to export.";
  if (invoiceCount === 0) return "There are no invoices to export.";
  return undefined;
}

export function formatYen(amount: bigint): string {
  const digits = (amount < 0n ? -amount : amount).toLocaleString("en-US");
  return amount < 0n ? `-¥${digits}` : `¥${digits}`;
}

// The invoices form, its numbers and dates as their inputs hold them.
export type InvoiceFormValues = {
  invoiceDate: string;
  deliveryDate: string;
  startingInvoiceNumber: string;
  locales: string[];
  planIds: string[];
  customization: Customization;
};

export type InvoiceChoices = { invoiceDate: string; locales: string[]; planIds: string[] };

// The query's values, or what the server applied in their absence: every choice, and its date.
export function formValuesFrom(query: InvoiceQuery, applied: InvoiceChoices): InvoiceFormValues {
  return {
    invoiceDate: query.invoiceDate ?? applied.invoiceDate,
    deliveryDate: query.deliveryDate ?? "",
    startingInvoiceNumber: String(query.startingInvoiceNumber ?? 1),
    locales: query.filter?.locales ?? applied.locales,
    planIds: query.filter?.planIds ?? applied.planIds,
    customization: query.filter?.customization ?? "all",
  };
}

// The form always sends its filter, as the HAML form does.
export function queryFromForm(values: InvoiceFormValues): InvoiceQuery {
  return invoiceQueryFrom(
    new URLSearchParams([
      ["filters", "1"],
      ["invoice_date", values.invoiceDate],
      ["delivery_date", values.deliveryDate],
      ["starting_invoice_number", values.startingInvoiceNumber],
      ...values.locales.map((locale) => ["locales[]", locale]),
      ...values.planIds.map((id) => ["plan_ids[]", id]),
      ["customization_filter", values.customization],
    ]),
  );
}
