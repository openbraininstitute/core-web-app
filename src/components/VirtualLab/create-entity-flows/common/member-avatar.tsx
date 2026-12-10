import { CheckCircleFilled, ClockCircleOutlined } from '@ant-design/icons';
import { Avatar } from 'antd';
import get from 'es-toolkit/compat/get';
import nth from 'es-toolkit/compat/nth';

import { Role } from '@/api/workspace-manager/types/schema';
import { PendingInvite, StashUsersCrown } from '@/components/icons/EditorIcons';
import {
  MemberRoleMap,
  SIZE_MAP,
  type TMember,
} from '@/components/VirtualLab/create-entity-flows/common/types';
import { COLOR_DICTIONARY } from '@/util/color';
import { cn } from '@/utils/css-class';

export default function MemberAvatar({
  index,
  role,
  initials,
  name,
  email,
  size = 'small',
  layout = 'horizontal',
  status,
  cls,
}: TMember & {
  size?: 'small' | 'medium' | 'large';
  layout?: 'vertical' | 'horizontal';
  cls?: {
    container?: string;
    text?: string;
    role?: string;
    avatar?: string;
  };
}) {
  const color = nth(COLOR_DICTIONARY, index)?.color ?? '#fff';
  const bgColor = nth(COLOR_DICTIONARY, index)?.background ?? '#000';
  const scale = get(SIZE_MAP, size, undefined);

  return (
    <div className="flex items-center justify-between">
      <div
        className={cn(
          'flex w-full items-center',
          layout === 'horizontal' ? 'flex-row gap-4' : 'flex-col gap-2',
          cls?.container
        )}
      >
        <Avatar
          className={cn(
            'text-primary-9! flex items-center justify-center text-center',
            '[&_.ant-avatar-string]:text-xl [&_.ant-avatar-string]:font-bold',
            role === Role.Admin && 'rounded-none!',
            scale,
            cls?.avatar
          )}
          size="large"
          shape={role === Role.Admin ? 'square' : 'circle'}
          style={{ backgroundColor: bgColor, color }}
        >
          {initials}
        </Avatar>
        <div className="flex flex-1 items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h3
              className={cn(
                'text-primary-8 text-xl font-bold',
                status !== 'pending' && 'first-letter:uppercase',
                cls?.text
              )}
            >
              {name}
              {layout === 'horizontal' && status === 'pending' && (
                <ClockCircleOutlined className="ml-2 text-white" />
              )}
              {layout === 'horizontal' && status === 'accept' && (
                <CheckCircleFilled className="ml-2 text-white" />
              )}
            </h3>
            <small
              className={cn(
                'text-base font-light text-gray-400',
                layout === 'vertical' && 'hidden'
              )}
            >
              {email}
            </small>
          </div>
          <p
            className={cn('text-gray-500 capitalize', layout === 'vertical' && 'hidden', cls?.role)}
          >
            {MemberRoleMap[role]}
          </p>
        </div>
      </div>
    </div>
  );
}

export function MemberAvatarCasual({
  index,
  pending = false,
  role,
  initials,
  name,
  email,
  size = 'small',
  layout = 'horizontal',
  status,
  shape,
  cls,
  withEmail = false,
  isOwner = false,
  pendingIcon,
}: TMember & {
  pending: boolean;
  shape?: 'circle' | 'square';
  size?: 'small' | 'medium' | 'large';
  layout?: 'vertical' | 'horizontal';
  withEmail?: boolean;
  isOwner?: boolean;
  cls?: {
    container?: string;
    text?: string;
    role?: string;
    avatar?: string;
    email?: string;
    pending?: string;
  };
  pendingIcon?: {
    envelop?: string;
    halfCircle?: string;
  };
}) {
  const color = nth(COLOR_DICTIONARY, index)?.color ?? '#fff';
  const bgColor = nth(COLOR_DICTIONARY, index)?.background ?? '#000';
  const scale = get(SIZE_MAP, size, undefined);

  return (
    <div className="flex w-full min-w-0 items-center justify-between">
      <div
        className={cn(
          'flex w-full min-w-0 items-center',
          layout === 'horizontal' ? 'flex-row gap-4' : 'flex-col gap-2',
          cls?.container
        )}
      >
        {pending ? (
          <div className={cn('flex w-full min-w-0 items-center gap-2', cls?.pending)}>
            <PendingInvite
              width={48}
              height={48}
              className="avatar-icon shrink-0"
              envelop={pendingIcon?.envelop}
              halfCircle={pendingIcon?.halfCircle}
            />
            <div
              className={cn(
                'text-primary-8 min-w-0 flex-1 text-xl font-bold',
                !pending && 'first-letter:uppercase',
                cls?.text
              )}
            >
              <div className="avatar-email truncate" title={email}>
                {email}
              </div>
              <div className="avatar-role text-sm capitalize">{MemberRoleMap[role]}</div>
            </div>
          </div>
        ) : (
          <>
            <Avatar
              className={cn(
                'flex items-center justify-center text-center',
                '[&_.ant-avatar-string]:text-xl [&_.ant-avatar-string]:font-bold',
                shape === 'square' && 'rounded-none!',
                scale,
                cls?.avatar
              )}
              size="large"
              shape={shape}
              style={{ backgroundColor: bgColor, color }}
            >
              <div className="relative flex flex-col items-center justify-center">
                {isOwner && <StashUsersCrown />}
                {initials}
              </div>
            </Avatar>
            <div className="flex min-w-0 flex-1 items-center justify-between gap-4">
              <div className={cn('flex w-full min-w-0 flex-1 flex-col')}>
                <h3
                  className={cn(
                    'text-primary-8! truncate text-xl font-bold',
                    status !== 'pending' && 'first-letter:uppercase',
                    cls?.text
                  )}
                  title={name}
                >
                  {name}
                </h3>
                {withEmail && (
                  <p
                    className={cn('text-primary-8! truncate text-sm font-light', cls?.email)}
                    title={email}
                  >
                    {email}
                  </p>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
