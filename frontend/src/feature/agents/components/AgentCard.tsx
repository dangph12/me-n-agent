import { Link } from "@tanstack/react-router";

import { AgentIcon, AgentStatusBadge, ExecutionModeBadge } from "@/components/AgentBadges";
import { AGENT_TYPE_LABELS, TRIGGER_LABELS } from "@/lib/agentCatalog";
import { formatDuration, formatPercent, formatRelative } from "@/lib/format";
import type { Agent } from "@/types/agent";

import { AgentActionMenu } from "./AgentActionMenu";

import classes from "./AgentList.module.css";

export function AgentCard({ agent }: { agent: Agent }) {
  const { stats, config } = agent;
  return (
    <article className={classes.card}>
      <div className={classes.cardHeader}>
        <AgentIcon type={agent.type} />
        <div className={classes.cardHeading}>
          <h3 className={classes.name}>
            <Link to="/agents/$agentId" params={{ agentId: agent.id }}>
              {agent.name}
            </Link>
          </h3>
          <span className={classes.sub}>
            {agent.id}, {AGENT_TYPE_LABELS[agent.type].toLowerCase()}, v{agent.version}
          </span>
        </div>
        <AgentActionMenu agent={agent} />
      </div>
      <p className={classes.description}>{agent.description}</p>
      <div className={classes.badges}>
        <AgentStatusBadge status={agent.status} />
        <ExecutionModeBadge mode={agent.executionMode} />
      </div>
      <dl className={classes.stats}>
        <div>
          <dt>Ticket đã xử lý</dt>
          <dd>{stats.ticketsHandled}</dd>
        </div>
        <div>
          <dt>Thành công</dt>
          <dd>{formatPercent(stats.successRate)}</dd>
        </div>
        <div>
          <dt>Trung bình</dt>
          <dd>{formatDuration(stats.averageDurationMs)}</dd>
        </div>
      </dl>
      <div className={classes.cardFooter}>
        <span>
          {config.model}, {config.allowedTools.length} công cụ
        </span>
        <span title={`Kích hoạt: ${TRIGGER_LABELS[config.trigger]}`}>
          Chạy {formatRelative(stats.lastRunAt).toLowerCase()}
        </span>
      </div>
    </article>
  );
}
