import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isSpaPathname, matchSpaPath } from "./paths.ts";

const BASE = "http://sponsor-app.localhost:1355/admin";

describe("isSpaPathname", () => {
  it("matches whole SPA paths only", () => {
    assert.ok(isSpaPathname("/admin"));
    assert.ok(isSpaPathname("/admin/conferences"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048"));
    assert.ok(isSpaPathname("/admin/session/new"));
    assert.ok(!isSpaPathname("/admin/session/github"));
    assert.ok(isSpaPathname("/session/new"));
    assert.ok(!isSpaPathname("/session/claim/abc"));
  });

  it("matches the sponsor shell", () => {
    assert.ok(isSpaPathname("/"));
    assert.ok(isSpaPathname("/conferences"));
    assert.ok(isSpaPathname("/conferences/rubykaigi2048/sponsorship"));
  });

  it("matches the application pages but leaves logo downloads to Rails", () => {
    assert.ok(isSpaPathname("/conferences/rubykaigi2048/sponsorship/new"));
    assert.ok(isSpaPathname("/conferences/rubykaigi2048/sponsorship/edit"));
    assert.ok(!isSpaPathname("/conferences/rubykaigi2048/sponsorship_asset_files/42"));
  });

  it("matches the conference pages HAML has at the same paths", () => {
    assert.ok(isSpaPathname("/admin/conferences/new"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/edit"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/attendees_keeper"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/table_view"));
  });

  it("leaves the conference exports to Rails", () => {
    assert.ok(!isSpaPathname("/admin/conferences/rubykaigi2048/sponsors_yml"));
    assert.ok(!isSpaPathname("/admin/conferences/rubykaigi2048/sponsors_json"));
    assert.ok(!isSpaPathname("/admin/conferences/rubykaigi2048/asset_urls"));
  });

  it("matches the form description pages HAML has at the same paths", () => {
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/form_descriptions/new"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/form_descriptions/ja"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/form_descriptions/ja/edit"));
    assert.ok(!isSpaPathname("/admin/conferences/rubykaigi2048/form_descriptions"));
  });

  it("matches the plan pages HAML has at the same paths", () => {
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/plans"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/plans/new"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/plans/12/edit"));
    assert.ok(!isSpaPathname("/admin/conferences/rubykaigi2048/plans/12"));
  });

  it("matches the sponsorship pages but leaves downloads and note edits to Rails", () => {
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/sponsorships/42"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/sponsorships/42/edit"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/sponsorships/42/editing_history"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/sponsorships/42/staff_notes"));
    assert.ok(!isSpaPathname("/admin/conferences/rubykaigi2048/sponsorships/42/download_asset"));
    assert.ok(
      !isSpaPathname("/admin/conferences/rubykaigi2048/sponsorships/42/staff_notes/7/edit"),
    );
  });

  it("matches the organization pages HAML has at the same paths, domains with dots included", () => {
    assert.ok(isSpaPathname("/admin/organizations"));
    assert.ok(isSpaPathname("/admin/organizations/new"));
    assert.ok(isSpaPathname("/admin/organizations/contoso.example.co.invalid"));
    assert.ok(isSpaPathname("/admin/organizations/contoso.example.co.invalid/edit"));
    assert.ok(!isSpaPathname("/admin/organizations/contoso.example.co.invalid/sponsorships"));
  });

  it("matches the booth assignment page", () => {
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/booth_assignment"));
  });

  it("matches the sponsor event pages but leaves the hero image download to Rails", () => {
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/events"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/events/42"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/events/42/edit"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/events/42/editing_history"));
    assert.ok(!isSpaPathname("/admin/conferences/rubykaigi2048/events/42/download_asset"));
  });

  it("matches the announcement pages at the issue:locale IDs HAML links to", () => {
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/announcements"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/announcements/new"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/announcements/Hx3k_2Lp0aQ:ja"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/announcements/Hx3k_2Lp0aQ:ja/edit"));
  });

  it("matches the broadcast pages but leaves their form posts to Rails", () => {
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/broadcasts"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/broadcasts/new"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/broadcasts/7"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/broadcasts/7/edit"));
    assert.ok(!isSpaPathname("/admin/conferences/rubykaigi2048/broadcasts/7/deliveries"));
    assert.ok(!isSpaPathname("/admin/conferences/rubykaigi2048/broadcasts/7/dispatch_delivery"));
  });

  it("matches the expense report pages but leaves file previews to Rails", () => {
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/expense_reports"));
    assert.ok(isSpaPathname("/admin/conferences/rubykaigi2048/sponsorships/42/expense_report"));
    assert.ok(!isSpaPathname("/admin/conferences/rubykaigi2048/sponsorships/42/expense_files/7"));
  });

  it("matches the sponsor's email history and pass pages", () => {
    const base = "/conferences/rubykaigi2048/sponsorship";
    assert.ok(isSpaPathname(`${base}/broadcasts`));
    assert.ok(isSpaPathname(`${base}/pass_redemptions`));
    assert.ok(isSpaPathname(`${base}/pass_redemptions/101/retraction/new`));
    assert.ok(isSpaPathname(`${base}/pass_redemptions/101/retraction`));
    assert.ok(!isSpaPathname(`${base}/pass_redemptions/101`));
  });
});

describe("matchSpaPath", () => {
  it("resolves relative hrefs and ignores the query and fragment", () => {
    assert.ok(matchSpaPath("/admin/conferences/rubykaigi2048?tab=plans#top", BASE));
    assert.ok(matchSpaPath("conferences", "http://sponsor-app.localhost:1355/admin/"));
  });

  it("leaves other origins and other paths to the browser", () => {
    assert.ok(!matchSpaPath("http://sponsor-app-rails.localhost:1355/admin", BASE));
    assert.ok(!matchSpaPath("//example.invalid/admin", BASE));
    assert.ok(!matchSpaPath("/admin/conferences/rubykaigi2048/sponsors_yml", BASE));
    assert.ok(!matchSpaPath("mailto:info@example.invalid", BASE));
  });
});
