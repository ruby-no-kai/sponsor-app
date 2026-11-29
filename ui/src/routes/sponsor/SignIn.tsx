import { Banner, Button, Input, Text } from "@cloudflare/kumo";
import { EnvelopeSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { ProblemType } from "../../gen/rubykaigi/sponsor_app/problem_pb.ts";
import { SponsorService } from "../../gen/rubykaigi/sponsor_app/sponsor_service_pb.ts";
import { problemTypeOf } from "../../lib/errors.ts";
import { useT } from "../../lib/i18n.tsx";
import { useRpcMutation } from "../../lib/rpc.ts";
import { useDocumentTitle } from "../../lib/title.ts";
import { notifyFailure } from "./SponsorRouteError.tsx";

type Outcome = "sent" | "notFound";

// Emails a sign-in link. The link leads to the Rails claim page, which returns to back_to.
export default function SignIn() {
  const t = useT();
  const [searchParams] = useSearchParams();
  const backTo = searchParams.get("back_to") ?? undefined;
  const sendLink = useRpcMutation(SponsorService.method.sendSignInLink);
  const [email, setEmail] = useState("");
  const [outcome, setOutcome] = useState<Outcome>();
  useDocumentTitle(t("sessions.new.title"));

  async function send() {
    setOutcome(undefined);
    try {
      await sendLink.trigger({ email, backTo });
    } catch (error) {
      if (problemTypeOf(error) === ProblemType.NOT_FOUND) setOutcome("notFound");
      else notifyFailure(t, error);
      return;
    }
    setOutcome("sent");
  }

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-6 py-6">
      <div className="grid gap-1.5">
        <Text variant="heading" size="lg" as="h1">
          {t("sessions.new.header")}
        </Text>
        <Text>{t("sessions.new.description")}</Text>
      </div>
      {outcome === "sent" && (
        <Banner
          variant="default"
          icon={<EnvelopeSimpleIcon />}
          description={t("sessions.create.email_sent")}
        />
      )}
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <Input
          label={t("sessions.new.email_address")}
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (outcome === "notFound") setOutcome(undefined);
          }}
          error={outcome === "notFound" ? t("sessions.create.no_email_found") : undefined}
        />
        <Button type="submit" variant="primary" loading={sendLink.isMutating}>
          {t("sessions.new.submit")}
        </Button>
      </form>
    </div>
  );
}
