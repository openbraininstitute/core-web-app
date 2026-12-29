import type { ReactNode } from 'react';

interface IAngleIconProps {
  className?: string;
}

function AngleIcon({ className, children }: IAngleIconProps & { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  );
}

export function FrontViewIcon(props: IAngleIconProps) {
  return (
    <AngleIcon {...props}>
      <path d="M12 5C10.6 2.8 7.2 3 5.2 5.4C3.2 7.7 2.4 10.8 3.2 13C2.8 15.4 4.4 17.6 6.6 17.6C8.4 17.6 9.7 16.6 10.2 15.2" />
      <path d="M12 5C13.4 2.8 16.8 3 18.8 5.4C20.8 7.7 21.6 10.8 20.8 13C21.2 15.4 19.6 17.6 17.4 17.6C15.6 17.6 14.3 16.6 13.8 15.2" />
      <path d="M12 5V12M10.2 15.2V21M13.8 15.2V21M3.2 13C4.8 11.6 6.6 11.8 7.8 12.8M20.8 13C19.2 11.6 17.4 11.8 16.2 12.8" />
    </AngleIcon>
  );
}

export function SideViewIcon(props: IAngleIconProps) {
  return (
    <AngleIcon {...props}>
      <path d="M4.4 13.2C2.3 12.2 1.7 9.6 3 7.3C4.6 4.4 8 2.8 12 2.8C17.2 2.8 21.4 5.5 21.9 9.4C22.1 11.5 21.2 13 19.6 13.4H14.8C13.6 15.7 11 16.7 8.4 16.1C6.5 15.7 5.1 14.7 4.4 13.2Z" />
      <path d="M4.4 13.2C6.8 12.8 8.4 10.4 12.4 10" />
      <path d="M19.6 13.4C20.8 15.8 19.2 18.2 16.6 17.9M13 15.4L13.8 21.2M16 13.4L17 21.2" />
    </AngleIcon>
  );
}

export function TopViewIcon(props: IAngleIconProps) {
  return (
    <AngleIcon {...props}>
      <path d="M12 3.2C7.8 1.6 4.3 6.4 4 12C3.7 17.8 7.4 22.4 12 20.8C16.6 22.4 20.3 17.8 20 12C19.7 6.4 16.2 1.6 12 3.2Z" />
      <path d="M12 3.2V20.8M6.9 8.2C8.3 8.2 9 9.2 8.7 10.6M7 16.2C7 14.8 8 14 9.2 14.3M17.1 8.2C15.7 8.2 15 9.2 15.3 10.6M17 16.2C17 14.8 16 14 14.8 14.3" />
    </AngleIcon>
  );
}
