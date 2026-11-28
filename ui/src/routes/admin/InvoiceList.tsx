import {
  Banner,
  Button,
  Checkbox,
  Empty,
  Input,
  LayerCard,
  Link,
  LinkButton,
  Loader,
  Radio,
  Table,
  Text,
} from "@cloudflare/kumo";
import { DownloadSimpleIcon, InvoiceIcon, WarningIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { generatePath, useParams, useSearchParams } from "react-router";
import type {
  AdminPreviewInvoicesResponse,
  InvoicePreview,
} from "../../gen/rubykaigi/sponsor_app/admin_invoices_pb.ts";
import { AdminService } from "../../gen/rubykaigi/sponsor_app/admin_service_pb.ts";
import { PageHeader } from "../../lib/PageHeader.tsx";
import { useRpc } from "../../lib/rpc.ts";
import { paths } from "../paths.ts";
import { useConferenceName, useConferenceTitle } from "./conferenceTitle.ts";
import {
  CUSTOMIZATION_ITEMS,
  csvHref,
  exportBlocker,
  formValuesFrom,
  formatYen,
  invoiceQueryFrom,
  previewRequestFrom,
  queryFromForm,
  searchParamsFrom,
} from "./invoicesView.ts";
import type { InvoiceFormValues } from "./invoicesView.ts";

export default function InvoiceList() {
  const { slug = "" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = invoiceQueryFrom(searchParams);
  const { data, error } = useRpc(
    AdminService.method.previewInvoices,
    previewRequestFrom(slug, query),
  );
  const conferenceName = useConferenceName(slug);
  useConferenceTitle(slug, "Invoices");

  if (error !== undefined && data === undefined) throw error;
  if (data === undefined) return <Loader size="lg" />;

  const initialValues = formValuesFrom(query, {
    invoiceDate: data.invoiceDate,
    locales: data.locales,
    planIds: data.plans.map((plan) => plan.id.toString()),
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        crumbs={[{ label: conferenceName, href: generatePath(paths.conference, { slug }) }]}
        title="Invoices"
        subtitle="Money Forward CSV for the active sponsorships"
      />

      {/* Remounted per query, so going back in history shows that query's values. */}
      <InvoiceForm
        key={searchParams.toString()}
        slug={slug}
        preview={data}
        initialValues={initialValues}
        onApply={(values) => setSearchParams(searchParamsFrom(queryFromForm(values)))}
      />

      <InvoiceResults slug={slug} preview={data} />
    </div>
  );
}

function InvoiceForm({
  slug,
  preview,
  initialValues,
  onApply,
}: {
  slug: string;
  preview: AdminPreviewInvoicesResponse;
  initialValues: InvoiceFormValues;
  onApply: (values: InvoiceFormValues) => void;
}) {
  const [values, setValues] = useState(initialValues);
  const set = <K extends keyof InvoiceFormValues>(key: K, value: InvoiceFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));
  // The CSV takes the form as it stands, as the HAML form's export button does.
  const exportQuery = queryFromForm(values);
  const blocker = exportBlocker(exportQuery, preview.invoices.length);

  return (
    <LayerCard className="px-5 py-4">
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          onApply(values);
        }}
      >
        <div className="grid gap-4 md:grid-cols-3">
          <Input
            label="Invoice date"
            type="date"
            value={values.invoiceDate}
            onChange={(event) => set("invoiceDate", event.target.value)}
          />
          <Input
            label="Delivery date (conference's first day)"
            type="date"
            value={values.deliveryDate}
            onChange={(event) => set("deliveryDate", event.target.value)}
          />
          <Input
            label="Starting invoice number"
            type="number"
            min={1}
            step={1}
            value={values.startingInvoiceNumber}
            onChange={(event) => set("startingInvoiceNumber", event.target.value)}
          />
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Checkbox.Group
            legend="Locale"
            value={values.locales}
            onValueChange={(checked) =>
              set(
                "locales",
                preview.locales.filter((locale) => checked.includes(locale)),
              )
            }
          >
            {preview.locales.map((locale) => (
              <Checkbox.Item key={locale} value={locale} label={locale} />
            ))}
          </Checkbox.Group>
          <Checkbox.Group
            legend="Plan"
            value={values.planIds}
            onValueChange={(checked) =>
              set(
                "planIds",
                preview.plans
                  .map((plan) => plan.id.toString())
                  .filter((id) => checked.includes(id)),
              )
            }
          >
            {preview.plans.map((plan) => (
              <Checkbox.Item
                key={plan.id.toString()}
                value={plan.id.toString()}
                label={plan.name}
              />
            ))}
          </Checkbox.Group>
          <Radio.Group
            legend="Customization"
            value={values.customization}
            onValueChange={(value) => {
              const item = CUSTOMIZATION_ITEMS.find((candidate) => candidate.value === value);
              if (item !== undefined) set("customization", item.value);
            }}
          >
            {CUSTOMIZATION_ITEMS.map((item) => (
              <Radio.Item key={item.value} value={item.value} label={item.label} />
            ))}
          </Radio.Group>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Button type="submit" variant="primary">
            Update preview
          </Button>
          {blocker === undefined ? (
            <LinkButton href={csvHref(slug, exportQuery)} icon={DownloadSimpleIcon}>
              Export CSV
            </LinkButton>
          ) : (
            <>
              <Button icon={DownloadSimpleIcon} disabled>
                Export CSV
              </Button>
              <Text variant="secondary">{blocker}</Text>
            </>
          )}
        </div>
      </form>
    </LayerCard>
  );
}

function InvoiceResults({
  slug,
  preview,
}: {
  slug: string;
  preview: AdminPreviewInvoicesResponse;
}) {
  const total = preview.invoices.reduce((sum, invoice) => sum + invoice.total, 0n);

  return (
    <>
      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <Text variant="heading" as="h3">
            Invoices in the export
          </Text>
          {preview.invoices.length > 0 && (
            <Text variant="secondary">
              {preview.invoices.length} {preview.invoices.length === 1 ? "invoice" : "invoices"} for{" "}
              {formatYen(total)} with tax, issued {preview.invoiceDate} and due {preview.dueDate}.
            </Text>
          )}
        </div>
        {preview.invoices.length === 0 ? (
          <Empty
            icon={<InvoiceIcon size={32} />}
            title="No invoices to export"
            description="No active sponsorship matches the filter."
          />
        ) : (
          <InvoiceTable slug={slug} invoices={preview.invoices} />
        )}
      </section>

      {preview.excludedInvoices.length > 0 && (
        <section className="flex flex-col gap-3">
          <Text variant="heading" as="h3">
            Left out of the export
          </Text>
          <Banner
            variant="alert"
            icon={<WarningIcon />}
            title="These invoices have a negative subtotal"
            description="Their approved expenses exceed the fee, so the CSV leaves them out and numbers the rest without them."
          />
          <InvoiceTable slug={slug} invoices={preview.excludedInvoices} />
        </section>
      )}
    </>
  );
}

function InvoiceTable({ slug, invoices }: { slug: string; invoices: InvoicePreview[] }) {
  return (
    <>
      <LayerCard className="hidden overflow-x-auto p-0 md:block">
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.Head>Invoice no.</Table.Head>
              <Table.Head>Billed to</Table.Head>
              <Table.Head>Items</Table.Head>
              <Table.Head className="text-right">Subtotal</Table.Head>
              <Table.Head className="text-right">Tax</Table.Head>
              <Table.Head className="text-right">Total</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {invoices.map((invoice) => (
              <Table.Row key={invoice.sponsorship?.id.toString()} className="align-top">
                <Table.Cell className="font-mono text-[0.9em] whitespace-nowrap">
                  {invoice.invoiceNumber ?? <Text variant="secondary">None</Text>}
                </Table.Cell>
                <Table.Cell>
                  <BilledTo slug={slug} invoice={invoice} />
                </Table.Cell>
                <Table.Cell>
                  <ItemList invoice={invoice} />
                </Table.Cell>
                <Table.Cell className="text-right font-mono whitespace-nowrap">
                  {formatYen(invoice.subtotal)}
                </Table.Cell>
                <Table.Cell className="text-right font-mono whitespace-nowrap">
                  {formatYen(invoice.tax)}
                </Table.Cell>
                <Table.Cell className="text-right font-mono font-medium whitespace-nowrap">
                  {formatYen(invoice.total)}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      </LayerCard>
      <LayerCard className="p-0 md:hidden">
        <ul className="divide-y divide-kumo-line">
          {invoices.map((invoice) => (
            <li key={invoice.sponsorship?.id.toString()} className="flex flex-col gap-2 px-4 py-3">
              <div className="flex items-start justify-between gap-4">
                <BilledTo slug={slug} invoice={invoice} />
                <span className="shrink-0 font-mono text-[0.9em] font-medium">
                  {formatYen(invoice.total)}
                </span>
              </div>
              <ItemList invoice={invoice} />
              {invoice.invoiceNumber !== undefined && (
                <Text variant="secondary" size="xs">
                  No. <span className="font-mono">{invoice.invoiceNumber}</span>
                </Text>
              )}
            </li>
          ))}
        </ul>
      </LayerCard>
    </>
  );
}

function BilledTo({ slug, invoice }: { slug: string; invoice: InvoicePreview }) {
  const { sponsorship } = invoice;
  const contact = [invoice.customerDepartment, invoice.customerContactName]
    .filter((part) => part !== undefined && part !== "")
    .join(", ");

  return (
    <div className="flex min-w-0 flex-col">
      {sponsorship === undefined ? (
        <Text bold>{invoice.customerName}</Text>
      ) : (
        <Link
          href={generatePath(paths.sponsorship, { slug, id: sponsorship.id.toString() })}
          className="font-medium"
        >
          {invoice.customerName}
        </Link>
      )}
      <Text variant="secondary">{contact}</Text>
      <Text variant="secondary">{invoice.planName}</Text>
    </div>
  );
}

function ItemList({ invoice }: { invoice: InvoicePreview }) {
  return (
    <ul className="flex flex-col gap-0.5">
      {invoice.items.map((item, index) => (
        <li key={index} className="flex justify-between gap-4">
          <span>{item.name}</span>
          <span className="font-mono text-[0.9em] whitespace-nowrap">{formatYen(item.amount)}</span>
        </li>
      ))}
    </ul>
  );
}
