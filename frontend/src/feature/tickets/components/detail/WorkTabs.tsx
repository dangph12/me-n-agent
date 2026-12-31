import { Button, Checkbox, Group, NumberInput, Stack, Text, TextInput } from "@mantine/core";
import { IconPlus, IconUser } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Panel } from "@/components/Page";
import { EmptyState, QueryView } from "@/components/QueryView";
import { useApiMutation } from "@/hooks/useApiMutation";
import { formatDateTime, formatSpan } from "@/lib/format";

import { ticketApi } from "../../api/ticketApi";
import { ticketQueries } from "../../queries/ticketQueries";
import { ACTOR_ICONS } from "./actorIcons";

import classes from "./TicketDetail.module.css";

const MINUTE_MS = 60_000;
const DEFAULT_MINUTES = 15;

export function TasksTab({ ticketId }: { ticketId: string }) {
  const [title, setTitle] = useState("");
  const tasks = useQuery(ticketQueries.tasks(ticketId));
  const add = useApiMutation({
    mutationFn: () => ticketApi.addTasks(ticketId, [title]),
    onSuccess: () => setTitle(""),
  });
  const toggle = useApiMutation({ mutationFn: ticketApi.toggleTask });
  const doneCount = tasks.data?.filter((task) => task.done).length ?? 0;

  return (
    <Panel
      title="Công việc con"
      actions={
        Boolean(tasks.data?.length) && (
          <Text size="sm" c="dimmed">
            Xong {doneCount}/{tasks.data?.length}
          </Text>
        )
      }
    >
      <Stack gap="md">
        <QueryView
          query={tasks}
          isEmpty={(items) => items.length === 0}
          empty={
            <EmptyState
              title="Chưa có công việc con"
              description="Chia nhỏ việc xử lý, hoặc để Copilot tạo từ cách xử lý đề xuất."
            />
          }
        >
          {(items) => (
            <Stack gap="sm">
              {items.map((task) => (
                <Checkbox
                  key={task.id}
                  label={task.title}
                  checked={task.done}
                  disabled={toggle.isPending && toggle.variables?.id === task.id}
                  onChange={() => toggle.mutate(task)}
                />
              ))}
            </Stack>
          )}
        </QueryView>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            add.mutate();
          }}
        >
          <Group gap="xs" align="flex-end">
            <TextInput
              flex={1}
              label="Thêm công việc"
              value={title}
              onChange={(event) => setTitle(event.currentTarget.value)}
            />
            <Button
              type="submit"
              variant="default"
              leftSection={<IconPlus size={15} />}
              loading={add.isPending}
              disabled={!title.trim()}
            >
              Thêm
            </Button>
          </Group>
        </form>
      </Stack>
    </Panel>
  );
}

export function WorklogTab({ ticketId }: { ticketId: string }) {
  const [minutes, setMinutes] = useState<number | string>(DEFAULT_MINUTES);
  const [note, setNote] = useState("");
  const worklogs = useQuery(ticketQueries.worklogs(ticketId));
  const add = useApiMutation({
    mutationFn: () => ticketApi.addWorklog(ticketId, { minutes: Number(minutes), note }),
    successMessage: "Đã ghi worklog",
    onSuccess: () => setNote(""),
  });
  const total = worklogs.data?.reduce((sum, item) => sum + item.minutes, 0) ?? 0;

  return (
    <Panel
      title="Worklog"
      actions={
        total > 0 && (
          <Text size="sm" c="dimmed">
            Tổng {formatSpan(total * MINUTE_MS)}
          </Text>
        )
      }
    >
      <Stack gap="md">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            add.mutate();
          }}
        >
          <Group gap="xs" align="flex-end">
            <NumberInput
              w={110}
              label="Số phút"
              min={1}
              max={1440}
              value={minutes}
              onChange={setMinutes}
            />
            <TextInput
              flex="1 1 220px"
              label="Đã làm gì"
              value={note}
              onChange={(event) => setNote(event.currentTarget.value)}
            />
            <Button
              type="submit"
              loading={add.isPending}
              disabled={!note.trim() || !(Number(minutes) > 0)}
            >
              Ghi worklog
            </Button>
          </Group>
        </form>
        <QueryView
          query={worklogs}
          isEmpty={(items) => items.length === 0}
          empty={<EmptyState title="Chưa ghi nhận thời gian xử lý" />}
        >
          {(items) => (
            <ul className={classes.timeline}>
              {items.map(({ id, technicianName, minutes: spent, note: work, createdAt }) => (
                <li key={id} className={classes.event}>
                  <IconUser size={15} aria-hidden="true" />
                  <span>
                    {technicianName}, {formatSpan(spent * MINUTE_MS)}
                  </span>
                  <time className={classes.time} dateTime={createdAt}>
                    {formatDateTime(createdAt)}
                  </time>
                  <span className={classes.eventDetail}>{work}</span>
                </li>
              ))}
            </ul>
          )}
        </QueryView>
      </Stack>
    </Panel>
  );
}

export function HistoryTab({ ticketId }: { ticketId: string }) {
  const history = useQuery(ticketQueries.history(ticketId));
  return (
    <Panel title="Lịch sử hoạt động">
      <QueryView
        query={history}
        isEmpty={(items) => items.length === 0}
        empty={<EmptyState title="Chưa có hoạt động" />}
      >
        {(items) => (
          <ol className={classes.timeline}>
            {items.map(({ id, actor, action, detail, createdAt }) => {
              const ActorIcon = ACTOR_ICONS[actor.type];
              return (
                <li key={id} className={classes.event}>
                  <ActorIcon size={15} aria-hidden="true" />
                  <span>
                    <strong>{actor.name}</strong> {action.toLowerCase()}
                  </span>
                  <time className={classes.time} dateTime={createdAt}>
                    {formatDateTime(createdAt)}
                  </time>
                  {detail && <span className={classes.eventDetail}>{detail}</span>}
                </li>
              );
            })}
          </ol>
        )}
      </QueryView>
    </Panel>
  );
}
