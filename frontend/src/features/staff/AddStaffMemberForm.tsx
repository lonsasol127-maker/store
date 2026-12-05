import { Card } from '@/components/Card';
import { FormAlert, Input, Label } from '@/components/ui/Field';
import { apiFetch } from '@/lib/api';
import { UserPlus } from 'lucide-react';
import type { CSSProperties } from 'react';
import { FormEvent, useState } from 'react';

type Props = {
  actorRole: string | null;
  onAdded: () => void;
};

export function AddStaffMemberForm({ actorRole, onAdded }: Props) {
  const [fullName, setFullName] = useState('');
  const [staffCode, setStaffCode] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const isOwner = actorRole === 'owner';
  const isManager = actorRole === 'manager';
  if (!isOwner && !isManager) return null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setOkMsg(null);
    if (!/^\d{4,6}$/.test(pin.trim())) {
      setError('PIN must be 4 to 6 digits');
      return;
    }

    setLoading(true);
    const res = await apiFetch('/staff/members', {
      method: 'POST',
      body: JSON.stringify({
        fullName,
        staffCode: staffCode.trim() || undefined,
        pin: pin.trim(),
        role: 'staff',
      }),
    });
    setLoading(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body?.error?.message ?? body?.message ?? 'Could not add staff member');
      return;
    }
    const created = (await res.json().catch(() => ({}))) as { staffCode?: string };
    setFullName('');
    setStaffCode('');
    setPin('');
    setOkMsg(
      created.staffCode
        ? `Added! Staff ID: ${created.staffCode} (sign in with Staff ID + PIN).`
        : 'Staff member added.',
    );
    onAdded();
  }

  return (
    <Card className="staff-form-card h-full">
      <div className="flex items-start gap-3">
        <div className="kpi-ic shrink-0" style={{ '--c': '#3598CB' } as CSSProperties}>
          <UserPlus size={18} />
        </div>
        <div>
          <h2 className="font-semibold text-ink text-[15px]">Add staff</h2>
          <p className="text-[12.5px] text-muted mt-1 leading-snug">
            Staff sign in on the store device using Staff ID and PIN.
          </p>
        </div>
      </div>
      {error ? (
        <div className="mt-3">
          <FormAlert>{error}</FormAlert>
        </div>
      ) : null}
      {okMsg ? (
        <div className="mt-3">
          <FormAlert tone="success">{okMsg}</FormAlert>
        </div>
      ) : null}
      <form className="staff-form mt-5 grid gap-3.5" onSubmit={onSubmit}>
        <div>
          <Label htmlFor="staff-name">Full name</Label>
          <Input id="staff-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </div>
        <div>
          <Label htmlFor="staff-code">Staff ID (optional — auto if blank)</Label>
          <Input
            id="staff-code"
            placeholder="e.g. PAVAN01"
            value={staffCode}
            onChange={(e) => setStaffCode(e.target.value.toUpperCase())}
          />
        </div>
        <div>
          <Label htmlFor="staff-pin">Sign-in PIN (4–6 digits)</Label>
          <Input
            id="staff-pin"
            type="password"
            inputMode="numeric"
            pattern="\d{4,6}"
            maxLength={6}
            placeholder="e.g. 1234"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            required
          />
        </div>
        <div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Adding…' : 'Add staff'}
          </button>
        </div>
      </form>
    </Card>
  );
}