import { useQuery } from "@tanstack/react-query";

import type { IssueApproval, TicketIssue } from "@/types/automation";

import { ticketQueries } from "../../queries/ticketQueries";
import { Facts } from "./Section";

import classes from "./Automation.module.css";

interface PendingApprovalProps {
  issue: TicketIssue;
  approval: IssueApproval;
}

/** What the agent wants to do and why it asks. The planned action comes from its last analysis run. */
export function PendingApproval({ issue, approval }: PendingApprovalProps) {
  const runs = useQuery(ticketQueries.agentRuns(issue.ticketId));
  // The API lists the newest run first.
  const analysis = runs.data?.find(
    (run) => run.issueId === issue.id && run.purpose === "analysis" && run.output,
  );
  return (
    <div className={classes.approval}>
      <p className={classes.text}>
        <strong>Chờ bạn quyết định.</strong> {approval.reason}{" "}
        <span className={classes.hint}>{approval.id}</span>
      </p>
      {analysis?.output && (
        <>
          <p className={classes.text}>{analysis.output.summary}</p>
          <Facts items={analysis.output.findings.map(({ label, value }) => [label, value])} />
        </>
      )}
    </div>
  );
}
