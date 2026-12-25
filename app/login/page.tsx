import { redirect } from 'next/navigation';
import LoginForm from '../../components/login-form';
import { botSiteKey } from '../../lib/bot-check';
import { currentUser } from '../../lib/auth';
import { homeFor } from '../../lib/rules';

export const metadata = { title: 'Sign in' };

export default async function Login() {
  const user = await currentUser();
  if (user) redirect(homeFor(user.role));
  return <LoginForm siteKey={botSiteKey()} />;
}
