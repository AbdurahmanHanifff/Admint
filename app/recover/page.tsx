import RecoverForm from '../../components/recover-form';
import { botSiteKey } from '../../lib/bot-check';
import { mailEnabled } from '../../lib/mail';

export default function Recover() {
  return <RecoverForm emailReset={mailEnabled()} siteKey={botSiteKey()} />;
}
