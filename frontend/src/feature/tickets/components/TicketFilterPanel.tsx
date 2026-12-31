import { Checkbox, MultiSelect, Select, type SelectProps, Stack } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";

import { agentQueries } from "@/feature/agents";
import { referenceQueries, toOptions } from "@/lib/referenceQueries";
import {
  SLA_STATE_LABELS,
  TICKET_PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
  TICKET_TYPE_LABELS,
} from "@/lib/ticketRules";
import type {
  SlaState,
  TicketFilters,
  TicketPriority,
  TicketStatus,
  TicketType,
} from "@/types/ticket";

import classes from "./TicketList.module.css";

function labelsToOptions(labels: Record<string, string>) {
  return Object.entries(labels).map(([value, label]) => ({ value, label }));
}

const PRIORITY_OPTIONS = Object.entries(TICKET_PRIORITY_LABELS).map(([value, label]) => ({
  value,
  label: `${value} ${label}`,
}));

interface FilterSelectProps extends Pick<SelectProps, "label" | "data"> {
  value: string | undefined;
  onPick: (value: string | undefined) => void;
}

function FilterSelect({ value, onPick, ...props }: FilterSelectProps) {
  return (
    <Select
      {...props}
      size="xs"
      placeholder="Tất cả"
      clearable
      searchable
      value={value ?? null}
      onChange={(next) => onPick(next ?? undefined)}
    />
  );
}

interface TicketFilterPanelProps {
  filters: TicketFilters;
  /** Filters fixed by the page, which must not be offered again. */
  hiddenKeys: (keyof TicketFilters)[];
  onChange: (patch: TicketFilters) => void;
}

export function TicketFilterPanel({ filters, hiddenKeys, onChange }: TicketFilterPanelProps) {
  const units = useQuery(referenceQueries.businessUnits());
  const categories = useQuery(referenceQueries.categories());
  const groups = useQuery(referenceQueries.groups());
  const technicians = useQuery(referenceQueries.technicians());
  const agents = useQuery(agentQueries.options());
  const isHidden = (key: keyof TicketFilters) => hiddenKeys.includes(key);

  return (
    <div className={classes.filterGrid}>
      {!isHidden("status") && (
        <MultiSelect
          label="Trạng thái"
          size="xs"
          placeholder={filters.status ? undefined : "Tất cả"}
          clearable
          data={labelsToOptions(TICKET_STATUS_LABELS)}
          value={filters.status ?? []}
          onChange={(value) =>
            onChange({ status: value.length > 0 ? (value as TicketStatus[]) : undefined })
          }
        />
      )}
      <MultiSelect
        label="Mức ưu tiên"
        size="xs"
        placeholder={filters.priority ? undefined : "Tất cả"}
        clearable
        data={PRIORITY_OPTIONS}
        value={filters.priority ?? []}
        onChange={(value) =>
          onChange({ priority: value.length > 0 ? (value as TicketPriority[]) : undefined })
        }
      />
      <FilterSelect
        label="Loại yêu cầu"
        data={labelsToOptions(TICKET_TYPE_LABELS)}
        value={filters.type}
        onPick={(value) => onChange({ type: value as TicketType | undefined })}
      />
      <FilterSelect
        label="Trạng thái SLA"
        data={labelsToOptions(SLA_STATE_LABELS)}
        value={filters.sla}
        onPick={(value) => onChange({ sla: value as SlaState | undefined })}
      />
      <FilterSelect
        label="P&L"
        data={toOptions(units.data)}
        value={filters.businessUnitId}
        onPick={(businessUnitId) => onChange({ businessUnitId })}
      />
      <FilterSelect
        label="Danh mục"
        data={toOptions(categories.data)}
        value={filters.categoryId}
        onPick={(categoryId) => onChange({ categoryId })}
      />
      <FilterSelect
        label="Nhóm xử lý"
        data={toOptions(groups.data)}
        value={filters.groupId}
        onPick={(groupId) => onChange({ groupId })}
      />
      {!isHidden("technicianId") && (
        <FilterSelect
          label="Kỹ thuật viên"
          data={toOptions(technicians.data)}
          value={filters.technicianId}
          onPick={(technicianId) => onChange({ technicianId, unassigned: undefined })}
        />
      )}
      <FilterSelect
        label="Agent phụ trách"
        data={toOptions(agents.data?.items)}
        value={filters.agentId}
        onPick={(agentId) => onChange({ agentId })}
      />
      <DatePickerInput
        type="range"
        size="xs"
        label="Ngày tạo"
        placeholder="Tất cả"
        clearable
        valueFormat="DD/MM/YYYY"
        value={[filters.from ?? null, filters.to ?? null]}
        onChange={([from, to]) =>
          onChange({
            from: from ? dayjs(from).startOf("day").toISOString() : undefined,
            to: to ? dayjs(to).endOf("day").toISOString() : undefined,
          })
        }
      />
      <Stack gap={8} justify="flex-end">
        {!isHidden("technicianId") && (
          <Checkbox
            size="xs"
            label="Chưa phân công"
            checked={filters.unassigned ?? false}
            onChange={(event) =>
              onChange({
                unassigned: event.currentTarget.checked || undefined,
                technicianId: undefined,
              })
            }
          />
        )}
        <Checkbox
          size="xs"
          label="Agent đã xử lý"
          checked={filters.handledByAgent ?? false}
          onChange={(event) =>
            onChange({ handledByAgent: event.currentTarget.checked || undefined })
          }
        />
      </Stack>
    </div>
  );
}
