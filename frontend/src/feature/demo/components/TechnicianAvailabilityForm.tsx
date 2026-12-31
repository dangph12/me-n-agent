import { Select } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { useApiMutation } from "@/hooks/useApiMutation";
import { automationApi } from "@/lib/automationApi";
import { AVAILABILITY_LABELS } from "@/lib/automationRules";
import { referenceQueries, toOptions } from "@/lib/referenceQueries";
import type { TechnicianAvailability } from "@/types/common";

import classes from "./DemoControl.module.css";

const AVAILABILITY_OPTIONS = Object.entries(AVAILABILITY_LABELS).map(([value, label]) => ({
  value,
  label,
}));

export function TechnicianAvailabilityForm() {
  const [technicianId, setTechnicianId] = useState<string | null>(null);
  const technicians = useQuery(referenceQueries.technicians());
  const selected = technicians.data?.find(({ id }) => id === technicianId);
  const change = useApiMutation({
    mutationFn: (input: { id: string; availability: TechnicianAvailability }) =>
      automationApi.setAvailability(input.id, input.availability),
    successMessage: ({ name, availability }) => `${name}: ${AVAILABILITY_LABELS[availability]}`,
  });

  return (
    <section className={classes.section}>
      <h3 className={classes.sectionTitle}>Trạng thái kỹ thuật viên</h3>
      <Select
        aria-label="Kỹ thuật viên"
        placeholder="Chọn kỹ thuật viên"
        searchable
        nothingFoundMessage="Không tìm thấy kỹ thuật viên"
        data={toOptions(technicians.data)}
        value={technicianId}
        onChange={setTechnicianId}
        error={technicians.error?.message}
      />
      <Select
        aria-label="Trạng thái làm việc"
        placeholder="Chọn kỹ thuật viên trước"
        data={AVAILABILITY_OPTIONS}
        allowDeselect={false}
        disabled={!selected}
        value={change.isPending ? change.variables.availability : (selected?.availability ?? null)}
        onChange={(value) =>
          selected &&
          change.mutate({ id: selected.id, availability: value as TechnicianAvailability })
        }
      />
    </section>
  );
}
