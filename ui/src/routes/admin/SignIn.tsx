import { Button, Input, LayerCard, LinkButton, Text } from "@cloudflare/kumo";
import { GithubLogoIcon } from "@phosphor-icons/react";
import { useSearchParams } from "react-router";
import { useDocumentTitle } from "../../lib/title.ts";

// Rails pages that start GitHub sign-in and, in development, sign in by login name. Each returns
// to back_to afterwards.
const GITHUB_PATH = "/admin/session/github";
const BACKDOOR_PATH = "/admin/session/backdoor";

// Outside the admin layout, whose RPCs would send a visitor without a session straight back here.
export default function SignIn() {
  const [searchParams] = useSearchParams();
  const backTo = searchParams.get("back_to");
  const query = backTo === null ? "" : `?${new URLSearchParams({ back_to: backTo }).toString()}`;
  useDocumentTitle("Sign in");

  return (
    <div className="flex min-h-svh items-center justify-center bg-kumo-canvas px-4">
      <LayerCard className="flex w-full max-w-sm flex-col gap-6 px-6 py-5">
        <div className="grid gap-1.5">
          <Text variant="heading" as="h1">
            Staff sign-in
          </Text>
          <Text variant="secondary">Sign in with your GitHub account.</Text>
        </div>
        <LinkButton href={`${GITHUB_PATH}${query}`} variant="primary" icon={GithubLogoIcon}>
          Sign in with GitHub
        </LinkButton>
        {import.meta.env.DEV && (
          <form method="post" action={BACKDOOR_PATH} className="flex flex-col gap-3">
            <Text variant="heading" as="h2">
              Development backdoor
            </Text>
            {backTo !== null && <input type="hidden" name="back_to" value={backTo} />}
            <Input label="GitHub login" name="login" required autoComplete="username" />
            <Button type="submit" variant="secondary">
              Sign in (dev)
            </Button>
          </form>
        )}
      </LayerCard>
    </div>
  );
}
