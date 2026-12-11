import type { ApplicationStatus } from "../schemas/career-schema.js";

// ─── Pipeline Tool Argument Types ─────────────────────────────────────────────

export type PipelineAddArgs = {
  action: "add";
  company: string;
  role: string;
  /** Raw caller input — `parseStatus` in pipeline.ts is the gate, not the type. */
  status?: string;
  postingUrl?: string;
  postingText?: string;
  source?: string;
  referral?: string;
  priority?: "high" | "medium" | "low";
  excitement?: number;
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  /**
   * YYYY-MM-DD the user applied (or found the role, for `discovered`). Defaults to
   * today only for `applied` and `discovered`; for a later stage it stays unset
   * rather than inventing a date.
   */
  dateApplied?: string;
  /** Add even when the same company and role are already tracked. */
  allowDuplicate?: boolean;
};

export type PipelineUpdateArgs = {
  action: "update";
  id: string;
  /** Raw caller input — `parseStatus` in pipeline.ts is the gate, not the type. */
  status?: string;
  notes?: string;
  followUpDue?: string;
  priority?: "high" | "medium" | "low";
  contactName?: string;
  contactTitle?: string;
  contactEmail?: string;
  /** Several people at once; merged by name with anyone already on the application. */
  contacts?: Array<{ name: string; title?: string; email?: string }>;
  /** YYYY-MM-DD the user applied, to fill in or correct the date on record. */
  dateApplied?: string;
  interviewType?: "phone_screen" | "behavioral" | "technical" | "panel" | "final" | "offer_call" | "other";
  interviewDate?: string;
  interviewers?: string[];
  roundOutcome?: string;
  offerBaseSalary?: number;
  offerBonus?: number;
  offerEquity?: string;
  offerCurrency?: string;
  offerStartDate?: string;
  offerExpiresDate?: string;
  offerNotes?: string;
  tailoredResumeVersion?: string;
};

export type PipelineGetArgs = { action: "get"; id: string };

export type PipelineListArgs = {
  action: "list";
  filterStatus?: ApplicationStatus;
  filterPriority?: "high" | "medium" | "low";
  sortBy?: "date" | "status" | "priority" | "company" | "excitement";
  limit?: number;
};

export type PipelineStatsArgs = { action: "stats" };
export type PipelineNextActionsArgs = { action: "next_actions" };
export type PipelineCalendarArgs = { action: "calendar" };

export type PipelineArgs =
  | PipelineAddArgs
  | PipelineUpdateArgs
  | PipelineGetArgs
  | PipelineListArgs
  | PipelineStatsArgs
  | PipelineNextActionsArgs
  | PipelineCalendarArgs;

// ─── Tool Response ────────────────────────────────────────────────────────────

export type ToolResponse = {
  isError?: boolean;
  content: Array<{ type: "text"; text: string }>;
  /** The same answer as data, for tools that declare an outputSchema (MCP 2025-06-18). */
  structuredContent?: Record<string, unknown>;
};
