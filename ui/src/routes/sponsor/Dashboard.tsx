import { Badge, LayerCard, Link, LinkButton, Loader, Text } from "@cloudflare/kumo";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { useLocation, useParams } from "react-router";
import type { Conference } from "../../gen/rubykaigi/sponsor_app/conference_pb.ts";
import type { ExpenseReportSummary } from "../../gen/rubykaigi/sponsor_app/expense_report_summary_pb.ts";
import type {
  GetSponsorshipResponse,
  GetSponsorshipResponse_SponsorEvents,
  GetSponsorshipResponse_Tickets,
} from "../../gen/rubykaigi/sponsor_app/sponsor_shell_pb.ts";
import { SponsorService } from "../../gen/rubykaigi/sponsor_app/sponsor_service_pb.ts";
import type { Sponsorship } from "../../gen/rubykaigi/sponsor_app/sponsorship_pb.ts";
import { SponsorshipState } from "../../gen/rubykaigi/sponsor_app/sponsorship_summary_pb.ts";
import { TitoDiscountCode_Kind } from "../../gen/rubykaigi/sponsor_app/tito_discount_code_pb.ts";
import { formatAmount, isWebUrl } from "../../lib/display.ts";
import { useT } from "../../lib/i18n.tsx";
import { useGoTo } from "../../lib/navigation.ts";
import { useRpc } from "../../lib/rpc.ts";
import { SandboxedHtml } from "../../lib/SandboxedHtml.tsx";
import { useDocumentTitle } from "../../lib/title.ts";
import {
  boothSummaryKey,
  discountCodeKey,
  eventStatusLabel,
  expenseReportStatusLabel,
  todoItems,
} from "./dashboardView.ts";
import type { TodoItem } from "./dashboardView.ts";
import { CreateExpenseReportButton } from "./CreateExpenseReportButton.tsx";
import { dashboardPath, dashboardRedirect, expenseReportPath } from "./shellRedirects.ts";

// TODO: show once the sponsor area is to offer what the HAML dashboard does not.
const SHOW_TODO: boolean = false;

// Lays out and words the cards as app/views/sponsorships/show.html.haml does.
export default function Dashboard() {
  const { slug = "" } = useParams();
  const { search } = useLocation();
  const t = useT();
  const goTo = useGoTo();
  // GetSponsorship would answer an applicant `unauthenticated`, which sends the browser to
  // sign in, so the viewer decides first whether this conference has a dashboard for them.
  const viewer = useRpc(SponsorService.method.getViewer, {});
  const redirect = viewer.data?.viewer && dashboardRedirect(viewer.data.viewer, slug, search);
  const sponsoring = viewer.data?.viewer !== undefined && redirect === undefined;
  const { data, error } = useRpc(
    SponsorService.method.getSponsorship,
    sponsoring ? { conferenceSlug: slug } : null,
  );
  useDocumentTitle(t("sponsorships.show.title"), data?.conference?.name);

  useEffect(() => {
    if (redirect !== undefined) goTo(redirect, { replace: true });
  }, [redirect, goTo]);

  if (viewer.error !== undefined && viewer.data === undefined) throw viewer.error;
  if (error !== undefined && data === undefined) throw error;
  if (data === undefined) return <Loader size="lg" />;
  const { conference, sponsorship } = data;
  if (conference === undefined || sponsorship === undefined) {
    throw new Error("GetSponsorship returned no sponsorship");
  }

  const base = dashboardPath(slug);
  const todo = todoItems(
    {
      amendmentOpen: data.amendmentOpen,
      sponsorship,
      hasExhibition: data.exhibition !== undefined,
      expenseReport: data.expenseReport,
      events: data.sponsorEvents?.events ?? [],
    },
    { base, expenseReport: expenseReportPath(slug) },
  );

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[2rem] leading-tight font-semibold">
        {t("sponsorships.show.header", { name: conference.name })}
      </h1>

      {SHOW_TODO && <TodoList items={todo} />}

      <div className="grid items-start gap-4 md:grid-cols-2">
        <Column>
          <ApplicationCard sponsorship={sponsorship} conference={conference} base={base} />
          {sponsorship.boothAssigned && <BoothCard data={data} base={base} />}
          {data.sponsorEvents !== undefined && (
            <EventsCard
              sponsorEvents={data.sponsorEvents}
              submissionOpen={data.eventSubmissionOpen}
              base={base}
            />
          )}
        </Column>
        <Column>
          <PlanCard sponsorship={sponsorship} />
          {sponsorship.customized && (
            <ExpenseReportCard
              report={data.expenseReport}
              slug={slug}
              href={expenseReportPath(slug)}
            />
          )}
          {data.tickets !== undefined && <TicketsCard tickets={data.tickets} base={base} />}
        </Column>
      </div>

      {data.announcements.length > 0 && <Announcements data={data} />}

      <div className="grid items-start gap-4 md:grid-cols-2">
        <Card title={t("sponsorships.show.broadcasts.title")}>
          <Text>{t("sponsorships.show.broadcasts.description")}</Text>
          <div>
            <LinkButton href={`${base}/broadcasts`} variant="secondary" size="sm">
              {t("sponsorships.show.broadcasts.view_all")}
            </LinkButton>
          </div>
        </Card>
        <Card title={t("sponsorships.show.contact")}>
          <Text>{t("sponsorships.show.contact_help")}</Text>
          <Link href={`mailto:${conference.contactEmailAddress}`} className="break-all">
            {conference.contactEmailAddress}
          </Link>
        </Card>
      </div>
    </div>
  );
}

function Column({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2">{children}</div>;
}

// What is left to do, one row each, hidden when nothing is.
function TodoList({ items }: { items: TodoItem[] }) {
  const t = useT();
  if (items.length === 0) return null;
  return (
    <Card title={t("sponsorships.show.todo.title")}>
      <ul className="flex flex-col divide-y divide-kumo-line">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
          >
            <Text>{t(item.key, item.vars)}</Text>
            {item.action !== undefined && (
              <LinkButton
                href={item.action.href}
                variant="primary"
                size="sm"
                className="self-start"
              >
                {t(item.action.key)}
              </LinkButton>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <LayerCard>
      <LayerCard.Secondary>{title}</LayerCard.Secondary>
      <LayerCard.Primary className="flex flex-col gap-3">{children}</LayerCard.Primary>
    </LayerCard>
  );
}

function ApplicationCard({
  sponsorship,
  conference,
  base,
}: {
  sponsorship: Sponsorship;
  conference: Conference;
  base: string;
}) {
  const t = useT();
  return (
    <Card title={t("sponsorships.show.your_application")}>
      <Text variant="heading" as="h2">
        {sponsorship.name}
      </Text>
      {isWebUrl(sponsorship.url) ? (
        <Link href={sponsorship.url} target="_blank" rel="noreferrer" className="break-all">
          {sponsorship.url}
        </Link>
      ) : (
        <Text variant="mono">{sponsorship.url}</Text>
      )}
      <Text>
        <span className="whitespace-pre-wrap">{sponsorship.profile}</span>
      </Text>
      <div>
        <LinkButton href={`${base}/edit`} variant="primary">
          {t("sponsorships.show.edit")}
        </LinkButton>
      </div>
      {conference.amendmentClosesAt !== undefined && (
        <Text>
          {t("sponsorships.show.amendment_availability", {
            ts: t.dateTime(conference.amendmentClosesAt),
          })}
        </Text>
      )}
    </Card>
  );
}

function BoothCard({ data, base }: { data: GetSponsorshipResponse; base: string }) {
  const t = useT();
  const { exhibition } = data;
  return (
    <Card title={t("sponsorships.show.booth_details.title")}>
      {exhibition === undefined ? (
        <>
          <div>
            <Badge variant="red">{t("sponsorships.show.booth_details.not_submitted")}</Badge>
          </div>
          <div>
            <LinkButton href={`${base}/exhibition/new`} variant="primary">
              {t("sponsorships.show.booth_details.new")}
            </LinkButton>
          </div>
        </>
      ) : (
        <>
          <Text>
            <span className="whitespace-pre-wrap">{exhibition.description}</span>
          </Text>
          <div>
            <LinkButton href={`${base}/exhibition/edit`} variant="primary">
              {t("sponsorships.show.booth_details.edit")}
            </LinkButton>
          </div>
        </>
      )}
    </Card>
  );
}

function EventsCard({
  sponsorEvents,
  submissionOpen,
  base,
}: {
  sponsorEvents: GetSponsorshipResponse_SponsorEvents;
  submissionOpen: boolean;
  base: string;
}) {
  const t = useT();
  return (
    <Card title={t("sponsorships.show.events.title")}>
      {sponsorEvents.events.length === 0 ? (
        <Text variant="secondary">{t("sponsorships.show.events.no_events")}</Text>
      ) : (
        <ul className="flex flex-col gap-2">
          {sponsorEvents.events.map((event) => {
            const status = eventStatusLabel(event.status);
            return (
              <li key={event.id.toString()} className="flex flex-wrap items-center gap-2">
                <Link href={`${base}/events/${event.id}`}>{event.title}</Link>
                <Badge variant={status.tone}>{t(status.key)}</Badge>
              </li>
            );
          })}
        </ul>
      )}
      {submissionOpen && (
        <div>
          <LinkButton href={`${base}/events/new`} variant="primary" size="sm">
            {t("sponsorships.show.events.submit_new")}
          </LinkButton>
        </div>
      )}
    </Card>
  );
}

function PlanCard({ sponsorship }: { sponsorship: Sponsorship }) {
  const t = useT();
  const booth = boothSummaryKey(sponsorship);
  const accepted = sponsorship.state === SponsorshipState.ACTIVE;
  return (
    <Card title={t("sponsorships.show.your_sponsorship_plan")}>
      {sponsorship.planName === undefined ? (
        <>
          <Text variant="heading" as="h2">
            {t("sponsorships.show.undetermined_plan")}
          </Text>
          <Text>{t("sponsorships.show.undetermined_plan_help")}</Text>
        </>
      ) : (
        <>
          <Text variant="heading" as="h2">
            {sponsorship.planName}
          </Text>
          {sponsorship.customized && (
            <Text>
              {t("sponsorships.show.customized_plan")} ({sponsorship.customizationName})
            </Text>
          )}
          {sponsorship.sponsorTalk && <Text>{t("sponsorships.show.sponsor_talk_eligible")}</Text>}
          {booth !== undefined && <Text>{t(booth)}</Text>}
        </>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {accepted ? (
          <Badge variant="teal">{t("sponsorships.show.accepted")}</Badge>
        ) : (
          <>
            <Badge variant="red">{t("sponsorships.show.pending")}</Badge>
            <Text>{t("sponsorships.show.pending_help")}</Text>
          </>
        )}
      </div>
    </Card>
  );
}

function ExpenseReportCard({
  report,
  slug,
  href,
}: {
  report: ExpenseReportSummary | undefined;
  slug: string;
  href: string;
}) {
  const t = useT();
  if (report === undefined) {
    return (
      <Card title={t("sponsorships.show.expense_report.title")}>
        <div>
          <CreateExpenseReportButton slug={slug} />
        </div>
      </Card>
    );
  }

  const status = expenseReportStatusLabel(report.status);
  const overspent = report.remaining?.startsWith("-") ?? false;
  return (
    <Card title={t("sponsorships.show.expense_report.title")}>
      <div>
        <Badge variant={status.tone}>{t(status.key)}</Badge>
      </div>
      <dl className="grid grid-cols-[1fr_max-content] gap-x-3 gap-y-1 text-sm">
        {report.fee !== undefined && (
          <Amount label={t("sponsorships.show.expense_report.fee")}>
            {formatAmount(report.fee)}
          </Amount>
        )}
        <Amount label={t("sponsorships.show.expense_report.total_expense")}>
          {formatAmount(report.totalAmount)}
        </Amount>
        {report.remaining !== undefined && (
          <Amount label={t("sponsorships.show.expense_report.remaining")}>
            <span className={overspent ? "text-kumo-danger" : "text-kumo-success"}>
              {formatAmount(report.remaining)}
            </span>
          </Amount>
        )}
      </dl>
      <div>
        <LinkButton href={href} variant="primary" size="sm">
          {t("sponsorships.show.expense_report.view")}
        </LinkButton>
      </div>
    </Card>
  );
}

function Amount({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-kumo-subtle">{label}</dt>
      <dd className="text-right tabular-nums">{children}</dd>
    </>
  );
}

function TicketsCard({ tickets, base }: { tickets: GetSponsorshipResponse_Tickets; base: string }) {
  const t = useT();
  return (
    <Card title={t("sponsorships.show.tickets.title")}>
      {tickets.discountCodes.map((code) => (
        <Text key={code.kind}>
          <strong>
            {t(discountCodeKey(code.kind))}
            {code.kind === TitoDiscountCode_Kind.BOOTH_PAID && ":"}
          </strong>
          {code.quantity !== undefined && (
            <span className="text-kumo-subtle">
              {" "}
              ({t("sponsorships.show.tickets.quantity", { count: code.quantity })})
            </span>
          )}
          <br />
          <Link href={code.url} className="text-xs break-all">
            {code.url}
          </Link>
        </Text>
      ))}
      <ul className="list-disc pl-5 text-xs">
        <li>{t("sponsorships.show.tickets.help.requirement")}</li>
        <li>{t("sponsorships.show.tickets.help.unique")}</li>
      </ul>
      <div>
        <LinkButton href={`${base}/pass_redemptions`} variant="secondary" size="sm">
          {t("sponsorships.show.tickets.view_redemptions")}
        </LinkButton>
      </div>
    </Card>
  );
}

function Announcements({ data }: { data: GetSponsorshipResponse }) {
  const t = useT();
  return (
    <Card title={t("sponsorships.show.announcements")}>
      <ul className="flex flex-col divide-y divide-kumo-line">
        {data.announcements.map((announcement) => {
          const anchor = `announcement-${announcement.issue}`;
          return (
            <li key={announcement.issue} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
              <Text variant="heading" as="h3">
                <span id={anchor}>{announcement.title}</span>
              </Text>
              <SandboxedHtml html={announcement.bodyHtml} title={announcement.title} />
              {announcement.publishedAt !== undefined && (
                <a href={`#${anchor}`} className="self-end text-xs text-kumo-subtle">
                  {t.dateTime(announcement.publishedAt)}
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
