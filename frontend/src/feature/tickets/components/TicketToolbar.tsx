import {
  Button,
  Checkbox,
  CloseButton,
  Popover,
  SegmentedControl,
  Stack,
  TextInput,
} from "@mantine/core";
import { useDebouncedCallback } from "@mantine/hooks";
import { IconColumns3, IconFilter, IconSearch } from "@tabler/icons-react";
import { useState } from "react";

import type { TicketView } from "../utils/ticketSearch";
import { DEFAULT_COLUMN_KEYS, TICKET_COLUMNS } from "./ticketColumns";

import classes from "./TicketList.module.css";

const SEARCH_DEBOUNCE_MS = 300;

const VIEW_OPTIONS: { value: TicketView; label: string }[] = [
  { value: "table", label: "Bảng" },
  { value: "card", label: "Thẻ" },
  { value: "kanban", label: "Kanban" },
];

interface TicketToolbarProps {
  text: string;
  onSearch: (text: string | undefined) => void;
  filterCount: number;
  isFilterOpen: boolean;
  onToggleFilters: () => void;
  onReset: () => void;
  view: TicketView;
  onViewChange: (view: TicketView) => void;
  columnKeys: string[];
  onColumnsChange: (keys: string[]) => void;
}

export function TicketToolbar(props: TicketToolbarProps) {
  const [text, setText] = useState(props.text);
  const [syncedText, setSyncedText] = useState(props.text);
  const search = useDebouncedCallback(
    (value: string) => props.onSearch(value.trim() || undefined),
    SEARCH_DEBOUNCE_MS,
  );
  // The URL can change without typing, for example through a metric or the back button.
  if (props.text !== syncedText) {
    setSyncedText(props.text);
    if (props.text !== text.trim()) setText(props.text);
  }

  const change = (value: string) => {
    setText(value);
    search(value);
  };

  return (
    <div className={classes.toolbar}>
      <TextInput
        className={classes.search}
        size="sm"
        aria-label="Tìm trong danh sách ticket"
        placeholder="Mã, tiêu đề hoặc người yêu cầu"
        leftSection={<IconSearch size={15} />}
        rightSection={
          text && <CloseButton size="sm" aria-label="Xóa từ khóa" onClick={() => change("")} />
        }
        value={text}
        onChange={(event) => change(event.currentTarget.value)}
      />
      <Button
        size="sm"
        variant="default"
        leftSection={<IconFilter size={15} />}
        aria-expanded={props.isFilterOpen}
        onClick={props.onToggleFilters}
      >
        Bộ lọc{props.filterCount > 0 ? ` (${props.filterCount})` : ""}
      </Button>
      {props.filterCount > 0 && (
        <Button size="sm" variant="subtle" onClick={props.onReset}>
          Xóa lọc
        </Button>
      )}
      <span className={classes.spacer} />
      {props.view === "table" && (
        <Popover position="bottom-end" width={220} trapFocus>
          <Popover.Target>
            <Button size="sm" variant="default" leftSection={<IconColumns3 size={15} />}>
              Cột
            </Button>
          </Popover.Target>
          <Popover.Dropdown>
            <Checkbox.Group value={props.columnKeys} onChange={props.onColumnsChange}>
              <Stack gap={8} className={classes.columnList}>
                {TICKET_COLUMNS.map((column) => (
                  <Checkbox
                    key={column.key}
                    size="xs"
                    value={column.key}
                    label={column.label}
                    disabled={column.key === "title"}
                  />
                ))}
              </Stack>
            </Checkbox.Group>
            <Button
              fullWidth
              mt="sm"
              size="xs"
              variant="default"
              onClick={() => props.onColumnsChange(DEFAULT_COLUMN_KEYS)}
            >
              Về mặc định
            </Button>
          </Popover.Dropdown>
        </Popover>
      )}
      <SegmentedControl
        size="xs"
        aria-label="Kiểu hiển thị"
        data={VIEW_OPTIONS}
        value={props.view}
        onChange={(value) => props.onViewChange(value as TicketView)}
      />
    </div>
  );
}
