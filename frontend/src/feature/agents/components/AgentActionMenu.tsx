import { ActionIcon, Menu } from "@mantine/core";
import {
  IconArchive,
  IconCopy,
  IconDots,
  IconFlask,
  IconHistory,
  IconPlayerPause,
  IconPlayerPlay,
  IconSettings,
  IconTrash,
  IconVersions,
} from "@tabler/icons-react";
import { Link, useNavigate } from "@tanstack/react-router";

import type { Agent } from "@/types/agent";

import { useAgentActions } from "../hooks/useAgentActions";
import { openRunAgentDialog } from "./openRunAgentDialog";

const ICON_SIZE = 16;

export function AgentActionMenu({ agent }: { agent: Agent }) {
  const actions = useAgentActions();
  const navigate = useNavigate();
  const params = { agentId: agent.id };

  return (
    <Menu position="bottom-end" width={220}>
      <Menu.Target>
        <ActionIcon variant="subtle" aria-label={`Thao tác với ${agent.name}`}>
          <IconDots size={ICON_SIZE} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item
          renderRoot={(props) => (
            <Link to="/agents/$agentId" params={params} search={{ tab: "config" }} {...props} />
          )}
          leftSection={<IconSettings size={ICON_SIZE} />}
        >
          Chỉnh cấu hình
        </Menu.Item>
        <Menu.Item
          renderRoot={(props) => (
            <Link to="/agents/$agentId" params={params} search={{ tab: "runs" }} {...props} />
          )}
          leftSection={<IconHistory size={ICON_SIZE} />}
        >
          Lịch sử thực thi
        </Menu.Item>
        <Menu.Item
          renderRoot={(props) => (
            <Link to="/agents/$agentId" params={params} search={{ tab: "versions" }} {...props} />
          )}
          leftSection={<IconVersions size={ICON_SIZE} />}
        >
          Phiên bản
        </Menu.Item>
        <Menu.Item
          leftSection={<IconFlask size={ICON_SIZE} />}
          onClick={() =>
            openRunAgentDialog({
              agentId: agent.id,
              isTest: true,
              onStarted: (run) =>
                void navigate({
                  to: "/agents/$agentId",
                  params,
                  search: { tab: "runs", runId: run.id },
                }),
            })
          }
        >
          Chạy thử
        </Menu.Item>
        <Menu.Divider />
        {agent.status === "active" ? (
          <Menu.Item
            leftSection={<IconPlayerPause size={ICON_SIZE} />}
            onClick={() => actions.pause(agent)}
          >
            Tạm dừng
          </Menu.Item>
        ) : (
          <Menu.Item
            leftSection={<IconPlayerPlay size={ICON_SIZE} />}
            onClick={() => actions.activate(agent)}
          >
            Bật hoạt động
          </Menu.Item>
        )}
        <Menu.Item
          leftSection={<IconCopy size={ICON_SIZE} />}
          onClick={() => actions.duplicate(agent)}
        >
          Nhân bản
        </Menu.Item>
        {agent.status !== "archived" && (
          <Menu.Item
            leftSection={<IconArchive size={ICON_SIZE} />}
            onClick={() => actions.archive(agent)}
          >
            Lưu trữ
          </Menu.Item>
        )}
        <Menu.Divider />
        <Menu.Item
          color="red"
          leftSection={<IconTrash size={ICON_SIZE} />}
          onClick={() => actions.remove(agent)}
        >
          Xóa
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
