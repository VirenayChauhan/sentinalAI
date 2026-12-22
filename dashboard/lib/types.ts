export type WarEvent = {
  id: number;
  type: string;
  [key: string]: any;
};

export type SimResult = {
  run_id: string | null;
  duration_s: number | null;
  winner: "red" | "blue" | "draw";
  breach: boolean;
  remediated: boolean;
  flag: string | null;
  breach_at_s: number | null;
  remediated_in_s: number | null;
  summary: string;
  sandbox_mode: string;
  llm_mode: string;
  hard_mode: boolean;
  scenario: "sqli" | "idor" | string;
  detected_s: number | null;
  patch_applied: boolean;
  tests_passed: boolean;
  replay_blocked: boolean;
  patch_source: string | null;
};

export type SimStatus = "idle" | "running" | "secured" | "compromised" | "timeout" | "error";

export type SimState = {
  status: SimStatus;
  run_id: string | null;
  sandbox_mode: string;
  llm_mode: string;
  hard_mode: boolean;
  scenario: string;
  runs_last_24h: number | null;
  run_limit: number | null;
  result: SimResult | null;
};
