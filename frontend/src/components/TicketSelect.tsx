import { Select, type SelectProps } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { api } from "@/lib/apiClient";
import type { Paginated } from "@/types/common";
import type { Ticket } from "@/types/ticket";

const DEBOUNCE_MS = 250;
const OPTION_COUNT = 20;

interface TicketSelectProps extends Pick<SelectProps, "label" | "description" | "withAsterisk"> {
  value: string | null;
  onChange: (ticketId: string | null) => void;
  excludedIds?: string[];
}

/** Select that searches tickets on the server by id, title or requester. */
export function TicketSelect({ value, onChange, excludedIds = [], ...props }: TicketSelectProps) {
  const [text, setText] = useState("");
  const [debounced] = useDebouncedValue(text, DEBOUNCE_MS);
  // Picking an option writes "TK-1 · title" into the box; only the id is searchable then.
  const [term] = debounced.split(" · ");
  const params = { q: term, pageSize: OPTION_COUNT };
  const tickets = useQuery({
    queryKey: ["tickets", "options", params],
    queryFn: ({ signal }) => api.get<Paginated<Ticket>>("tickets", params, signal),
    placeholderData: keepPreviousData,
  });
  const options = (tickets.data?.items ?? [])
    .filter((ticket) => !excludedIds.includes(ticket.id))
    .map(({ id, title }) => ({ value: id, label: `${id} · ${title}` }));

  return (
    <Select
      {...props}
      searchable
      clearable
      placeholder="Tìm theo mã, tiêu đề hoặc người yêu cầu"
      nothingFoundMessage={tickets.isFetching ? "Đang tìm" : "Không có ticket phù hợp"}
      data={options}
      filter={({ options: found }) => found}
      value={value}
      onChange={onChange}
      searchValue={text}
      onSearchChange={setText}
    />
  );
}
