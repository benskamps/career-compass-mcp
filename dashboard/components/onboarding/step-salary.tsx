"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveSalaryPrefs } from "@/app/onboarding/actions";

interface StepSalaryProps { currentMin?: number; currentMax?: number; currentCurrency?: string; currentRemote?: boolean; currentRelocation?: boolean; currentNotice?: string; }

export function StepSalary({ currentMin, currentMax, currentCurrency, currentRemote, currentRelocation, currentNotice }: StepSalaryProps) {
  const [min, setMin] = useState(currentMin ?? 0);
  const [max, setMax] = useState(currentMax ?? 0);
  const [currency, setCurrency] = useState(currentCurrency ?? "");
  const [remote, setRemote] = useState(currentRemote);
  const [relocation, setRelocation] = useState(currentRelocation);
  const [notice, setNotice] = useState(currentNotice ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = async (change: Partial<Parameters<typeof saveSalaryPrefs>[0]>) => {
    setError(null);
    try {
      await saveSalaryPrefs(change);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Failed to save. Please try again.");
    }
  };

  return (
    <Card>
      <CardContent className="p-6 space-y-6">
        <h2 className="text-xl font-semibold">Salary & Preferences</h2>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2"><Label>Minimum</Label><Input type="number" value={min || ""} onChange={(e) => setMin(Number(e.target.value))} onBlur={() => save({ salaryMin: min || undefined })} placeholder="140000" /></div>
          <div className="space-y-2"><Label>Maximum</Label><Input type="number" value={max || ""} onChange={(e) => setMax(Number(e.target.value))} onBlur={() => save({ salaryMax: max || undefined })} placeholder="180000" /></div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="salary-currency">Currency</Label>
          <Input id="salary-currency" value={currency} placeholder="e.g. EUR" onChange={(e) => setCurrency(e.target.value)}
            onBlur={() => save({ salaryCurrency: currency.trim().toUpperCase() || undefined })} />
        </div>
        <div className="space-y-3">
          <label className="flex items-center gap-3">Open to remote work
            <select value={String(remote ?? "")} onChange={(e) => {
              const value = e.target.value ? e.target.value === "true" : undefined;
              setRemote(value);
              void save({ openToRemote: value });
            }}>
              <option value="">Unspecified</option><option value="true">Yes</option><option value="false">No</option>
            </select>
          </label>
          <label className="flex items-center gap-3">Open to relocation
            <select value={String(relocation ?? "")} onChange={(e) => {
              const value = e.target.value ? e.target.value === "true" : undefined;
              setRelocation(value);
              void save({ openToRelocation: value });
            }}>
              <option value="">Unspecified</option><option value="true">Yes</option><option value="false">No</option>
            </select>
          </label>
        </div>
        <div className="space-y-2"><Label>Notice period</Label><Input value={notice} onChange={(e) => setNotice(e.target.value)} onBlur={() => save({ noticePeriod: notice.trim() || undefined })} placeholder="2 weeks" /></div>
        {error && <p className="text-sm text-red-400 mt-2">{error}</p>}
      </CardContent>
    </Card>
  );
}
