import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useUserStore } from "../../store/useUserStore";
import type { FC } from "react";

/** Extract assessment ID from either a full invite URL or a raw ID string */
const parseInput = (raw: string): { type: "assessment"; id: string } | { type: "testCode"; code: string } => {
  try {
    const url = new URL(raw);                        // throws if not a valid URL
    const id = url.searchParams.get("id");
    if (id) return { type: "assessment", id };
  } catch {
    // not a URL — check if it looks like a MongoDB ObjectId (24 hex chars)
    if (/^[a-f0-9]{24}$/i.test(raw.trim())) {
      return { type: "assessment", id: raw.trim() };
    }
  }
  return { type: "testCode", code: raw.trim() };
};

const PracticeTest: FC = () => {
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const user = useUserStore((s) => s.user);

  const handleStart = () => {
    const trimmed = input.trim();
    if (!trimmed) { setError("Please enter an invite link or test code."); return; }
    setError("");

    const parsed = parseInput(trimmed);

    if (parsed.type === "assessment") {
      // Registered candidate — pass their account info so the assessment is tracked
      navigate(`/assessment?id=${parsed.id}`, {
        state: {
          candidateEmail: user?.email,
          candidateName:  user?.fullName ?? user?.email,
        },
      });
    } else {
      navigate(`/test/${parsed.code}`);
    }
  };

  return (
    <section className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Mock Test</h1>
        <p className="muted-text mt-1">
          Paste your invite link <span className="opacity-60">(e.g. …/join?id=…)</span> or enter a test code shared by your recruiter.
        </p>
      </div>

      <div className="surface-card max-w-lg space-y-4">
        <label className="block text-sm font-medium text-[var(--text-primary)]">
          Invite Link or Test Code
        </label>
        <input
          type="text"
          placeholder="http://localhost:8080/join?id=… or ABC-1234"
          value={input}
          onChange={(e) => { setInput(e.target.value); setError(""); }}
          onKeyDown={(e) => e.key === "Enter" && handleStart()}
          className="input-field w-full"
        />
        {error && <p className="text-xs text-red-400">{error}</p>}
        <button
          onClick={handleStart}
          disabled={!input.trim()}
          className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Start Test
        </button>

        <p className="text-xs muted-text pt-1">
          Your results will be recorded against your account&nbsp;
          <span className="font-medium text-[var(--text-primary)]">({user?.email})</span>.
        </p>
      </div>
    </section>
  );
};

export default PracticeTest;
