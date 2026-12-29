import { isBrowser } from '@/utils/environment';

export function browserHistoryReplace(state: any, url: string) {
  if (isBrowser()) window.history.replaceState(state, '', url);
}
