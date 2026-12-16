import { theme } from 'antd';

export function useAntdToken() {
  return theme.useToken().token;
}
