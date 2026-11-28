import { Navigate } from 'react-router-dom';

/** Legacy URL — categories live on Guest services */
export function GuestCategoriesPage() {
  return <Navigate to="/smart-link/services#guest-categories" replace />;
}