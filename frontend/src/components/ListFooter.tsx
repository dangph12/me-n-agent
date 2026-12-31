import { Group, Pagination, Select, Text } from "@mantine/core";

const PAGE_SIZES = ["10", "20", "50", "100"];

interface ListFooterProps {
  total: number;
  page: number;
  pageSize: number;
  onChange: (next: { page: number; pageSize: number }) => void;
}

export function ListFooter({ total, page, pageSize, onChange }: ListFooterProps) {
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);
  return (
    <Group justify="space-between" gap="sm" px={16} py={10}>
      <Group gap="xs">
        <Text size="sm" c="dimmed" style={{ fontVariantNumeric: "tabular-nums" }}>
          {first}–{last} trong {total}
        </Text>
        <Select
          size="xs"
          w={104}
          aria-label="Số dòng mỗi trang"
          data={PAGE_SIZES.map((value) => ({ value, label: `${value} dòng` }))}
          value={String(pageSize)}
          allowDeselect={false}
          onChange={(value) => onChange({ page: 1, pageSize: Number(value) })}
        />
      </Group>
      <Pagination
        size="sm"
        total={Math.ceil(total / pageSize)}
        value={page}
        siblings={1}
        onChange={(next) => onChange({ page: next, pageSize })}
        getControlProps={(control) => ({
          "aria-label": {
            first: "Trang đầu",
            previous: "Trang trước",
            next: "Trang sau",
            last: "Trang cuối",
          }[control],
        })}
      />
    </Group>
  );
}
