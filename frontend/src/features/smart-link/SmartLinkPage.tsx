import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import { SalonCustomerAppCard } from '@/components/SalonCustomerAppCard';
import { SalonManagerAppCard } from '@/components/SalonManagerAppCard';
import { SalonStaffAppCard } from '@/components/SalonStaffAppCard';
import { useTenant } from '@/context/TenantContext';
import { buildSalonCustomerUrl } from '@/lib/customerAppLink';
import { Link2, MessageCircle } from 'lucide-react';

export function SmartLinkPage() {
  const { orgName, orgSlug } = useTenant();
  const customerUrl = buildSalonCustomerUrl(orgSlug ?? '');

  return (
    <div className="smart-link-page">
      <PageHeader
        title="Smart Link"
        subtitle={`Guest & team mobile apps for ${orgName ?? 'your salon'}`}
      />

      <div className="space-y-4">
        <SalonCustomerAppCard />
        <SalonStaffAppCard />
        <SalonManagerAppCard />

        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <h2 className="text-[15px] font-semibold text-ink flex items-center gap-2">
              <Link2 size={18} />
              How it works
            </h2>
            <ol className="mt-3 text-[13px] text-muted list-decimal pl-5 space-y-2 leading-relaxed">
              <li>Share the link or QR on WhatsApp, Instagram, or at reception.</li>
              <li>Guests open your salon page — one link per salon, always the same.</li>
              <li>They tap <strong className="text-ink">Install app</strong> (or Add to Home Screen) on their phone.</li>
              <li>
                They sign in with mobile + OTP — a <strong className="text-ink">customer profile</strong> is created
                in Supabase and bookings appear on your <strong className="text-ink">Calendar</strong> and{' '}
                <strong className="text-ink">Customers</strong> dashboard.
              </li>
            </ol>
          </Card>
          <Card className="p-5">
            <h2 className="text-[15px] font-semibold text-ink flex items-center gap-2">
              <MessageCircle size={18} />
              WhatsApp message (copy)
            </h2>
            <p className="mt-3 text-[13px] text-muted leading-relaxed">Suggested text to paste when you share:</p>
            <blockquote className="salon-smart-link-url-wrap mt-2 text-[13px] text-ink leading-relaxed whitespace-pre-wrap">
              {`Hi! Book with ${orgName ?? 'us'} and add our salon app to your phone:\n${customerUrl}`}
            </blockquote>
          </Card>
        </div>
      </div>
    </div>
  );
}