import {redirect} from 'next/navigation';
import {requireAdmin} from '@/lib/saas/auth';
import AdminView from '@/components/access/AdminView';
import ScannerFrame from '@/components/report/ScannerFrame';
import './manage.css';

export const dynamic='force-dynamic';
export default async function ManagePage(){
  const admin=await requireAdmin().catch(()=>null);
  if(!admin)redirect('/login');
  return <ScannerFrame admin><AdminView/></ScannerFrame>;
}
