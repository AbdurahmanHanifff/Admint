export const DAILY_VIEW_CAP = 20;
export const EARN_PER_ADDRESS = 200;
export const PENDING_REVIEW_CAP = 5;
export const homeFor = (role: string) => (role === 'admin' ? '/admin' : role === 'advertiser' ? '/advertise' : '/earn');
