export type WarEvent = {
  id: number;
  type: string;
  [key: string]: any;
};

export type SimResult = {
  winner: "red" | "blue" | "draw";
  breach: boolean;
  remediated: boolean;
  flag: string | null;
  breach_at_s: number | null;
  remediated_in_s: number | null;
  summary: string;
  sandbox_mode: string;
  llm_mode: string;
};

export type SimStatus = "idle" | "running" | "secured" | "compromised" | "timeout" | "error";

export type SimState = {
  status: SimStatus;
  sandbox_mode: string;
  llm_mode: string;
  result: SimResult | null;
};
