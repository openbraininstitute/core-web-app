import 'react';

declare global {
  interface Window {
    _paq?: any[];
  }
}

declare module 'react' {
  interface CSSProperties {
    [key: `--${string}`]: string | number | undefined;
  }
}
