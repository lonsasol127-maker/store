import { PageHeader } from '@/components/PageHeader';
import { GuestCategoriesPanel } from '@/features/smart-link/GuestCategoriesPanel';
import { Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

export function PlatformGuestCategoriesPage() {
  return (
    <div>
      <PageHeader
        title="Main categories"
        subtitle="Circles on every guest home (Makeup, Nails, Packages, …) with Women, Men, and Unisex grouping. For each main, set the default services under Service lists."
        actions={
          <Link to="/platform/service-suggestions" className="btn-secondary !h-9 text-sm gap-1.5">
            <Sparkles size={15} />
            Service lists →
          </Link>
        }
      />
      <GuestCategoriesPanel apiScope="platform" vertical="SALON" />
    </div>
  );
}