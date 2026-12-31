import { Text } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";

import { QueryView, RowsSkeleton } from "@/components/QueryView";
import { formatDateTime } from "@/lib/format";
import { referenceQueries } from "@/lib/referenceQueries";

export function ArticleView({ articleId }: { articleId: string }) {
  const article = useQuery(referenceQueries.article(articleId));
  return (
    <QueryView query={article} loading={<RowsSkeleton rows={4} height={16} />}>
      {(data) => (
        <>
          <Text fw={600}>{data.title}</Text>
          <Text size="xs" c="dimmed" mb="md">
            {data.audience === "internal" ? "Nội bộ IT" : "Dành cho người dùng"}, cập nhật{" "}
            {formatDateTime(data.updatedAt)}
          </Text>
          <Text size="sm" lh={1.6} style={{ whiteSpace: "pre-line" }}>
            {data.content}
          </Text>
        </>
      )}
    </QueryView>
  );
}
