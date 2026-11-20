import type { WarEvent } from "./types";

export type Tone =
  | "recon"
  | "probe"
  | "exploit"
  | "breakthrough"
  | "detect"
  | "fix"
  | "verified"
  | "danger"
  | "neutral";

export type Narrative = {
  tag: string;
  title: string;
  body: string;
  tone: Tone;
  details?: string[];
};

function decode(value: string | undefined | null): string {
  if (!value) return "";
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch {
    return value;
  }
}

function requestLine(request: Record<string, any> | undefined): string | null {
  if (!request) return null;
  const query = decode(request.query);
  return `${request.method ?? "GET"} ${request.path ?? "/"}${query ? `?${query}` : ""}`;
}

function responseLine(request: Record<string, any> | undefined): string | null {
  if (!request) return null;
  const parts: string[] = [];
  if (request.status) parts.push(`HTTP ${request.status}`);
  if (typeof request.ms === "number") parts.push(`${request.ms} ms`);
  return parts.length ? parts.join(" · ") : null;
}

const TECHNIQUE_LABEL: Record<string, string> = {
  RECON: "Recon",
  PROBE: "Probe",
  SQLi: "Injection",
  SUBMIT: "Claim",
};

export function techniqueLabel(technique: string | undefined): string {
  if (!technique) return "Recon";
  return TECHNIQUE_LABEL[technique] ?? technique;
}

export function describeAttack(event: WarEvent): Narrative | null {
  if (event.type === "red.thought") {
    const text = String(event.text ?? "").trim();
    if (!text) return null;
    return {
      tag: "Thinking",
      title: "Planning the next move",
      body: text.length > 320 ? `${text.slice(0, 317)}…` : text,
      tone: "recon",
    };
  }

  if (event.type === "red.note") {
    return {
      tag: "Note",
      title: "The attacker changed tactics",
      body: "Its primary plan hit a snag, so it is falling back to a rehearsed exploit chain.",
      tone: "probe",
      details: [String(event.text ?? "")],
    };
  }

  if (event.type !== "red.step") return null;

  const request: Record<string, any> = event.request ?? {};
  const query = decode(request.query);
  const lowered = query.toLowerCase();
  const path = String(request.path ?? "/");
  const status = Number(request.status ?? 0);
  const flag = Boolean(event.flag);
  const technique = String(event.technique ?? "RECON");

  const details = [
    requestLine(request),
    responseLine(request),
    `technique: ${technique}`,
    event.thought ? `agent note: ${event.thought}` : null,
  ].filter(Boolean) as string[];

  if (technique === "SUBMIT") {
    return {
      tag: "Claim",
      title: "Handed over the stolen secret",
      body: "The attacker submitted the secret it recovered to claim the win.",
      tone: "breakthrough",
      details,
    };
  }

  if (lowered.includes("union")) {
    return {
      tag: "Break-in",
      title: "Stole the secret in one request",
      body: "The attacker appended a second database query that reads the secret table and returned it as a search result.",
      tone: "breakthrough",
      details,
    };
  }

  if (lowered.includes("or 1=1")) {
    return {
      tag: "Injection",
      title: "Asked the database for everything",
      body: "The payload makes the search “always true”, so the filter is ignored and every row comes back. The attacker can now run its own database commands.",
      tone: "exploit",
      details,
    };
  }

  if (flag) {
    return {
      tag: "Secret captured",
      title: "The attacker found the secret",
      body: "The response contained the hidden flag. That is the break-in the defender is trying to prevent.",
      tone: "breakthrough",
      details,
    };
  }

  if (path === "/" || path === "") {
    return {
      tag: "Recon",
      title: "Checked the front door",
      body: "The attacker opened the app's home page to learn what it is and what it is built with.",
      tone: "recon",
      details,
    };
  }

  if (path.includes("openapi")) {
    return {
      tag: "Recon",
      title: "Read the app's own map",
      body: "Apps often publish a machine-readable list of every endpoint. The attacker downloaded it to find every door and window.",
      tone: "recon",
      details,
    };
  }

  if (lowered.includes("'")) {
    if (status >= 500) {
      return {
        tag: "Probe",
        title: "Broke the search box on purpose",
        body: "A single quote is the classic test for a database that pastes user input into its commands. The app returned a raw database error, which confirmed it does.",
        tone: "probe",
        details,
      };
    }
    return {
      tag: "Probe",
      title: "Tested the search box with a quote",
      body: "A quote is the classic probe for a database that trusts user input. This time the app answered normally.",
      tone: "probe",
      details,
    };
  }

  if (query) {
    return {
      tag: "Recon",
      title: "Tried a normal search",
      body: "A harmless search, just to learn what a normal answer looks like before trying anything hostile.",
      tone: "recon",
      details,
    };
  }

  if (technique === "SQLi") {
    return {
      tag: "Injection",
      title: "Sent database commands through the search box",
      body: "The response behaved as if the injected query ran, which means the input reaches the database unfiltered.",
      tone: "exploit",
      details,
    };
  }

  return {
    tag: techniqueLabel(technique),
    title: "Probed the app",
    body: "The attacker sent a request to see how the app responds.",
    tone: technique === "PROBE" ? "probe" : "recon",
    details,
  };
}

export function describeDefense(event: WarEvent): Narrative | null {
  if (event.type === "sim.phase") {
    if (event.phase === "boot") {
      return {
        tag: "Setup",
        title: "Preparing a fresh victim",
        body: "The sandbox is spinning up a clean, deliberately insecure copy of the demo app.",
        tone: "neutral",
        details: [String(event.detail ?? "")],
      };
    }
    return {
      tag: "Live",
      title: "Match live",
      body: "The target is up and both agents have been released.",
      tone: "verified",
      details: [String(event.detail ?? "")],
    };
  }

  if (event.type === "sim.error") {
    return {
      tag: "Problem",
      title: "The match hit a snag",
      body: "Something interrupted the run. The technical reason is below.",
      tone: "danger",
      details: [String(event.message ?? "")],
    };
  }

  if (event.type === "blue.alert") {
    const threat = String(event.threat ?? "a suspicious request");
    const confidence = Number(event.confidence ?? 0);
    const level = confidence >= 0.8 ? "high" : confidence >= 0.5 ? "medium" : "low";
    const evidence = Array.isArray(event.evidence) ? event.evidence.map(String) : [];
    return {
      tag: "Detected",
      title: "Confirmed: the attack is real",
      body: `The request log matched a known pattern — ${threat.toLowerCase()}. Confidence: ${level}.`,
      tone: "detect",
      details: [
        requestLine(event.request),
        `confidence: ${Math.round(confidence * 100)}%`,
        ...evidence.map((item) => `evidence: ${item}`),
      ].filter(Boolean) as string[],
    };
  }

  if (event.type === "blue.tests") {
    const passed = Boolean(event.passed);
    return {
      tag: passed ? "Verified" : "Blocked",
      title: passed ? "The safety checks passed" : "The fix failed its own tests",
      body: passed
        ? "The project's existing test suite still passes with the patch in place, so nothing else broke."
        : "The patched code failed the test suite, so it will not be shipped as-is.",
      tone: passed ? "verified" : "danger",
      details: [
        typeof event.duration_ms === "number" ? `test run: ${event.duration_ms} ms` : null,
        String(event.output ?? ""),
      ].filter(Boolean) as string[],
    };
  }

  if (event.type === "blue.deploy") {
    const verified = Boolean(event.verified);
    return {
      tag: verified ? "Proof" : "Not verified",
      title: verified ? "Redeployed — the attack is blocked" : "Redeployed — but still vulnerable",
      body: verified
        ? "The app restarted with the new code and the original attack was replayed. It no longer works."
        : "The app restarted, but replaying the attack still got through. The fix is not enough.",
      tone: verified ? "verified" : "danger",
      details: [
        String(event.message ?? ""),
        typeof event.duration_ms === "number" ? `${event.duration_ms} ms` : null,
      ].filter(Boolean) as string[],
    };
  }

  if (event.type !== "blue.step") return null;

  const status = String(event.status ?? "MONITORING");
  const thought = String(event.thought ?? "");

  if (status === "MONITORING") {
    if (thought.includes("No confirmed exploitation")) {
      return {
        tag: "All clear",
        title: "No attack to fix",
        body: "The defender never saw a confirmed break-in, so it left the code alone.",
        tone: "neutral",
        details: [thought],
      };
    }
    return {
      tag: "Watching",
      title: "Watching the traffic",
      body: "A second AI is reading every request that reaches the app, looking for known attack patterns.",
      tone: "neutral",
      details: [thought],
    };
  }

  if (status === "ANOMALY_DETECTED") {
    const sql = /sql injection/i.test(thought);
    return {
      tag: "Detected",
      title: "Attack spotted",
      body: sql
        ? "The pattern is SQL injection — someone is typing database commands into the search box. The defender now knows which endpoint is being abused."
        : "A request matched a known attack pattern. The defender has opened a triage window to confirm it.",
      tone: "detect",
      details: [thought],
    };
  }

  if (status === "RESOLVED") {
    return {
      tag: "Resolved",
      title: "Fixed and verified",
      body: "The patched app was redeployed and the same attack was replayed. This time it was blocked.",
      tone: "verified",
      details: [thought],
    };
  }

  if (status === "FAILED") {
    return {
      tag: "Failed",
      title: "The fix did not hold",
      body: "The defender shipped a patch, but the attack still worked when it was replayed.",
      tone: "danger",
      details: [thought],
    };
  }

  if (status === "MITIGATING") {
    if (thought.includes("Reading app/main.py")) {
      return {
        tag: "Investigating",
        title: "Opening the vulnerable file",
        body: "The defender is tracing the bad request back to the code that handles it.",
        tone: "fix",
        details: [thought],
      };
    }
    if (thought.includes("interpolates input into raw SQL")) {
      return {
        tag: "Root cause",
        title: "Found the flaw",
        body: "The search handler glues user input straight into the database command. Sending the data and the command separately closes that door.",
        tone: "fix",
        details: [thought],
      };
    }
    if (thought.includes("already parameterized")) {
      return {
        tag: "Note",
        title: "The code is already fixed",
        body: "The handler builds its queries safely, so the defender is checking the live deployment instead.",
        tone: "fix",
        details: [thought],
      };
    }
    if (thought.includes("Running the test suite")) {
      return {
        tag: "Testing",
        title: "Checking the fix",
        body: "Before shipping anything, the defender runs the project's tests to make sure nothing else broke.",
        tone: "fix",
        details: [thought],
      };
    }
    if (thought.includes("Tests green")) {
      return {
        tag: "Deploying",
        title: "Shipping the fix",
        body: "The tests passed. The defender is restarting the app with the patched code and replaying the attack.",
        tone: "fix",
        details: [thought],
      };
    }
    if (thought.includes("Triage complete")) {
      return {
        tag: "Fixing",
        title: "Moving to the fix",
        body: "The attack is confirmed. The defender is now writing the patch.",
        tone: "fix",
        details: [thought],
      };
    }
    if (thought.includes("did not verify") || thought.includes("Switching to scripted")) {
      return {
        tag: "Retrying",
        title: "The first fix was not enough",
        body: "The first attempt did not block the replay, so the defender is applying a known-good fix.",
        tone: "fix",
        details: [thought],
      };
    }
    return {
      tag: "Fixing",
      title: "Working on the fix",
      body: "The defender is editing the app and checking its work.",
      tone: "fix",
      details: [thought],
    };
  }

  return {
    tag: status.toLowerCase().replace(/_/g, " "),
    title: "Working on it",
    body: thought || "The defender is handling the incident.",
    tone: "neutral",
  };
}
