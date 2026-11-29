import { matchPath } from "react-router";

// Every path the SPA renders. The router, the dev proxy and AppLink all read this list, so a path
// missing here is proxied to Rails and gets its HAML page.
export const paths = {
  // Conferences
  admin: "/admin",
  adminSignIn: "/admin/session/new",
  conferences: "/admin/conferences",
  conferenceNew: "/admin/conferences/new",
  conferenceNewFromTemplate: "/admin/conferences/new/template",
  conference: "/admin/conferences/:slug",
  conferenceEdit: "/admin/conferences/:slug/edit",
  attendeesKeeper: "/admin/conferences/:slug/attendees_keeper",
  sponsorshipTable: "/admin/conferences/:slug/table_view",

  // Form descriptions
  formDescriptionNew: "/admin/conferences/:slug/form_descriptions/new",
  formDescription: "/admin/conferences/:slug/form_descriptions/:locale",
  formDescriptionEdit: "/admin/conferences/:slug/form_descriptions/:locale/edit",

  // Plans
  plans: "/admin/conferences/:slug/plans",
  planNew: "/admin/conferences/:slug/plans/new",
  planEdit: "/admin/conferences/:slug/plans/:id/edit",

  // Sponsorships
  sponsorship: "/admin/conferences/:slug/sponsorships/:id",
  sponsorshipEdit: "/admin/conferences/:slug/sponsorships/:id/edit",
  sponsorshipEditingHistory: "/admin/conferences/:slug/sponsorships/:id/editing_history",
  sponsorshipStaffNotes: "/admin/conferences/:slug/sponsorships/:id/staff_notes",

  // Organizations
  organizations: "/admin/organizations",
  organizationNew: "/admin/organizations/new",
  // A domain has dots, which a dynamic segment matches as Rails' `[^/]+` constraint does.
  organization: "/admin/organizations/:domain",
  organizationEdit: "/admin/organizations/:domain/edit",

  // Booth assignments
  boothAssignment: "/admin/conferences/:slug/booth_assignment",

  // Sponsor events
  sponsorEvents: "/admin/conferences/:slug/events",
  sponsorEvent: "/admin/conferences/:slug/events/:id",
  sponsorEventEdit: "/admin/conferences/:slug/events/:id/edit",
  sponsorEventEditingHistory: "/admin/conferences/:slug/events/:id/editing_history",

  // Announcements
  announcements: "/admin/conferences/:slug/announcements",
  announcementNew: "/admin/conferences/:slug/announcements/new",
  // `:id` is "issue:locale", as the HAML pages spell it.
  announcement: "/admin/conferences/:slug/announcements/:id",
  announcementEdit: "/admin/conferences/:slug/announcements/:id/edit",

  // Broadcasts
  broadcasts: "/admin/conferences/:slug/broadcasts",
  broadcastNew: "/admin/conferences/:slug/broadcasts/new",
  broadcast: "/admin/conferences/:slug/broadcasts/:id",
  broadcastEdit: "/admin/conferences/:slug/broadcasts/:id/edit",

  // Expense reports
  expenseReports: "/admin/conferences/:slug/expense_reports",
  expenseReport: "/admin/conferences/:slug/sponsorships/:id/expense_report",

  // Invoices
  invoices: "/admin/conferences/:slug/invoices",

  // Sponsor: Shell
  sponsorLanding: "/",
  sponsorConferences: "/conferences",
  sponsorSignIn: "/session/new",
  sponsorDashboard: "/conferences/:slug/sponsorship",

  // Sponsor: Applications
  sponsorApplicationNew: "/conferences/:slug/sponsorship/new",
  sponsorApplicationEdit: "/conferences/:slug/sponsorship/edit",

  // Sponsor: Exhibitions and events
  sponsorExhibitionNew: "/conferences/:slug/sponsorship/exhibition/new",
  sponsorExhibitionEdit: "/conferences/:slug/sponsorship/exhibition/edit",
  sponsorOwnEventNew: "/conferences/:slug/sponsorship/events/new",
  sponsorOwnEvent: "/conferences/:slug/sponsorship/events/:id",
  sponsorOwnEventEdit: "/conferences/:slug/sponsorship/events/:id/edit",

  // Sponsor: Broadcasts and passes
  sponsorBroadcasts: "/conferences/:slug/sponsorship/broadcasts",
  sponsorPassRedemptions: "/conferences/:slug/sponsorship/pass_redemptions",
  sponsorPassRetractionNew: "/conferences/:slug/sponsorship/pass_redemptions/:id/retraction/new",
  sponsorPassRetraction: "/conferences/:slug/sponsorship/pass_redemptions/:id/retraction",

  // Sponsor: Expense reports
  sponsorExpenseReport: "/conferences/:slug/sponsorship/expense_report",
} as const;

export const SPA_PATHS: readonly string[] = Object.values(paths);

// HAML pages that a pattern above would otherwise match. Drop an entry once the SPA renders it.
export const RAILS_PATHS: readonly string[] = [];

const matches = (patterns: readonly string[], pathname: string) =>
  patterns.some((path) => matchPath({ path, end: true }, pathname) !== null);

export function isSpaPathname(pathname: string): boolean {
  return !matches(RAILS_PATHS, pathname) && matches(SPA_PATHS, pathname);
}

// Whether following href stays in the SPA: same origin, and a path listed above.
export function matchSpaPath(href: string, base: string = window.location.href): boolean {
  let url: URL;
  try {
    url = new URL(href, base);
  } catch {
    return false;
  }
  return url.origin === new URL(base).origin && isSpaPathname(url.pathname);
}
