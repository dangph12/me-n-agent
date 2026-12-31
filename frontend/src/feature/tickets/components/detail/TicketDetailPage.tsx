import { Alert, Button, Group, SegmentedControl, Tabs } from "@mantine/core";
import { IconChevronDown, IconHandGrab, IconMessageReply } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { Page } from "@/components/Page";
import { QueryView, RowsSkeleton } from "@/components/QueryView";
import { PriorityBadge, SlaBadge, TicketStatusBadge } from "@/components/TicketBadges";
import { RunDetailDrawer } from "@/feature/agents";
import { useLiveRefresh } from "@/hooks/useLiveRefresh";
import { isAiLive } from "@/lib/automationRules";
import type { TicketDetail } from "@/types/ticket";

import { useTicketActions } from "../../hooks/useTicketActions";
import { ticketQueries } from "../../queries/ticketQueries";
import { TICKET_TABS, type TicketDetailSearch, type TicketTab } from "../../utils/ticketSearch";
import { AiSummary } from "../automation/AiProgress";
import { HandoffTab } from "../automation/HandoffTab";
import { IssuesTab } from "../automation/IssuesTab";
import { ProcessingTab } from "../automation/ProcessingTab";
import { TicketActionMenu } from "../TicketActionMenu";
import { AnalysisTab } from "./AnalysisTab";
import { ConversationTab } from "./ConversationTab";
import { CopilotPanel } from "./CopilotPanel";
import { InfoPanel } from "./InfoPanel";
import { OverviewTab } from "./OverviewTab";
import { RelatedTab } from "./RelatedTab";
import { HistoryTab, TasksTab, WorklogTab } from "./WorkTabs";

import classes from "./TicketDetail.module.css";

const TAB_LABELS: Record<TicketTab, string> = {
  overview: "Tổng quan",
  processing: "Xử lý AI",
  issues: "Vấn đề",
  handoff: "Chuyển giao",
  conversation: "Hội thoại",
  tasks: "Công việc con",
  worklog: "Worklog",
  history: "Lịch sử hoạt động",
  ai: "AI Analysis",
  related: "Ticket liên quan",
};

interface TicketDetailPageProps {
  ticketId: string;
  search: TicketDetailSearch;
  onSearchChange: (search: TicketDetailSearch) => void;
}

function TicketDetailView({
  ticket,
  search,
  onSearchChange,
}: Omit<TicketDetailPageProps, "ticketId"> & { ticket: TicketDetail }) {
  const actions = useTicketActions();
  const [replyDraft, setReplyDraft] = useState("");
  const [replyRequests, setReplyRequests] = useState(0);
  const [railPanel, setRailPanel] = useState("copilot");
  const tab = search.tab ?? "overview";
  const openRun = (runId: string) => onSearchChange({ ...search, runId });
  const openReply = (draft?: string) => {
    if (draft) setReplyDraft(draft);
    setReplyRequests((count) => count + 1);
    onSearchChange({ tab: "conversation" });
  };

  return (
    <Page
      title={
        <>
          <span className={classes.id}>{ticket.id}</span> {ticket.title}
        </>
      }
      description={
        <span className={classes.badges}>
          <TicketStatusBadge status={ticket.status} />
          <PriorityBadge priority={ticket.priority} />
          <SlaBadge ticket={ticket} />
          <AiSummary ai={ticket.ai} hideProgress />
        </span>
      }
      actions={
        <Group gap="xs">
          {!ticket.technicianId && ticket.status === "new" && (
            <Button leftSection={<IconHandGrab size={16} />} onClick={() => actions.claim(ticket)}>
              Nhận xử lý
            </Button>
          )}
          <Button
            variant="default"
            leftSection={<IconMessageReply size={16} />}
            onClick={() => openReply()}
          >
            Phản hồi
          </Button>
          <TicketActionMenu
            ticket={ticket}
            target={
              <Button variant="default" rightSection={<IconChevronDown size={15} />}>
                Thao tác
              </Button>
            }
          />
        </Group>
      }
    >
      {ticket.mergedIntoId && (
        <Alert variant="light" title="Ticket này đã được gộp">
          Mọi trao đổi tiếp theo nằm ở{" "}
          <Link
            to="/tickets/$ticketId"
            params={{ ticketId: ticket.mergedIntoId }}
            className={classes.textLink}
          >
            {ticket.mergedIntoId}
          </Link>
          .
        </Alert>
      )}
      <div className={classes.layout}>
        <div className={classes.main}>
          <Tabs
            value={tab}
            onChange={(value) => {
              setReplyRequests(0);
              onSearchChange({ tab: (value ?? "overview") as TicketTab });
            }}
          >
            <Tabs.List className={classes.tabList}>
              {TICKET_TABS.map((key) => (
                <Tabs.Tab key={key} value={key}>
                  {TAB_LABELS[key]}
                </Tabs.Tab>
              ))}
            </Tabs.List>
          </Tabs>
          {tab === "overview" && <OverviewTab ticket={ticket} />}
          {tab === "processing" && <ProcessingTab ticket={ticket} />}
          {tab === "issues" && <IssuesTab ticket={ticket} />}
          {tab === "handoff" && <HandoffTab ticket={ticket} />}
          {tab === "conversation" && (
            <ConversationTab
              // A new request to reply mounts the tab again, which moves the focus to the text box.
              key={replyRequests}
              isReplying={replyRequests > 0}
              ticketId={ticket.id}
              draft={replyDraft}
              onDraftChange={setReplyDraft}
            />
          )}
          {tab === "tasks" && <TasksTab ticketId={ticket.id} />}
          {tab === "worklog" && <WorklogTab ticketId={ticket.id} />}
          {tab === "history" && <HistoryTab ticketId={ticket.id} />}
          {tab === "ai" && <AnalysisTab ticket={ticket} onOpenRun={openRun} />}
          {tab === "related" && <RelatedTab ticket={ticket} />}
        </div>
        <aside className={classes.rail} data-active={railPanel} aria-label="Thông tin và trợ lý">
          <SegmentedControl
            className={classes.switch}
            fullWidth
            aria-label="Khung bên phải"
            data={[
              { value: "copilot", label: "AI Copilot" },
              { value: "info", label: "Thông tin" },
            ]}
            value={railPanel}
            onChange={setRailPanel}
          />
          <div className={classes.info}>
            <InfoPanel ticket={ticket} />
          </div>
          <div className={classes.copilot}>
            <CopilotPanel ticket={ticket} onOpenRun={openRun} onUseReply={openReply} />
          </div>
        </aside>
      </div>
      <RunDetailDrawer
        runId={search.runId}
        onClose={() => onSearchChange({ ...search, runId: undefined })}
      />
    </Page>
  );
}

export function TicketDetailPage({ ticketId, ...props }: TicketDetailPageProps) {
  const ticket = useQuery(ticketQueries.detail(ticketId));
  useLiveRefresh(
    ticket.data !== undefined &&
      (ticket.data.activeRunCount > 0 || isAiLive(ticket.data.ai.status)),
  );
  return (
    <QueryView query={ticket} loading={<RowsSkeleton rows={8} height={36} />}>
      {(data) => <TicketDetailView key={data.id} ticket={data} {...props} />}
    </QueryView>
  );
}
