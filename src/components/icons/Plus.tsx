import { cn } from '@/utils/css-class';

import styles from './icon.module.css';

type IconProps = {
  className?: string;
};

export default function IconPlus({ className }: IconProps) {
  return (
    <svg aria-hidden="true" className={cn(styles.icon, className)} viewBox="0 0 24 24">
      <path fill="currentColor" d="M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z" />
    </svg>
  );
}
