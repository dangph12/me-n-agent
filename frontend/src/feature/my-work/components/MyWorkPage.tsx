import { IconBeach, IconCircleCheck, IconCircleDashed, IconClock } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { Page, Panel } from "@/components/Page";
import { QueryView } from "@/components/QueryView";
import { type PillLook, StatusPill } from "@/components/StatusPill";
import { automationQueries } from "@/lib/automationApi";
import { AVAILABILITY_LABELS } from "@/lib/automationRules";
import { referenceQueries } from "@/lib/referenceQueries";
import type { TechnicianAvailability } from "@/types/common";

import { IssueRows, TicketRows } from "./WorkRows";

import classes from "./MyWork.module.css";

const AVAILABILITY_LOOKS: Record<TechnicianAvailability, PillLook> = {
  available: { tone: "success", icon: IconCircleCheck },
  busy: { tone: "neutral", icon: IconClock },
  on_leave: { tone: "muted", icon: IconBeach },
  offline: { tone: "muted", icon: IconCircleDashed },
};

interface SectionProps {
  title: string;
  count: number;
  empty: string;
  children: ReactNode;
}

function Section({ title, count, empty, children }: SectionProps) {
  return (
    <Panel flush title={`${title} (${count})`}>
      {count > 0 ? children : <p className={classes.empty}>{empty}</p>}
    </Panel>
  );
}

export function MyWorkPage() {
  const work = useQuery(automationQueries.myWork());
  const me = useQuery(referenceQueries.me());
  const groups = useQuery(referenceQueries.groups());
  const groupName = groups.data?.find(({ id }) => id === me.data?.groupId)?.name;

  return (
    <Page
      title="Việc của tôi"
      description={
        me.data &&
        [
          me.data.name,
          groupName && `nhóm ${groupName}`,
          `cấp ${me.data.level}`,
          `đang mở ${me.data.openTickets}/${me.data.maxOpenTickets} ticket`,
        ]
          .filter(Boolean)
          .join(", ")
      }
      actions={
        me.data && (
          <StatusPill {...AVAILABILITY_LOOKS[me.data.availability]}>
            {AVAILABILITY_LABELS[me.data.availability]}
          </StatusPill>
        )
      }
    >
      <QueryView query={work}>
        {({ waiting, inProgress, issues, dueSoon, done }) => (
          <>
            <Section
              title="Chờ tôi tiếp nhận"
              count={waiting.length}
              empty="Không có ticket nào chờ bạn. Ticket AI chuyển giao sẽ hiện ở đây."
            >
              <TicketRows tickets={waiting} canAccept />
            </Section>
            <Section
              title="Đang xử lý"
              count={inProgress.length}
              empty="Bạn chưa xử lý ticket nào. Nhận một ticket đang chờ để bắt đầu."
            >
              <TicketRows tickets={inProgress} />
            </Section>
            <Section
              title="Vấn đề giao cho tôi"
              count={issues.length}
              empty="Không có vấn đề nào được giao riêng cho bạn."
            >
              <IssueRows issues={issues} />
            </Section>
            <Section
              title="Sắp hết hạn SLA"
              count={dueSoon.length}
              empty="Không có ticket nào của bạn sắp hết hạn."
            >
              <TicketRows tickets={dueSoon} />
            </Section>
            <Section
              title="Đã hoàn tất"
              count={done.length}
              empty="Ticket bạn hoàn tất sẽ hiện ở đây."
            >
              <TicketRows tickets={done} />
            </Section>
          </>
        )}
      </QueryView>
    </Page>
  );
}
