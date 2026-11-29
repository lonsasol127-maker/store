import { PageHeader } from '@/components/PageHeader';
import { GuestCategoriesPanel } from '@/features/smart-link/GuestCategoriesPanel';

export function PlatformGuestCategoriesPage() {
  return (
    <div>
      <PageHeader
        title="Main categories"
        subtitle="Circles on every guest home (Makeup, Nails, Packages, …). For each main, set the default service names under Platform → Service lists."
      />
      <GuestCategoriesPanel apiScope="platform" vertical="SALON" />
    </div>
  );
}