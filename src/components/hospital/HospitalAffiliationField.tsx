import { useEffect, useRef, useState } from "react";
import { Building2, Check, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { safeIlikePattern } from "@/lib/postgrestFilter";
import { fieldClass } from "@/features/onboarding/onboardingConstants";

interface HospitalOption {
  id: string;
  name: string;
  state: string | null;
  lga: string | null;
  address: string | null;
  is_verified: boolean;
}

interface HospitalAffiliationFieldProps {
  value: string;
  stateHint?: string;
  lgaHint?: string;
  addressHint?: string;
  userId?: string;
  onChange: (value: string) => void;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export function HospitalAffiliationField({
  value,
  stateHint,
  lgaHint,
  addressHint,
  userId,
  onChange,
}: HospitalAffiliationFieldProps) {
  const [results, setResults] = useState<HospitalOption[]>([]);
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchedOnce, setSearchedOnce] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedName, setSubmittedName] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusError, setStatusError] = useState(false);
  const skipNextRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    if (skipNextRef.current) {
      skipNextRef.current = false;
      return;
    }

    const q = value.trim();
    if (q.length < 2) {
      setResults([]);
      setOpen(false);
      setSearchedOnce(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const pattern = safeIlikePattern(q);
        const runSearch = async (restrictState: boolean) => {
          let query = db
            .from("hospitals")
            .select("id, name, state, lga, address, is_verified")
            .ilike("name", pattern)
            .order("is_verified", { ascending: false })
            .order("name", { ascending: true })
            .limit(8);
          if (restrictState && stateHint) {
            query = query.eq("state", stateHint);
          }
          return await query;
        };

        let { data, error } = await runSearch(Boolean(stateHint));
        if (!error && (!data || data.length === 0) && stateHint) {
          ({ data, error } = await runSearch(false));
        }

        if (cancelled) return;
        if (error) {
          setResults([]);
          return;
        }
        const rows = (data || []) as HospitalOption[];
        setResults(rows);
        setOpen(rows.length > 0);
        setSearchedOnce(true);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [value, stateHint]);

  const trimmed = value.trim();
  const hasExactMatch = results.some(
    (r) => r.name.trim().toLowerCase() === trimmed.toLowerCase(),
  );
  const canRequestAdd =
    trimmed.length >= 3 &&
    !hasExactMatch &&
    submittedName?.toLowerCase() !== trimmed.toLowerCase();

  const handleRequestAdd = async () => {
    if (!trimmed || submitting) return;
    if (!userId) {
      setStatusError(true);
      setStatusMessage("Please sign in again before submitting a hospital request.");
      return;
    }
    setSubmitting(true);
    setStatusMessage(null);
    setStatusError(false);
    try {
      const { error } = await db.from("hospitals").insert({
        name: trimmed,
        state: stateHint || null,
        lga: lgaHint || null,
        address: addressHint || null,
        source: "user_submitted",
        is_verified: false,
        created_by: userId,
      });

      if (error) {
        setStatusError(true);
        setStatusMessage("Could not send the directory request right now. The name is still saved on your profile.");
      } else {
        setSubmittedName(trimmed);
        setStatusError(false);
        setStatusMessage("Request saved. Platform admins see it under Approvals → Hospital addition requests.");
      }
      setOpen(false);
    } catch {
      setStatusError(true);
      setStatusMessage("Could not send the directory request right now. The name is still saved on your profile.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative space-y-1.5" ref={containerRef}>
      <input
        name="hospital_affiliation"
        autoComplete="organization"
        placeholder="Search or type clinic / hospital name"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          if (statusMessage) setStatusMessage(null);
        }}
        onFocus={() => {
          if (results.length > 0) setOpen(true);
        }}
        className={fieldClass(false)}
      />

      {searching && (
        <p className="text-xs text-[#465A63]">Searching directory...</p>
      )}

      {!searching && searchedOnce && results.length === 0 && trimmed.length >= 2 && (
        <p className="text-xs text-[#465A63]">No matching hospital found yet.</p>
      )}

      {open && results.length > 0 && (
        <ul
          role="listbox"
          className="absolute z-40 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-[#B7CCD3] bg-white p-1 shadow-md"
        >
          {results.map((h) => (
            <li key={h.id}>
              <button
                type="button"
                onClick={() => {
                  skipNextRef.current = true;
                  onChange(h.name);
                  setOpen(false);
                  setStatusMessage(null);
                }}
                className="flex w-full items-start gap-2 rounded-sm px-2.5 py-2 text-left text-sm text-[#0C1A21] hover:bg-[#DDECEF]"
              >
                <Building2 size={14} strokeWidth={1.6} className="mt-0.5 shrink-0 text-[#0B5F73]" />
                <span className="min-w-0 leading-snug">
                  <span className="block truncate font-medium">{h.name}</span>
                  <span className="block truncate text-xs text-[#465A63]">
                    {[h.lga, h.state].filter(Boolean).join(", ") || h.address || "Nigeria"}
                    {!h.is_verified ? " · Pending review" : ""}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {canRequestAdd && (
        <button
          type="button"
          onClick={() => void handleRequestAdd()}
          disabled={submitting}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B5F73] hover:underline disabled:opacity-60"
        >
          <Plus size={13} strokeWidth={1.8} />
          <span>
            {submitting
              ? "Submitting..."
              : `Not listed? Request to add "${trimmed}" to directory`}
          </span>
        </button>
      )}

      {statusMessage && (
        <p className={`flex items-center gap-1.5 text-xs ${statusError ? "text-red-700" : "text-[#263840]"}`}>
          {!statusError && <Check size={13} strokeWidth={1.8} className="shrink-0 text-[#0B5F73]" />}
          <span>{statusMessage}</span>
        </p>
      )}
    </div>
  );
}
