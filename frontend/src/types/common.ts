export interface EntityRef {
  id: string;
  name: string;
}

export interface Paginated<Item> {
  items: Item[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Requester extends EntityRef {
  email: string;
  department: string;
  dealerCode: string;
  businessUnitId: string;
}

export interface Technician extends EntityRef {
  email: string;
  groupId: string;
  level: "L1" | "L2" | "L3";
  onShift: boolean;
  maxOpenTickets: number;
  department: string;
  workingHours: string;
  availability: TechnicianAvailability;
  /** Only urgent notifications pop up; the rest wait in the list. */
  isDoNotDisturb: boolean;
  /** Skill name to proficiency, 1 to 5. */
  skills: Record<string, number>;
  /** Categories this person may work on. */
  permissionScope: string[];
}

export type TechnicianAvailability = "available" | "busy" | "on_leave" | "offline";

export interface TechnicianWithLoad extends Technician {
  openTickets: number;
}

export interface AssignmentGroup extends EntityRef {
  description: string;
  leadId: string;
}

export type BusinessUnit = EntityRef;

export interface Category extends EntityRef {
  subcategories: string[];
  defaultGroupId: string;
}

export interface KnowledgeArticle {
  id: string;
  title: string;
  categoryId: string;
  audience: "end_user" | "internal";
  status: "draft" | "published";
  content: string;
  updatedAt: string;
  /** Ticket the article was drafted from, when an agent wrote it. */
  sourceTicketId: string | null;
}

export type NotificationKind = "ticket" | "sla" | "agent" | "approval" | "workflow" | "handoff";

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  ticketId: string | null;
  runId: string | null;
  workflowId: string | null;
  /** Technician it is meant for; null shows it to everyone. */
  recipientId: string | null;
  isUrgent: boolean;
}

export type ActorType = "human" | "agent" | "system";

export interface Actor {
  type: ActorType;
  id: string;
  name: string;
}
