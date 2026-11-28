import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { InvoiceFilter_Customization } from "../../gen/rubykaigi/sponsor_app/admin_invoices_pb.ts";
import {
  csvHref,
  exportBlocker,
  formValuesFrom,
  formatYen,
  invoiceQueryFrom,
  previewRequestFrom,
  queryFromForm,
  searchParamsFrom,
} from "./invoicesView.ts";

describe("invoiceQueryFrom", () => {
  it("reads the HAML page's query", () => {
    const params = new URLSearchParams(
      "filters=1&invoice_date=2026-08-16&delivery_date=2026-10-03&starting_invoice_number=042" +
        "&locales[]=en&plan_ids[]=3&plan_ids[]=5&customization_filter=with",
    );

    assert.deepEqual(invoiceQueryFrom(params), {
      invoiceDate: "2026-08-16",
      deliveryDate: "2026-10-03",
      startingInvoiceNumber: 42,
      filter: { locales: ["en"], planIds: ["3", "5"], customization: "with" },
    });
  });

  it("keeps every sponsorship without filters", () => {
    assert.deepEqual(invoiceQueryFrom(new URLSearchParams("locales[]=en")), {
      invoiceDate: undefined,
      deliveryDate: undefined,
      startingInvoiceNumber: undefined,
      filter: undefined,
    });
  });

  it("drops values the HAML page would not send", () => {
    const query = invoiceQueryFrom(
      new URLSearchParams(
        "filters=1&invoice_date=tomorrow&starting_invoice_number=0&plan_ids[]=x&customization_filter=some",
      ),
    );

    assert.equal(query.invoiceDate, undefined);
    assert.equal(query.startingInvoiceNumber, undefined);
    assert.deepEqual(query.filter, { locales: [], planIds: [], customization: "all" });
  });
});

describe("searchParamsFrom", () => {
  it("writes what invoiceQueryFrom reads", () => {
    const query = {
      invoiceDate: "2026-08-16",
      deliveryDate: undefined,
      startingInvoiceNumber: 7,
      filter: { locales: ["ja"], planIds: ["3"], customization: "without" as const },
    };

    assert.deepEqual(invoiceQueryFrom(searchParamsFrom(query)), query);
  });
});

describe("previewRequestFrom", () => {
  it("sends the filter's plan IDs and customization as the RPC takes them", () => {
    const request = previewRequestFrom("rubykaigi2048", {
      invoiceDate: "2026-08-16",
      filter: { locales: ["en"], planIds: ["3"], customization: "with" },
    });

    assert.deepEqual(request, {
      conferenceSlug: "rubykaigi2048",
      invoiceDate: "2026-08-16",
      startingInvoiceNumber: undefined,
      filter: { locales: ["en"], planIds: [3n], customization: InvoiceFilter_Customization.WITH },
    });
  });

  it("sends no filter for every sponsorship", () => {
    assert.equal(previewRequestFrom("rubykaigi2048", {}).filter, undefined);
  });
});

describe("csvHref", () => {
  it("is the HAML page's download with the same query", () => {
    assert.equal(
      csvHref("rubykaigi2048", { deliveryDate: "2026-10-03" }),
      "/admin/conferences/rubykaigi2048/invoices.csv?delivery_date=2026-10-03",
    );
    assert.equal(csvHref("rubykaigi2048", {}), "/admin/conferences/rubykaigi2048/invoices.csv");
  });
});

describe("exportBlocker", () => {
  it("asks for a delivery date, then for an invoice", () => {
    assert.equal(exportBlocker({}, 3), "Set the delivery date to export.");
    assert.equal(
      exportBlocker({ deliveryDate: "2026-10-03" }, 0),
      "There are no invoices to export.",
    );
    assert.equal(exportBlocker({ deliveryDate: "2026-10-03" }, 1), undefined);
  });
});

describe("formatYen", () => {
  it("groups the digits, keeping the sign", () => {
    assert.equal(formatYen(1234567n), "¥1,234,567");
    assert.equal(formatYen(-500000n), "-¥500,000");
  });
});

describe("formValuesFrom", () => {
  const applied = { invoiceDate: "2026-08-16", locales: ["en", "ja"], planIds: ["3", "5"] };

  it("checks every choice and takes the applied date without a query", () => {
    assert.deepEqual(formValuesFrom({}, applied), {
      invoiceDate: "2026-08-16",
      deliveryDate: "",
      startingInvoiceNumber: "1",
      locales: ["en", "ja"],
      planIds: ["3", "5"],
      customization: "all",
    });
  });

  it("takes the query's filter, empty lists included", () => {
    const values = formValuesFrom(
      { startingInvoiceNumber: 7, filter: { locales: [], planIds: ["5"], customization: "with" } },
      applied,
    );

    assert.deepEqual(values.locales, []);
    assert.deepEqual(values.planIds, ["5"]);
    assert.equal(values.startingInvoiceNumber, "7");
  });
});

describe("queryFromForm", () => {
  it("sends the filter, dropping emptied and invalid inputs", () => {
    assert.deepEqual(
      queryFromForm({
        invoiceDate: "2026-08-16",
        deliveryDate: "",
        startingInvoiceNumber: "0",
        locales: ["ja"],
        planIds: [],
        customization: "without",
      }),
      {
        invoiceDate: "2026-08-16",
        deliveryDate: undefined,
        startingInvoiceNumber: undefined,
        filter: { locales: ["ja"], planIds: [], customization: "without" },
      },
    );
  });
});
