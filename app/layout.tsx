import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'FitZone Gym — Member Portal',
  description:
    'Demo of broken access control: authentication via JWT, but NO authorization. For a YouTube short.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
