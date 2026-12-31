import { Autocomplete, Kbd, Loader } from "@mantine/core";
import { useDebouncedValue, useHotkeys } from "@mantine/hooks";
import { IconSearch } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";

import { openArticle } from "@/components/openArticle";
import type { SearchResults } from "@/types/statistics";

import { shellQueries } from "../queries/shellQueries";

const DEBOUNCE_MS = 250;
const ID_SEPARATOR = " · ";

function toGroups(results: SearchResults | undefined) {
  if (!results) return [];
  const groups = [
    {
      group: "Ticket",
      items: results.tickets.map(({ id, title }) => `${id}${ID_SEPARATOR}${title}`),
    },
    { group: "Agent", items: results.agents.map(({ id, name }) => `${id}${ID_SEPARATOR}${name}`) },
    {
      group: "Bài hướng dẫn",
      items: results.articles.map(({ id, title }) => `${id}${ID_SEPARATOR}${title}`),
    },
  ];
  return groups.filter(({ items }) => items.length > 0);
}

export function GlobalSearch({ onSelect }: { onSelect?: () => void }) {
  const [text, setText] = useState("");
  const [debounced] = useDebouncedValue(text.trim(), DEBOUNCE_MS);
  const results = useQuery(shellQueries.search(debounced));
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  useHotkeys([["mod+K", () => input.current?.focus()]]);

  const open = (option: string) => {
    const [id] = option.split(ID_SEPARATOR);
    input.current?.blur();
    onSelect?.();
    if (id.startsWith("KB-")) openArticle(id);
    else if (id.startsWith("AG-")) {
      void navigate({ to: "/agents/$agentId", params: { agentId: id } });
    } else void navigate({ to: "/tickets/$ticketId", params: { ticketId: id } });
  };

  return (
    <Autocomplete
      ref={input}
      w="100%"
      size="sm"
      aria-label="Tìm trong toàn hệ thống"
      placeholder="Tìm ticket, VIN, mã lỗi, Agent"
      leftSection={<IconSearch size={16} />}
      rightSection={results.isFetching ? <Loader size={14} /> : <Kbd size="sm">Ctrl K</Kbd>}
      rightSectionWidth={70}
      rightSectionPointerEvents="none"
      value={text}
      // Picking an option writes its label into the box; the page is already opening, so clear it.
      onChange={(value) => setText(value.includes(ID_SEPARATOR) ? "" : value)}
      onOptionSubmit={open}
      data={toGroups(results.data)}
      // The API has already matched the text, including without Vietnamese marks.
      filter={({ options }) => options}
      maxDropdownHeight={420}
      comboboxProps={{ width: 420, position: "bottom-end", withinPortal: true }}
    />
  );
}
