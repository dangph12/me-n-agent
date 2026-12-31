import { Button, MultiSelect, SimpleGrid, Stack, TagsInput, Text } from "@mantine/core";
import { IconPaperclip } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";

import { Panel } from "@/components/Page";
import { useApiMutation } from "@/hooks/useApiMutation";
import { formatFileSize } from "@/lib/format";
import { referenceQueries, toOptions } from "@/lib/referenceQueries";
import type { TicketDetail } from "@/types/ticket";

import { ticketApi, type TicketUpdate } from "../../api/ticketApi";

import classes from "./TicketDetail.module.css";

export function OverviewTab({ ticket }: { ticket: TicketDetail }) {
  const technicians = useQuery(referenceQueries.technicians());
  const requesters = useQuery(referenceQueries.requesters());
  const me = useQuery(referenceQueries.me());
  const save = useApiMutation({
    mutationFn: (changes: TicketUpdate) => ticketApi.update(ticket.id, changes),
  });
  // Shows the pick at once instead of waiting for the server to answer.
  const pending = save.isPending ? save.variables : undefined;
  const followerIds = pending?.followerIds ?? ticket.followerIds;
  const myId = me.data?.id;
  const isFollowing = myId !== undefined && followerIds.includes(myId);

  return (
    <Stack gap="md">
      <Panel title="Mô tả">
        <p className={classes.prose}>{ticket.description}</p>
        {ticket.attachments.length > 0 && (
          <div className={classes.section} style={{ marginTop: 16 }}>
            <h3 className={classes.heading}>Tệp đính kèm</h3>
            <ul className={classes.links}>
              {ticket.attachments.map(({ name, size }) => (
                <li key={name}>
                  <IconPaperclip size={14} aria-hidden="true" /> {name}{" "}
                  <span className={classes.time}>{formatFileSize(size)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Panel>
      {ticket.resolution && (
        <Panel title="Cách xử lý">
          <p className={classes.prose}>{ticket.resolution}</p>
        </Panel>
      )}
      <Panel
        title="Theo dõi và gắn thẻ"
        actions={
          myId && (
            <Button
              size="compact-sm"
              variant="default"
              disabled={save.isPending}
              onClick={() =>
                save.mutate({
                  followerIds: isFollowing
                    ? followerIds.filter((id) => id !== myId)
                    : [...followerIds, myId],
                })
              }
            >
              {isFollowing ? "Bỏ theo dõi" : "Theo dõi"}
            </Button>
          )
        }
      >
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <MultiSelect
            label="Người theo dõi"
            placeholder={followerIds.length === 0 ? "Chọn người theo dõi" : undefined}
            searchable
            data={[
              { group: "Kỹ thuật viên", items: toOptions(technicians.data) },
              { group: "Người yêu cầu", items: toOptions(requesters.data) },
            ]}
            value={followerIds}
            onChange={(next) => save.mutate({ followerIds: next })}
          />
          <TagsInput
            label="Thẻ"
            placeholder={ticket.tags.length === 0 ? "Nhập rồi nhấn Enter" : undefined}
            value={pending?.tags ?? ticket.tags}
            onChange={(tags) => save.mutate({ tags })}
          />
        </SimpleGrid>
        {ticket.followers.length > 0 && (
          <Text size="xs" c="dimmed" mt="sm">
            {ticket.followers.length} người đang theo dõi ticket.
          </Text>
        )}
      </Panel>
    </Stack>
  );
}
