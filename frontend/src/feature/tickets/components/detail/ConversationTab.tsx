import { Button, Group, SegmentedControl, Stack, Textarea } from "@mantine/core";
import { IconSend } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Panel } from "@/components/Page";
import { EmptyState, QueryView } from "@/components/QueryView";
import { useApiMutation } from "@/hooks/useApiMutation";
import { formatDateTime, formatRelative } from "@/lib/format";
import type { TicketComment } from "@/types/ticket";

import { ticketApi } from "../../api/ticketApi";
import { ticketQueries } from "../../queries/ticketQueries";

import classes from "./TicketDetail.module.css";

interface ConversationTabProps {
  ticketId: string;
  /** Puts the cursor in the text box, for people who came here to write. */
  isReplying: boolean;
  /** Unsent text. The page keeps it so it survives a change of tab. */
  draft: string;
  onDraftChange: (draft: string) => void;
}

export function ConversationTab({
  ticketId,
  isReplying,
  draft,
  onDraftChange,
}: ConversationTabProps) {
  const [visibility, setVisibility] = useState<TicketComment["visibility"]>("public");
  const comments = useQuery(ticketQueries.comments(ticketId));
  const send = useApiMutation({
    mutationFn: () => ticketApi.addComment(ticketId, { content: draft.trim(), visibility }),
    successMessage: visibility === "internal" ? "Đã lưu ghi chú nội bộ" : "Đã lưu phản hồi",
    onSuccess: () => onDraftChange(""),
  });
  const isInternal = visibility === "internal";

  return (
    <Stack gap="md">
      <Panel title="Hội thoại">
        <QueryView
          query={comments}
          isEmpty={(items) => items.length === 0}
          empty={
            <EmptyState
              title="Chưa có trao đổi"
              description="Phản hồi người yêu cầu hoặc để lại ghi chú cho đồng nghiệp ở khung bên dưới."
            />
          }
        >
          {(items) => (
            <ol className={classes.thread}>
              {items.map(({ id, author, visibility: kind, content, createdAt }) => (
                <li key={id} className={classes.message} data-visibility={kind}>
                  <div className={classes.messageMeta}>
                    <strong>{author.name}</strong>
                    <span>{kind === "internal" ? "Ghi chú nội bộ" : "Phản hồi"}</span>
                    <time dateTime={createdAt} title={formatDateTime(createdAt)}>
                      {formatRelative(createdAt)}
                    </time>
                  </div>
                  <p className={classes.prose}>{content}</p>
                </li>
              ))}
            </ol>
          )}
        </QueryView>
      </Panel>
      <Panel>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            send.mutate();
          }}
        >
          <Stack gap="sm">
            <Group justify="space-between">
              <SegmentedControl
                size="xs"
                aria-label="Loại nội dung"
                data={[
                  { value: "public", label: "Phản hồi người yêu cầu" },
                  { value: "internal", label: "Ghi chú nội bộ" },
                ]}
                value={visibility}
                onChange={(value) => setVisibility(value as TicketComment["visibility"])}
              />
            </Group>
            <Textarea
              aria-label={isInternal ? "Nội dung ghi chú" : "Nội dung phản hồi"}
              description={
                isInternal
                  ? "Chỉ đội IT nhìn thấy."
                  : "Bản demo lưu phản hồi vào ticket, không gửi email ra ngoài."
              }
              autoFocus={isReplying}
              autosize
              minRows={4}
              maxRows={14}
              value={draft}
              onChange={(event) => onDraftChange(event.currentTarget.value)}
            />
            <Group justify="flex-end">
              <Button
                type="submit"
                leftSection={<IconSend size={15} />}
                loading={send.isPending}
                disabled={!draft.trim()}
              >
                {isInternal ? "Lưu ghi chú" : "Gửi phản hồi"}
              </Button>
            </Group>
          </Stack>
        </form>
      </Panel>
    </Stack>
  );
}
