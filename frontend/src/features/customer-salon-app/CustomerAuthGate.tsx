import { verifyGuestOtpApi, type GuestSessionResponse } from '@/lib/guestApi';
import { FormEvent, useState } from 'react';
import { MOCK_CUSTOMER_OTP } from './customerSalonStorage';

type Props = {
  orgSlug: string;
  salonName: string;
  initialPhone?: string;
  onAuthenticated: (session: GuestSessionResponse) => void;
};

export function CustomerAuthGate({ orgSlug, salonName, initialPhone = '', onAuthenticated }: Props) {
  const [phone, setPhone] = useState(initialPhone);
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  function onSendOtp(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      setError('Enter a valid mobile number.');
      return;
    }
    setStep('otp');
    setSent(true);
  }

  async function onVerify(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (otp.trim() !== MOCK_CUSTOMER_OTP) {
      setError('Incorrect OTP. Use 123456 for demo.');
      return;
    }
    setLoading(true);
    try {
      const session = await verifyGuestOtpApi({
        phone: phone.trim(),
        otp: otp.trim(),
        orgSlug,
      });
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="csa-auth-gate">
      <form className="csa-auth-card" onSubmit={step === 'phone' ? onSendOtp : onVerify}>
        <p className="csa-auth-kicker">LonSa guest app</p>
        <h1 className="csa-auth-title">{salonName}</h1>
        <p className="csa-auth-sub">
          {step === 'phone'
            ? 'Dev mode: enter any 10-digit mobile. WhatsApp OTP comes later — for now use code 123456.'
            : sent
              ? 'Dev mode OTP: 123456. This creates your customer in the salon CRM (bookings show on Calendar).'
              : 'Enter the 6-digit code.'}
        </p>

        <label className="csa-field-lbl" htmlFor="csa-phone">
          Mobile number
        </label>
        <input
          id="csa-phone"
          className="csa-input"
          inputMode="tel"
          autoComplete="tel"
          placeholder="+91 98xxx xxxxx"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          disabled={step === 'otp' || loading}
        />

        {step === 'otp' ? (
          <>
            <label className="csa-field-lbl" htmlFor="csa-otp">
              6-digit OTP
            </label>
            <input
              id="csa-otp"
              className="csa-input"
              inputMode="numeric"
              maxLength={6}
              placeholder="123456"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              autoFocus
              disabled={loading}
            />
          </>
        ) : null}

        {error ? <p className="csa-auth-error">{error}</p> : null}

        <button type="submit" className="csa-primary-cta" disabled={loading}>
          {loading ? 'Signing in…' : step === 'phone' ? 'Send OTP' : 'Verify & enter salon'}
        </button>

        {step === 'otp' ? (
          <button
            type="button"
            className="csa-secondary-btn"
            disabled={loading}
            onClick={() => {
              setStep('phone');
              setOtp('');
              setError(null);
            }}
          >
            Change number
          </button>
        ) : null}
      </form>
    </div>
  );
}