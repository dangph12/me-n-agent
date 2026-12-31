import { TextInput } from "@mantine/core";
import { IconSearch } from "@tabler/icons-react";
import { useState } from "react";

import { normalizeText } from "@/lib/format";
import { NODE_CATEGORY_LABELS, NODE_DEFINITIONS, NODE_KINDS } from "@/lib/workflowRules";
import type { NodeCategory, NodeKind } from "@/types/workflow";

import { NODE_DRAG_TYPE } from "./canvasSettings";
import { CATEGORY_ICONS } from "./nodeIcons";

import classes from "./Designer.module.css";

export function NodeLibrary({ onAdd }: { onAdd: (kind: NodeKind) => void }) {
  const [text, setText] = useState("");
  const needle = normalizeText(text);
  const matches = NODE_KINDS.filter((kind) =>
    normalizeText(NODE_DEFINITIONS[kind].label).includes(needle),
  );
  return (
    <div className={classes.library}>
      <TextInput
        size="xs"
        aria-label="Tìm node"
        placeholder="Tìm node"
        leftSection={<IconSearch size={14} />}
        value={text}
        onChange={(event) => setText(event.currentTarget.value)}
      />
      <p className={classes.hint}>Kéo vào sơ đồ, hoặc bấm để thêm.</p>
      {matches.length === 0 && <p className={classes.hint}>Không có node phù hợp.</p>}
      {(Object.keys(NODE_CATEGORY_LABELS) as NodeCategory[]).map((category) => {
        const kinds = matches.filter((kind) => NODE_DEFINITIONS[kind].category === category);
        if (kinds.length === 0) return null;
        const CategoryIcon = CATEGORY_ICONS[category];
        return (
          <section key={category}>
            <h3 className={classes.libraryHeading}>{NODE_CATEGORY_LABELS[category]}</h3>
            <div className={classes.libraryItems}>
              {kinds.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  draggable
                  className={classes.libraryItem}
                  onDragStart={(event) => {
                    event.dataTransfer.setData(NODE_DRAG_TYPE, kind);
                    event.dataTransfer.effectAllowed = "copy";
                  }}
                  onClick={() => onAdd(kind)}
                >
                  <CategoryIcon size={15} stroke={1.8} aria-hidden="true" />
                  {NODE_DEFINITIONS[kind].label}
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
