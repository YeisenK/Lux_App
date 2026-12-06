import type { Metadata } from 'next';
import { WallpapersPage } from '@/components/wallpapers/WallpapersPage';

export const metadata: Metadata = { title: 'Fondos de pantalla' };

export default function Page() {
  return <WallpapersPage />;
}
