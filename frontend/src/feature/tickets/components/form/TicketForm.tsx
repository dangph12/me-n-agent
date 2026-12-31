import {
  Alert,
  Button,
  Group,
  Select,
  SimpleGrid,
  Stack,
  TagsInput,
  Textarea,
  TextInput,
} from "@mantine/core";
import { useForm, type UseFormReturnType } from "@mantine/form";
import { IconSparkles } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";

import { Panel } from "@/components/Page";
import { useApiMutation } from "@/hooks/useApiMutation";
import { ApiError } from "@/lib/apiClient";
import { referenceQueries, toOptions } from "@/lib/referenceQueries";
import { TICKET_PRIORITIES, TICKET_PRIORITY_LABELS, TICKET_TYPE_LABELS } from "@/lib/ticketRules";
import type { TicketFields, TicketProposal } from "@/types/ticket";

import { ticketApi } from "../../api/ticketApi";
import { useProposalRows } from "../../hooks/useProposalRows";
import { validateTicket } from "../../utils/ticketForm";
import { AttachmentField } from "./AttachmentField";

type TicketFormApi = UseFormReturnType<TicketFields>;

const TYPE_OPTIONS = Object.entries(TICKET_TYPE_LABELS).map(([value, label]) => ({ value, label }));
const PRIORITY_OPTIONS = TICKET_PRIORITIES.map((priority) => ({
  value: priority,
  label: `${priority} ${TICKET_PRIORITY_LABELS[priority]}`,
}));

function RequestFields({ form }: { form: TicketFormApi }) {
  const requesters = useQuery(referenceQueries.requesters());
  const requester = requesters.data?.find((person) => person.id === form.values.requesterId);
  return (
    <Stack gap="md">
      <TextInput label="Tiêu đề" withAsterisk {...form.getInputProps("title")} />
      <Textarea
        label="Mô tả"
        description="Càng cụ thể thì Agent phân loại càng đúng: thao tác, thông báo lỗi, thời điểm"
        withAsterisk
        autosize
        minRows={5}
        {...form.getInputProps("description")}
      />
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <Select
          label="Người yêu cầu"
          withAsterisk
          searchable
          data={toOptions(requesters.data)}
          {...form.getInputProps("requesterId")}
          onChange={(value) => {
            const person = requesters.data?.find((item) => item.id === value);
            form.setFieldValue("requesterId", value ?? "");
            if (!person) return;
            form.setFieldValue("businessUnitId", person.businessUnitId);
            form.setFieldValue("dealerCode", person.dealerCode);
          }}
        />
        <TextInput
          label="Phòng ban"
          description="Lấy theo người yêu cầu"
          inputWrapperOrder={["label", "input", "description"]}
          readOnly
          value={requester?.department ?? ""}
        />
      </SimpleGrid>
      <AttachmentField
        value={form.values.attachments}
        onChange={(attachments) => form.setFieldValue("attachments", attachments)}
      />
    </Stack>
  );
}

function ClassificationFields({ form }: { form: TicketFormApi }) {
  const units = useQuery(referenceQueries.businessUnits());
  const categories = useQuery(referenceQueries.categories());
  const groups = useQuery(referenceQueries.groups());
  const technicians = useQuery(referenceQueries.technicians());
  const { categoryId, groupId } = form.values;
  const category = categories.data?.find((item) => item.id === categoryId);
  const members = technicians.data?.filter((person) => !groupId || person.groupId === groupId);

  return (
    <SimpleGrid cols={{ base: 1, sm: 2 }}>
      <Select
        label="Loại"
        allowDeselect={false}
        data={TYPE_OPTIONS}
        {...form.getInputProps("type")}
      />
      <Select
        label="Ưu tiên"
        allowDeselect={false}
        data={PRIORITY_OPTIONS}
        {...form.getInputProps("priority")}
      />
      <Select
        label="P&L"
        withAsterisk
        data={toOptions(units.data)}
        {...form.getInputProps("businessUnitId")}
      />
      <Select
        label="Danh mục"
        withAsterisk
        searchable
        data={toOptions(categories.data)}
        {...form.getInputProps("categoryId")}
        onChange={(value) => {
          form.setFieldValue("categoryId", value ?? "");
          form.setFieldValue("subcategory", "");
        }}
      />
      <Select
        label="Danh mục con"
        clearable
        disabled={!category}
        data={category?.subcategories ?? []}
        {...form.getInputProps("subcategory")}
        value={form.values.subcategory || null}
        onChange={(value) => form.setFieldValue("subcategory", value ?? "")}
      />
      <Select
        label="Nhóm xử lý"
        clearable
        data={toOptions(groups.data)}
        {...form.getInputProps("groupId")}
        onChange={(value) => {
          form.setFieldValue("groupId", value);
          form.setFieldValue("technicianId", null);
        }}
      />
      <Select
        label="Kỹ thuật viên"
        clearable
        searchable
        data={toOptions(members)}
        {...form.getInputProps("technicianId")}
      />
      <TagsInput label="Thẻ" {...form.getInputProps("tags")} />
      <TextInput label="Số VIN" maxLength={17} {...form.getInputProps("vin")} />
      <TextInput label="Mã đại lý" {...form.getInputProps("dealerCode")} />
      <TextInput label="Mã lỗi" {...form.getInputProps("errorCode")} />
    </SimpleGrid>
  );
}

function AppliedProposal({ form, proposal, confidence }: AppliedProposalProps) {
  const rows = useProposalRows(form.values, proposal);
  return (
    <Alert variant="light" title={`Đã điền ${rows.length} trường, độ tin cậy ${confidence}%`}>
      {rows.map((row) => row.label).join(", ")}. Kiểm tra lại trước khi lưu.
    </Alert>
  );
}

interface AppliedProposalProps {
  form: TicketFormApi;
  proposal: TicketProposal;
  confidence: number;
}

interface TicketFormProps {
  initialValues: TicketFields;
  submitLabel: string;
  isPending: boolean;
  error: Error | null;
  onSubmit: (fields: TicketFields) => void;
  onCancel: () => void;
}

export function TicketForm({
  initialValues,
  submitLabel,
  isPending,
  error,
  onSubmit,
  onCancel,
}: TicketFormProps) {
  const form = useForm<TicketFields>({ initialValues, validate: validateTicket });
  const analyze = useApiMutation({
    mutationFn: ticketApi.analyzeDraft,
    onSuccess: ({ proposal }) => {
      form.setValues(
        Object.fromEntries(
          Object.entries(proposal).filter(([, value]) => value !== null && value !== ""),
        ),
      );
      form.clearErrors();
    },
  });
  const { title, description, requesterId } = form.values;
  const fieldErrors = error instanceof ApiError ? Object.values(error.fieldErrors ?? {}) : [];

  return (
    <form onSubmit={form.onSubmit(onSubmit)} noValidate>
      <Stack gap="md">
        <Panel title="Yêu cầu">
          <RequestFields form={form} />
        </Panel>
        <Panel
          title="Phân loại và điều phối"
          actions={
            <Button
              size="xs"
              variant="default"
              leftSection={<IconSparkles size={14} />}
              loading={analyze.isPending}
              disabled={!title.trim() || !description.trim()}
              title="Cần tiêu đề và mô tả để phân tích"
              onClick={() => analyze.mutate({ title, description, requesterId })}
            >
              Phân tích bằng AI
            </Button>
          }
        >
          <Stack gap="md">
            {analyze.data && (
              <AppliedProposal
                form={form}
                proposal={analyze.data.proposal}
                confidence={analyze.data.confidence}
              />
            )}
            <ClassificationFields form={form} />
          </Stack>
        </Panel>
        {error && (
          <Alert color="red" variant="light" title="Chưa lưu được ticket">
            {[error.message, ...fieldErrors.filter((text) => text !== error.message)].join(" ")}
          </Alert>
        )}
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onCancel}>
            Hủy
          </Button>
          <Button type="submit" loading={isPending}>
            {submitLabel}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
