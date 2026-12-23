import RecoverForm from '../../components/recover-form';
import { mailEnabled } from '../../lib/mail';

export default function Recover() {
  return <RecoverForm emailReset={mailEnabled()} />;
}
