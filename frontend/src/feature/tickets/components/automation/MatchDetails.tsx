import type { TechnicianMatch } from "@/types/automation";

import { Section } from "./Section";

import detailClasses from "../detail/TicketDetail.module.css";
import classes from "./Automation.module.css";

interface MatchDetailsProps {
  match: TechnicianMatch;
  heading?: "h3" | "h4";
}

/** Explains why the technician was picked and why others were not. */
export function MatchDetails({ match, heading }: MatchDetailsProps) {
  const { best, explanation, others, excluded } = match;
  return (
    <Section
      heading={heading}
      title={best ? "Vì sao chọn kỹ thuật viên này" : "Vì sao chưa có người nhận"}
    >
      <p className={classes.text}>
        {best && <strong>{best.name}: </strong>}
        {explanation}
      </p>
      {others.length > 0 && (
        <p className={classes.text}>
          Lựa chọn khác: {others.map(({ name, score }) => `${name} (${score}/100)`).join(", ")}
        </p>
      )}
      {excluded.length > 0 && (
        <>
          <p className={classes.text}>Không được chọn:</p>
          <ul className={detailClasses.list}>
            {excluded.map(({ name, reason }) => (
              <li key={name}>
                {name}: {reason}
              </li>
            ))}
          </ul>
        </>
      )}
    </Section>
  );
}
