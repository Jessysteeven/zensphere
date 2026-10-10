import type { Metadata } from 'next';
import { LoginForm } from '@/components/portal/login/LoginForm';

export const metadata: Metadata = {
  title: 'Sign In · ZenSphere',
  description: 'Sign in to the ZenSphere enterprise employee portal.',
};

export default function LoginPage() {
  return <LoginForm />;
}
