import { Alert, Button, Group, Progress, Stack, Text, UnstyledButton } from "@mantine/core";
import {
  IconArrowsExchange,
  IconCheck,
  IconCopy,
  IconListCheck,
  IconListDetails,
  IconMessageReply,
  IconRefresh,
  IconSparkles,
} from "@tabler/icons-react";
import { useState } from "react";

import { openArticle } from "@/components/openArticle";
import { Panel } from "@/components/Page";
import { EmptyState, RowsSkeleton } from "@/components/QueryView";
import { formatRelative } from "@/lib/format";
import { isFinished } from "@/lib/ticketRules";
import type { TicketAnalysis, TicketDetail, TicketProposal } from "@/types/ticket";

import { useAnalysisActions } from "../../hooks/useAnalysisActions";
import { useTicketActions } from "../../hooks/useTicketActions";
import { ProposalList } from "./ProposalList";
import { TicketLinks } from "./TicketLinks";

import classes from "./TicketDetail.module.css";

const ICON_SIZE = 14;

interface CopilotPanelProps {
  ticket: TicketDetail;
  onOpenRun: (runId: string) => void;
  onUseReply: (reply: string) => void;
}

interface AnalysisProps extends CopilotPanelProps {
  analysis: TicketAnalysis;
}

function ProposalSection({ ticket, analysis }: AnalysisProps) {
  const [excluded, setExcluded] = useState<(keyof TicketProposal)[]>([]);
  const { apply, canApply } = useAnalysisActions(ticket);
  const fields = (Object.keys(analysis.proposal) as (keyof TicketProposal)[]).filter(
    (field) => !excluded.includes(field),
  );
  return (
    <section className={classes.section}>
      <h3 className={classes.heading}>Phân loại và điều phối</h3>
      <ProposalList
        ticket={ticket}
        proposal={analysis.proposal}
        excluded={excluded}
        onChange={setExcluded}
        isReadOnly={!canApply}
      />
      {canApply && (
        <Button
          mt="sm"
          size="xs"
          fullWidth
          leftSection={<IconCheck size={ICON_SIZE} />}
          loading={apply.isPending}
          disabled={fields.length === 0}
          onClick={() => apply.mutate({ id: analysis.runId, fields })}
        >
          Áp dụng đề xuất
        </Button>
      )}
    </section>
  );
}

function AnalysisContent({ ticket, analysis, onOpenRun, onUseReply }: AnalysisProps) {
  const { copy, addTasks } = useAnalysisActions(ticket);
  const { assign } = useTicketActions();
  return (
    <Stack gap="md">
      <Text size="sm" lh={1.55}>
        {analysis.summary}
      </Text>
      <div>
        <Group justify="space-between" mb={6}>
          <Text size="sm">Độ tin cậy</Text>
          <Text size="sm" fw={600}>
            {analysis.confidence}%
          </Text>
        </Group>
        <Progress value={analysis.confidence} size={6} aria-label="Độ tin cậy của phân tích" />
      </div>

      <ProposalSection
        ticket={ticket}
        analysis={analysis}
        onOpenRun={onOpenRun}
        onUseReply={onUseReply}
      />

      <section className={classes.section}>
        <h3 className={classes.heading}>Nguyên nhân có thể</h3>
        <ul className={classes.list}>
          {analysis.causes.map((cause) => (
            <li key={cause}>{cause}</li>
          ))}
        </ul>
      </section>
      <section className={classes.section}>
        <h3 className={classes.heading}>Cách xử lý đề xuất</h3>
        <ol className={classes.list}>
          {analysis.solution.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <Button
          mt="sm"
          size="xs"
          variant="default"
          leftSection={<IconListCheck size={ICON_SIZE} />}
          loading={addTasks.isPending}
          onClick={() => addTasks.mutate(analysis.solution)}
        >
          Tạo Task
        </Button>
      </section>
      <section className={classes.section}>
        <h3 className={classes.heading}>Phản hồi gợi ý</h3>
        <Text size="sm" lh={1.55} style={{ whiteSpace: "pre-line" }}>
          {analysis.replyDraft}
        </Text>
        <Button
          mt="sm"
          size="xs"
          variant="default"
          leftSection={<IconMessageReply size={ICON_SIZE} />}
          onClick={() => onUseReply(analysis.replyDraft)}
        >
          Tạo phản hồi
        </Button>
      </section>
      <section className={classes.section}>
        <h3 className={classes.heading}>Ticket tương tự</h3>
        <TicketLinks
          tickets={analysis.similarTickets}
          emptyText="Không tìm thấy ticket tương tự."
        />
      </section>
      <section className={classes.section}>
        <h3 className={classes.heading}>Bài hướng dẫn</h3>
        {analysis.articles.length === 0 && (
          <Text size="sm" c="dimmed">
            Chưa có bài hướng dẫn cho lỗi này.
          </Text>
        )}
        <ul className={classes.links}>
          {analysis.articles.map(({ id, title }) => (
            <li key={id}>
              <UnstyledButton className={classes.textLink} onClick={() => openArticle(id)}>
                {title}
              </UnstyledButton>
            </li>
          ))}
        </ul>
      </section>
      {analysis.jira && (
        <section className={classes.section}>
          <h3 className={classes.heading}>Đề xuất Jira Issue</h3>
          <Text size="sm">{analysis.jira.title}</Text>
          <Text size="sm" c="dimmed" mt={2}>
            {analysis.jira.reason}
          </Text>
        </section>
      )}

      <Group gap="xs" className={classes.section}>
        <Button
          size="xs"
          variant="default"
          leftSection={<IconCopy size={ICON_SIZE} />}
          onClick={() => void copy()}
        >
          Sao chép nội dung
        </Button>
        <Button
          size="xs"
          variant="default"
          leftSection={<IconArrowsExchange size={ICON_SIZE} />}
          disabled={isFinished(ticket.status)}
          onClick={() => assign(ticket)}
        >
          Chuyển kỹ thuật viên
        </Button>
        <Button
          size="xs"
          variant="default"
          leftSection={<IconListDetails size={ICON_SIZE} />}
          onClick={() => onOpenRun(analysis.runId)}
        >
          Xem chi tiết Agent Run
        </Button>
      </Group>
      <Text size="xs" c="dimmed">
        Kết quả mô phỏng, phân tích {formatRelative(analysis.analyzedAt).toLowerCase()}.
      </Text>
    </Stack>
  );
}

export function CopilotPanel(props: CopilotPanelProps) {
  const { ticket } = props;
  const { analyze } = useAnalysisActions(ticket);
  const isWorking = analyze.isPending || ticket.activeRunCount > 0;
  const canAnalyze = !isFinished(ticket.status) || ticket.status === "closed";

  return (
    <Panel
      title="AI Copilot"
      actions={
        ticket.analysis && (
          <Button
            size="compact-sm"
            variant="subtle"
            leftSection={<IconRefresh size={ICON_SIZE} />}
            disabled={!canAnalyze}
            loading={isWorking}
            onClick={() => analyze.mutate()}
          >
            Phân tích lại
          </Button>
        )
      }
    >
      {isWorking && (
        <Alert variant="light" mb="md" role="status">
          Agent đang làm việc trên ticket này. Kết quả sẽ tự hiện khi xong.
        </Alert>
      )}
      {ticket.analysis && <AnalysisContent {...props} analysis={ticket.analysis} />}
      {!ticket.analysis && isWorking && <RowsSkeleton rows={5} height={18} />}
      {!ticket.analysis && !isWorking && (
        <EmptyState
          title="Copilot chưa có đề xuất"
          description="Copilot sẽ tóm tắt, đề xuất phân loại, tìm ticket tương tự và soạn sẵn phản hồi."
          action={
            <Button
              size="xs"
              leftSection={<IconSparkles size={ICON_SIZE} />}
              disabled={!canAnalyze}
              onClick={() => analyze.mutate()}
            >
              Phân tích
            </Button>
          }
        />
      )}
    </Panel>
  );
}
