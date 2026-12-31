import { Button, Skeleton, Stack, Text } from "@mantine/core";
import { IconAlertTriangle, IconInbox, IconRefresh } from "@tabler/icons-react";
import type { ReactNode } from "react";

import classes from "./Page.module.css";

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className={classes.state}>
      <IconInbox size={28} stroke={1.5} className={classes.stateIcon} aria-hidden="true" />
      <div>
        <Text fw={600} size="sm">
          {title}
        </Text>
        {description && (
          <Text size="sm" c="dimmed" maw={420} mt={2}>
            {description}
          </Text>
        )}
      </div>
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className={classes.state} role="alert">
      <IconAlertTriangle size={28} stroke={1.5} color="var(--destructive)" aria-hidden="true" />
      <div>
        <Text fw={600} size="sm">
          Không tải được dữ liệu
        </Text>
        <Text size="sm" c="dimmed" maw={420} mt={2}>
          {error.message}
        </Text>
      </div>
      <Button size="xs" variant="default" leftSection={<IconRefresh size={14} />} onClick={onRetry}>
        Thử lại
      </Button>
    </div>
  );
}

export function RowsSkeleton({ rows = 6, height = 28 }: { rows?: number; height?: number }) {
  return (
    <Stack gap={12} p={16} aria-busy="true" aria-label="Đang tải dữ liệu">
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} height={height} radius="sm" />
      ))}
    </Stack>
  );
}

interface QueryLike<Data> {
  data: Data | undefined;
  error: Error | null;
  refetch: () => unknown;
}

interface QueryViewProps<Data> {
  query: QueryLike<Data>;
  loading?: ReactNode;
  isEmpty?: (data: Data) => boolean;
  empty?: ReactNode;
  children: (data: Data) => ReactNode;
}

/** Picks between loading, error, empty and content, so every list handles all four the same way. */
export function QueryView<Data>({
  query,
  loading = <RowsSkeleton />,
  isEmpty,
  empty,
  children,
}: QueryViewProps<Data>) {
  if (query.data === undefined) {
    if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
    return loading;
  }
  if (isEmpty?.(query.data)) return empty;
  return children(query.data);
}
