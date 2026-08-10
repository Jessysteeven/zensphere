import type { Metadata } from 'next';
import { LoginForm } from '@/components/portal/login/LoginForm';

export const metadata: Metadata = {
  title: 'Sign In · PulseHR',
  description: 'Sign in to the PulseHR enterprise employee portal.',
};

export default function LoginPage() {
  return <LoginForm />;
}
