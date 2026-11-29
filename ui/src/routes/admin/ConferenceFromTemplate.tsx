import { Banner, Button, Empty, Input, LayerCard, Table, Text } from "@cloudflare/kumo";
import { FileArrowUpIcon, InfoIcon, WarningIcon } from "@phosphor-icons/react";
import { useForm } from "@tanstack/react-form";
import { useState } from "react";
import { generatePath, useNavigate } from "react-router";
import { useSWRConfig } from "swr";
import type { ConferenceTemplate } from "../../gen/rubykaigi/sponsor_app/admin_conference_templates_pb.ts";
import { AdminService } from "../../gen/rubykaigi/sponsor_app/admin_service_pb.ts";
import { fieldViolations } from "../../lib/errors.ts";
import type { FormErrors } from "../../lib/errors.ts";
import type { FieldLayout } from "../../lib/fieldErrors.ts";
import { erroredFields } from "../../lib/fieldErrors.ts";
import { FilePicker } from "../../lib/FilePicker.tsx";
import { PageHeader } from "../../lib/PageHeader.tsx";
import { useSaveRejection } from "../../lib/rejection.ts";
import { isRpcKeyOf, useRpc, useRpcMutation } from "../../lib/rpc.ts";
import { useDocumentTitle } from "../../lib/title.ts";
import { toastManager } from "../../lib/toast.ts";
import { paths } from "../paths.ts";
import { FIELD_LABELS } from "./conferenceForm.ts";
import { decodeTemplate, nextEdition, templateNamed } from "./conferenceTemplate.ts";
import type { ConferenceNames } from "./conferenceTemplate.ts";
import { joined, SaveBar, SaveErrorBanner, Section, useFieldReveal } from "./FormParts.tsx";

const LAYOUT: FieldLayout = {
  labels: {
    name: FIELD_LABELS.name,
    slug: FIELD_LABELS.slug,
    contactEmailAddress: FIELD_LABELS.contactEmailAddress,
  },
};

type Loaded = { fileName: string; template: ConferenceTemplate };

// Creates a conference from a template file another conference's page downloads.
export default function ConferenceFromTemplate() {
  const viewer = useRpc(AdminService.method.getViewer, {}).data?.staff;
  const [file, setFile] = useState<File>();
  const [loaded, setLoaded] = useState<Loaded>();
  const [fileError, setFileError] = useState<string>();
  useDocumentTitle("New conference from a template");

  async function choose(picked: File | undefined) {
    setFile(picked);
    setFileError(undefined);
    if (picked === undefined) {
      setLoaded(undefined);
      return;
    }
    const decoded = decodeTemplate(await picked.text());
    if (decoded.kind === "invalid") {
      setLoaded(undefined);
      setFileError(`${picked.name} is not a conference template: ${decoded.message}`);
      return;
    }
    setLoaded({ fileName: picked.name, template: decoded.template });
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        crumbs={[{ label: "Conferences", href: paths.conferences }]}
        title="New conference from a template"
      />

      {viewer?.restricted === true && (
        <Banner
          variant="alert"
          icon={<WarningIcon />}
          title="Restricted staff cannot create conferences"
          description="Ask a staff member with full access to make this change."
        />
      )}

      <Section title="Template">
        <Text variant="secondary">
          Download a template from a conference's page. It holds the conference's settings, plans
          and form descriptions, without dates, the Ti.to event and the GitHub paths.
        </Text>
        <FilePicker
          file={file}
          accept="application/json,.json"
          label="Template file"
          chooseLabel="Choose a template"
          removeLabel="Remove"
          onChoose={(picked) => void choose(picked)}
        />
        {fileError !== undefined && (
          <Text variant="error" size="sm">
            {fileError}
          </Text>
        )}
      </Section>

      {loaded === undefined ? (
        <Empty
          icon={<FileArrowUpIcon size={32} />}
          title="No template chosen"
          description="Choose a template file to see what the new conference starts with."
        />
      ) : (
        <Importer
          key={loaded.fileName}
          template={loaded.template}
          isRestricted={viewer?.restricted ?? false}
        />
      )}
    </div>
  );
}

function Importer({
  template,
  isRestricted,
}: {
  template: ConferenceTemplate;
  isRestricted: boolean;
}) {
  const navigate = useNavigate();
  const { mutate } = useSWRConfig();
  const createConference = useRpcMutation(AdminService.method.createConferenceFromTemplate);
  const [saveError, setSaveError] = useState<unknown>();
  const { formRef, reveal } = useFieldReveal();
  const rejection = useSaveRejection();
  const source = template.conference;

  const form = useForm({
    defaultValues: {
      name: nextEdition(source?.name ?? ""),
      slug: nextEdition(source?.slug ?? ""),
      contactEmailAddress: source?.contactEmailAddress ?? "",
    } satisfies ConferenceNames,
    validators: { onChange: rejection.validate },
    onSubmit: async ({ value, formApi }) => {
      const reject = (errors: FormErrors) => {
        rejection.reject(formApi, value, errors);
        const [first] = erroredFields(formApi.state.fieldMeta, LAYOUT);
        if (first !== undefined) reveal(first.path);
      };
      let slug: string | undefined;
      try {
        const response = await createConference.trigger({ input: templateNamed(template, value) });
        slug = response.conference?.conference?.slug;
      } catch (error) {
        setSaveError(error);
        reject(fieldViolations(error, { prefix: "input.conference." }));
        return;
      }
      setSaveError(undefined);
      if (slug === undefined) return;
      toastManager.add({ variant: "success", title: `Created ${value.name}` });
      await navigate(generatePath(paths.conference, { slug }));
      await mutate((key) => isRpcKeyOf(key, AdminService.method.listConferences));
    },
  });

  const textField = (name: keyof ConferenceNames, description?: string) => (
    <form.Field name={name}>
      {(field) => (
        <Input
          label={LAYOUT.labels[name]}
          description={description}
          className={name === "slug" ? "font-mono" : undefined}
          type={name === "contactEmailAddress" ? "email" : undefined}
          data-field={field.name}
          value={field.state.value}
          onChange={(event) => field.handleChange(event.target.value)}
          onBlur={field.handleBlur}
          error={joined(field.state.meta.errors)}
        />
      )}
    </form.Field>
  );

  return (
    <form
      ref={formRef}
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void rejection.submit(form);
      }}
    >
      <Section title="Conference">
        {textField("name")}
        {textField("slug", "Used in URLs: lowercase letters, digits, - and _.")}
        {textField("contactEmailAddress", "Where sponsors reach the organizers.")}
        <Banner
          variant="default"
          icon={<InfoIcon />}
          title="Set the dates and integrations after creating"
          description="The conference starts with applications closed, and with no Ti.to event or GitHub publishing until you edit it."
        />
      </Section>

      <Section title={`Plans (${template.plans.length})`}>
        {template.plans.length === 0 ? (
          <Text variant="secondary">The template has no plans.</Text>
        ) : (
          <LayerCard className="p-0">
            <Table>
              <Table.Header>
                <Table.Row>
                  <Table.Head>Rank</Table.Head>
                  <Table.Head>Name</Table.Head>
                  <Table.Head>Price</Table.Head>
                  <Table.Head>Capacity</Table.Head>
                  <Table.Head>Guests</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {template.plans.map((plan, index) => (
                  <Table.Row key={index}>
                    <Table.Cell>{plan.rank}</Table.Cell>
                    <Table.Cell>{plan.name}</Table.Cell>
                    <Table.Cell>{plan.priceText}</Table.Cell>
                    <Table.Cell>{plan.capacity}</Table.Cell>
                    <Table.Cell>{plan.numberOfGuests}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </LayerCard>
        )}
      </Section>

      <Section title="Form descriptions">
        <Text>
          {template.formDescriptions.length === 0
            ? "The template describes the application form in no locale."
            : `The application form is described in ${template.formDescriptions
                .map(({ locale }) => locale)
                .join(", ")}.`}
        </Text>
      </Section>

      <form.Subscribe
        selector={(state) => ({
          formError: state.errorMap.onChange,
          errored: erroredFields(state.fieldMeta, LAYOUT),
          isSubmitting: state.isSubmitting,
        })}
      >
        {({ formError, errored, isSubmitting }) => (
          <SaveBar
            isDirty={false}
            banner={
              <SaveErrorBanner
                formError={formError}
                errored={errored}
                error={saveError}
                onShow={reveal}
              />
            }
          >
            <Button type="submit" variant="primary" loading={isSubmitting} disabled={isRestricted}>
              Create conference
            </Button>
          </SaveBar>
        )}
      </form.Subscribe>
    </form>
  );
}
