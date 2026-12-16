import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/saas/auth';
import LiveVerification from './LiveVerification';
import './verification.css';

export const dynamic = 'force-dynamic';
export default async function VerificationPage() {
  const owner = await requireAdmin().catch(() => null);
  if (!owner) redirect('/login');
  return <LiveVerification revision={process.env.VERCEL_GIT_COMMIT_SHA || 'local'} />;
}
