import type { Metadata } from 'next';
import Backdrop from '@/components/Backdrop';
import CheckInDesk from '@/components/checkin/CheckInDesk';
import LoginForm from '@/components/dashboard/LoginForm';
import { dashboardConfigured, sessionRole } from '@/lib/auth';
import '../dashboard/dashboard.css';
import './checkin.css';

export const metadata: Metadata = {
  title: 'Check-in desk · UPD TMC Fellowship',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function CheckInPage() {
  const role = await sessionRole();
  if (!role) {
    return (
      <>
        <Backdrop />
        <main className="login-page">
          <LoginForm configured={dashboardConfigured()} area="checkin" />
        </main>
      </>
    );
  }
  return (
    <>
      {/* a still backdrop, so the camera and the QR reader get the phone's full attention */}
      <Backdrop calm />
      <CheckInDesk isAdmin={role === 'admin'} />
    </>
  );
}
