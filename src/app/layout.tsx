import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Toaster } from 'sonner';
import './globals.css';

const inter = Inter({ subsets: ['latin'], display: 'swap' });

export const metadata: Metadata = {
  title: 'ZenSphere — Employee Portal',
  description:
    'Self-service employee portal: attendance, leave, holidays, helpdesk tickets, and team directory.',
  openGraph: {
    title: 'ZenSphere — Employee Portal',
    description:
      'Attendance, leave, holidays, helpdesk tickets, and team directory in one place.',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.className} min-h-dvh`}>
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
