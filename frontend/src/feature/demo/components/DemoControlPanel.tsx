import { CloseButton } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";

import { QueryView } from "@/components/QueryView";
import { automationQueries } from "@/lib/automationApi";
import type { AutomationActivity } from "@/types/automation";

import { AutomationControls } from "./AutomationControls";
import { DemoResetButton } from "./DemoResetButton";
import { BulkTicketForm, ScenarioRunner } from "./DemoTicketTools";
import { TechnicianAvailabilityForm } from "./TechnicianAvailabilityForm";

import classes from "./DemoControl.module.css";

function QueueStatus({ settings, queue, runs }: AutomationActivity) {
  const state = settings.isPaused ? ", hàng đợi đang tạm dừng" : "";
  return (
    <p className={classes.status}>
      {runs.length} lượt Agent đang chạy, {queue.length} ticket đang chờ{state}
    </p>
  );
}

export function DemoControlPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const activity = useQuery(automationQueries.activity());
  return (
    <aside id={id} className={classes.panel} aria-label="Điều khiển demo">
      <div className={classes.header}>
        <h2 className={classes.title}>Điều khiển demo</h2>
        <CloseButton autoFocus aria-label="Đóng điều khiển demo" onClick={onClose} />
      </div>
      <div className={classes.body}>
        <QueryView query={activity}>
          {(data) => (
            <section className={classes.section}>
              <QueueStatus {...data} />
              <AutomationControls settings={data.settings} />
            </section>
          )}
        </QueryView>
        <ScenarioRunner />
        <BulkTicketForm />
        <TechnicianAvailabilityForm />
        <section className={classes.section}>
          <h3 className={classes.sectionTitle}>Dữ liệu demo</h3>
          <DemoResetButton />
        </section>
      </div>
    </aside>
  );
}
