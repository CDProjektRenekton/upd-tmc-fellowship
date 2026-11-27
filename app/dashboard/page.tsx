import type { Metadata } from 'next';
import Backdrop from '@/components/Backdrop';
import Dashboard from '@/components/dashboard/Dashboard';
import LoginForm from '@/components/dashboard/LoginForm';
import { dashboardConfigured, isAuthenticated } from '@/lib/auth';
import './dashboard.css';

export const metadata: Metadata = {
  title: 'Dashboard · UPD TMC Fellowship',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  if (!(await isAuthenticated())) {
    return (
      <>
        <Backdrop />
        <main className="login-page">
          <LoginForm configured={dashboardConfigured()} />
        </main>
      </>
    );
  }
  return <Dashboard />;
}
