'use client';

import {
  ArrowLeftOutlined,
  DeleteFilled,
  DeleteOutlined,
  EditOutlined,
  LoadingOutlined,
  PlusOutlined,
  SendOutlined,
} from '@ant-design/icons';
import { useApolloClient, useMutation, useQuery } from '@apollo/client/react';
import { RiRestartLine } from '@remixicon/react';
import { Form, Input, List, Popconfirm, Select, Table } from 'antd';
import { find, get, sortBy, uniqBy } from 'es-toolkit/compat';
import { useSession } from 'next-auth/react';
import { type SVGProps, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { match } from 'ts-pattern';
import { z } from 'zod';

import {
  errorMessage,
  formFieldErrors,
  PayloadError,
  toApiError,
  unwrapPayload,
} from '@/api/workspace-manager/errors';
import { getFragmentData } from '@/api/workspace-manager/gql';
import {
  ProjectTeamDocument,
  SpaceManagerProjectOverviewDocument,
  TeamCancelInviteDocument,
  TeamChangeMemberRoleDocument,
  TeamInviteFragmentDoc,
  TeamInviteMemberDocument,
  TeamMemberFragmentDoc,
  TeamRemoveMemberDocument,
  UpdateProjectDetailsDocument,
} from '@/api/workspace-manager/gql/graphql';
import { useAppNotification } from '@/components/notification';
import { MemberAvatarCasual } from '@/components/VirtualLab/create-entity-flows/common/member-avatar';
import { useWorkspaceMembership } from '@/hooks/use-user-membership';
import { Badge } from '@/ui/molecules/badge';
import { Button } from '@/ui/molecules/button';
import { ErrorSoft } from '@/ui/molecules/feedback-card';
import { Label, XInput } from '@/ui/segments/profile/sections/profile-form/elements';
import { ProjectActivities } from '@/ui/segments/project/activities';
import { ProjectCreation } from '@/ui/segments/project/create';
import {
  canChangeProjectMemberRole,
  canManagePendingProjectInviteWithoutMemberId,
} from '@/ui/segments/project/team/role-changer';
import {
  editMembers,
  isMember,
  rowKey,
  rowName,
  type TeamRow,
} from '@/ui/segments/project/team/team-row';
import {
  type TWorkspaceManagerSection,
  WorkspaceManagerSectionDict,
} from '@/ui/segments/workspaces/space-manager/constants';
import { GhostRoundedIconButton } from '@/ui/segments/workspaces/space-manager/sections/elements';
import { extractInitials } from '@/util/slugify';
import { classNames } from '@/util/utils';
import { cn } from '@/utils/css-class';
import { log } from '@/utils/logger';

import type { ApolloCache } from '@apollo/client';
import type { ColumnType } from 'antd/es/table';
import type { FragmentType } from '@/api/workspace-manager/gql';
import type { Role } from '@/api/workspace-manager/gql/graphql';

const { TextArea } = Input;

type TProjectOverviewForm = {
  name: string;
  description: string;
};

function ProjectOverviewPanel({
  targetProjectId,
  targetVirtualLabId,
}: {
  targetProjectId: string;
  targetVirtualLabId: string;
}) {
  const { error: notifyError } = useAppNotification();
  const [isEditing, setIsEditing] = useState(false);
  const [form] = Form.useForm<TProjectOverviewForm>();

  const {
    data,
    loading: isLoading,
    error,
    refetch,
  } = useQuery(SpaceManagerProjectOverviewDocument, {
    variables: { projectUuid: targetProjectId },
    skip: !targetProjectId || !targetVirtualLabId,
  });
  const project = data?.project;
  const isError = !!error;

  const virtualLabName = project?.virtualLab?.name ?? 'Virtual lab';

  // The answer carries the project's new name and description: every screen updates from it.
  const [updateProject, { loading: isPending }] = useMutation(UpdateProjectDetailsDocument);
  const mutateAsync = async (values: TProjectOverviewForm) => {
    try {
      const { data: result } = await updateProject({
        variables: {
          input: {
            virtualLabUuid: targetVirtualLabId,
            projectUuid: targetProjectId,
            name: values.name.trim(),
            description: values.description.trim(),
          },
        },
      });
      unwrapPayload(result?.updateProject);
      setIsEditing(false);
    } catch (e) {
      form.setFields(formFieldErrors(e));
      notifyError({ message: errorMessage(e), placement: 'topRight', key: 'project-update' });
    }
  };

  const formValues = Form.useWatch([], form);
  const isValid = !!formValues?.name?.trim();
  const formDisabled = !isEditing || isPending;
  const readOnly = !isEditing;

  const descriptionTextareaClassName = cn(
    'font-bold tracking-wide text-primary-9! [&_.ant-input-data-count]:-bottom-7! [&_.ant-input-data-count]:font-light!',
    'transition-[border-color,box-shadow] duration-200 ease-in-out',
    readOnly
      ? cn(
          'border-0! bg-transparent! p-0! shadow-none! resize-none',
          '[&_.ant-input]:min-h-0! [&_.ant-input]:cursor-default! [&_.ant-input]:p-0!',
          '[&.ant-input-outlined]:bg-transparent!'
        )
      : cn(
          'rounded-lg min-h-[4.5rem] border-2! border-gray-100! bg-transparent! px-2! py-2!',
          'shadow-none ring-0 placeholder:text-primary-9!',
          'hover:border-gray-200! focus:border-pr focus-within:border-gray-300!'
        )
  );

  if (isLoading) {
    return (
      <div className="text-primary-9 flex h-40 items-center justify-center">
        <LoadingOutlined spin />
      </div>
    );
  }

  if (isError || !project) {
    return (
      <ErrorSoft
        title="We could not load this project."
        description="Try again or pick another workspace."
        primaryAction={
          <GhostRoundedIconButton
            icon={<RiRestartLine />}
            label="Try again"
            onClick={() => refetch()}
          />
        }
      />
    );
  }

  return (
    <section
      className="flex h-max flex-col justify-between rounded-2xl bg-white p-6"
      data-testid="workspace-manager-project-overview-root"
      id="workspace-manager-project-overview-root"
    >
      <Form
        key={`${targetVirtualLabId}-${targetProjectId}-${project.updatedAt}`}
        form={form}
        layout="vertical"
        className="project-overview-form"
        initialValues={{
          name: project.name,
          description: project.description ?? '',
        }}
        disabled={formDisabled}
        requiredMark={false}
        preserve={false}
        validateTrigger={isEditing ? ['onBlur', 'onChange'] : []}
        scrollToFirstError
        onFinish={async (values) => {
          await mutateAsync(values);
        }}
        rootClassName={cn(
          '[&_.ant-form-item]:mb-0! [&_.ant-form-item-explain-error]:text-sm! ',
          '[&_.ant-form-item-explain-error]:pl-0.5! [&_.ant-form-item-explain-error]:select-none!'
        )}
      >
        <div className="grid grid-cols-1 gap-y-4 w-full">
          <Form.Item
            name="name"
            className="[&_.ant-form-item-label]:pb-0! w-full"
            rules={[{ required: true, message: 'Please enter a name' }]}
            label={<Label title="Name" className="text-primary-9" required />}
          >
            <XInput
              id="workspace-manager-project-name"
              name="name"
              type="text"
              maxLength={60}
              className="w-full!"
              plain={readOnly}
            />
          </Form.Item>
          <Form.Item
            name="description"
            className="md:col-span-2 [&_.ant-form-item-label]:pb-0!"
            label={<Label title="Description" className="text-primary-9" />}
          >
            <TextArea
              id="workspace-manager-project-description"
              readOnly={readOnly}
              maxLength={600}
              showCount={isEditing}
              autoSize={{ minRows: readOnly ? 1 : 3, maxRows: isEditing ? 12 : 8 }}
              className={cn(descriptionTextareaClassName)}
            />
          </Form.Item>
          <div className="flex flex-col mt-10">
            <Label title="Virtual lab" className="text-primary-9 [&_.ant-form-item-label]:pb-0!" />
            <div
              className={cn(
                'flex items-center gap-2 rounded-lg text-primary-9',
                'transition-[padding,border-color,box-shadow] duration-200 ease-in-out border-2!',
                'border-transparent px-0'
              )}
            >
              <span className="font-bold select-none">{virtualLabName}</span>
            </div>
          </div>
        </div>
        <div className="relative mt-3 min-h-14">
          {isEditing ? (
            <div
              key="project-overview-form-actions-edit"
              className="absolute inset-y-0 right-0 flex flex-wrap items-center justify-end gap-3"
            >
              <Button
                rounded
                type="button"
                variant="ghost"
                size="responsive"
                className="rounded-full px-8 py-2 text-base font-semibold transition-colors"
                onClick={() => {
                  form.resetFields();
                  setIsEditing(false);
                }}
              >
                Cancel
              </Button>
              <Button
                rounded
                type="submit"
                variant="default"
                size="responsive"
                className={cn('hover:bg-primary-8')}
                disabled={isPending || !isValid}
              >
                <div className="flex items-center gap-2 px-6">
                  {isPending && <LoadingOutlined />}
                  Update
                </div>
              </Button>
            </div>
          ) : (
            <div
              key="project-overview-form-actions-view"
              className="absolute inset-y-0 right-0 flex items-center justify-end"
            >
              <GhostRoundedIconButton
                icon={<EditOutlined />}
                label="Edit information"
                size="md"
                classNames={{ label: 'text-lg font-semibold' }}
                data-testid="workspace-manager-project-overview-edit"
                id="workspace-manager-project-overview-edit"
                onClick={() => setIsEditing(true)}
              />
            </div>
          )}
        </div>
      </Form>
    </section>
  );
}

const projectInviteEmailSchema = z.email('Email is not valid').min(3, 'Email is required');

/** The user ids of a members page's admins. */
const adminIds = (items: ReadonlyArray<FragmentType<typeof TeamMemberFragmentDoc>> = []) =>
  getFragmentData(TeamMemberFragmentDoc, items)
    .filter((m) => m.role === 'ADMIN')
    .map((m) => m.userId);

const projectRoleOptions: Array<{ value: Role; label: string }> = [
  { value: 'ADMIN', label: 'Administrator' },
  { value: 'MEMBER', label: 'Member' },
];

function ProjectRoleBadge({ role }: { role: Role }) {
  const label = get(find(projectRoleOptions, { value: role }), 'label', 'Member');
  if (role === 'ADMIN') {
    return (
      <Badge
        variant="default"
        size="sm"
        rounded
        className="h-7! px-2.5! py-0! text-xs font-semibold"
      >
        {label}
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      size="sm"
      rounded
      className="h-7! border-primary-7! bg-primary-1/40 px-2.5! py-0! text-xs font-semibold text-primary-9"
    >
      {label}
    </Badge>
  );
}

type ProjectInvitePayload = { email: string; role: Role };

function MailRemove(props: SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" {...props}>
      <title>Mail Remove</title>
      <g
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      >
        <path d="m7 7.5l2.942 1.74c1.715 1.014 2.4 1.014 4.116 0L17 7.5" />
        <path d="M21.993 11c.012-.826.009-.649-.009-1.476c-.065-3.065-.098-4.598-1.229-5.733c-1.131-1.136-2.705-1.175-5.854-1.254a115 115 0 0 0-5.802 0c-3.149.079-4.723.118-5.854 1.254c-1.131 1.135-1.164 2.668-1.23 5.733a69 69 0 0 0 0 2.952c.066 3.065.099 4.598 1.23 5.733c1.131 1.136 2.705 1.175 5.854 1.254q1.454.037 2.901.037m3-5l3.5 3.5m0 0l3.5 3.5M18.5 18L15 21.5m3.5-3.5l3.5-3.5" />
      </g>
    </svg>
  );
}

function ProjectMemberEmailInput({
  index,
  value,
  onChange,
  disabled,
  inviteList,
}: {
  index: number;
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
  inviteList: Array<ProjectInvitePayload>;
}) {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (value.trim() !== '') {
      const result = projectInviteEmailSchema.safeParse(value);
      if (!result.success) {
        const issue = result.error.issues.at(0);
        setError(issue?.message ?? 'Invalid input');
      } else {
        setError(null);
      }
    }
  }, [value]);

  useEffect(() => {
    const duplicates = inviteList
      .map((o, i) =>
        o.email.toLowerCase() === value.toLowerCase() && value.trim() !== '' ? i : -1
      )
      .filter((i) => i !== -1 && i !== index);

    if (duplicates.length > 0) {
      setError('This email address is already added. Please remove duplicates.');
    } else {
      setError(null);
    }
  }, [inviteList, value, index]);

  return (
    <div>
      <XInput
        id="email"
        size="large"
        autoComplete="off"
        placeholder="Enter email address..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        status={error ? 'error' : undefined}
        className={cn('placeholder:text-sm! placeholder:text-gray-400! placeholder:font-light')}
        disabled={disabled}
      />
      {error && <small style={{ color: 'red', marginTop: 4 }}>{error}</small>}
    </div>
  );
}

function ProjectInviteMembers({
  onBack,
  targetVirtualLabId,
  targetProjectId,
}: {
  onBack: () => void;
  targetVirtualLabId: string;
  targetProjectId: string;
}) {
  const client = useApolloClient();
  const { error: notifyError, success: notifySuccess } = useAppNotification();
  const [inviteList, setInviteList] = useState<Array<ProjectInvitePayload>>([
    { email: '', role: 'MEMBER' },
  ]);
  const inviteListScrollRef = useRef<HTMLDivElement>(null);
  const prevInviteCountRef = useRef(inviteList.length);

  useLayoutEffect(() => {
    const nextLen = inviteList.length;
    const el = inviteListScrollRef.current;
    if (nextLen > prevInviteCountRef.current && el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
    prevInviteCountRef.current = nextLen;
  }, [inviteList.length]);

  const addEmailField = () => {
    setInviteList((prev) => [...prev, { email: '', role: 'MEMBER' }]);
  };

  const removeEmailField = (index: number) => {
    setInviteList((prev) => prev.filter((_, i) => i !== index));
  };

  const updateInvite = (index: number, field: keyof ProjectInvitePayload, value: string) => {
    setInviteList((prev) =>
      prev.map((invite, i) => (i === index ? { ...invite, [field]: value } : invite))
    );
  };

  const inviteUsers = async () => {
    const validInvites = inviteList.filter(
      (invite) => invite.email && projectInviteEmailSchema.safeParse(invite.email).success
    );
    const settled = await Promise.allSettled(
      validInvites.map(({ email, role }) =>
        client
          .mutate({
            mutation: TeamInviteMemberDocument,
            variables: {
              input: {
                virtualLabUuid: targetVirtualLabId,
                projectUuid: targetProjectId,
                email,
                role,
              },
            },
          })
          .then(({ data }) => unwrapPayload(data?.inviteMember))
      )
    );
    // The pending list gained rows: the screens showing it read it again.
    client.cache.evict({
      id: client.cache.identify({ __typename: 'Project', uuid: targetProjectId }),
      fieldName: 'invites',
    });
    client.cache.gc();
    return settled;
  };

  const [isPending, setIsPending] = useState(false);
  const onInviteSettled = (data: Awaited<ReturnType<typeof inviteUsers>>) => {
    const requestedInvites = inviteList.filter(
      (invite) => invite.email && projectInviteEmailSchema.safeParse(invite.email).success
    );
    const failedInvites = data
      .map((result, idx) => (result.status === 'rejected' ? requestedInvites[idx] : null))
      .filter(Boolean);
    if (failedInvites.length && requestedInvites.length !== failedInvites.length) {
      notifyError({
        message: `Some invitations were sent successfully, but a few may not have been delivered:`,
        description: (
          <ul className="text-primary-8">
            {failedInvites.map((invite) => (
              <li className="list-decimal" key={invite?.email}>
                {' '}
                {invite?.email}
              </li>
            ))}
          </ul>
        ),
        placement: 'topRight',
        key: 'send-invites-partial',
      });
    } else if (failedInvites.length === requestedInvites.length) {
      notifyError({
        message: 'Failed to send invitations. Please try again.',
        placement: 'topRight',
        key: 'send-invites-error',
      });
    } else {
      notifySuccess({
        message: `${requestedInvites.length} invitation(s) sent successfully!`,
        placement: 'topRight',
        key: 'send-invites-success',
      });
      setInviteList([{ email: '', role: 'MEMBER' }]);
      onBack();
    }
  };

  const mutate = {
    isPending,
    mutateAsync: async () => {
      setIsPending(true);
      try {
        onInviteSettled(await inviteUsers());
      } catch (error) {
        log('error', 'error when inviting people to project', error);
        notifyError({
          message: 'Failed to send invitations. Please try again.',
          placement: 'topRight',
          key: 'send-invites-error',
        });
      }
      setIsPending(false); // after both paths; no `finally` (React Compiler)
    },
  };

  const userToInviteCount = inviteList.filter(
    (invite) => invite.email && projectInviteEmailSchema.safeParse(invite.email).success
  ).length;

  return (
    <div
      className="flex min-h-0 flex-1 flex-col gap-3.5 rounded-2xl bg-white w-full pb-7 px-4 pt-0"
      data-testid="workspace-manager-project-invite-root"
      id="workspace-manager-project-invite-root"
    >
      <div className="shrink-0 pt-5">
        <GhostRoundedIconButton
          icon={<ArrowLeftOutlined />}
          label="Members"
          classNames={{ label: 'font-semibold', root: 'hover:bg-gray-100' }}
          onClick={onBack}
          iconPosition="start"
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col border border-gray-100 rounded-2xl px-4">
        <div className="mx-auto flex w-full max-w-3xl shrink-0 items-center justify-between px-2 py-4 pb-8">
          <h2 className="text-xl font-semibold text-primary-9 ">
            Invite new members to project
            <div className="flex items-center gap-2">
              <small className="text-sm font-light text-primary-9">
                <span className="font-bold">
                  {
                    uniqBy(
                      inviteList.filter(
                        (invite) =>
                          invite.email && projectInviteEmailSchema.safeParse(invite.email).success
                      ),
                      'email'
                    ).length
                  }
                </span>
                <span className="ml-1">invitation(s) ready</span>
              </small>
            </div>
          </h2>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div
            ref={inviteListScrollRef}
            className="secondary-scrollbar mx-auto min-h-0 flex-1 w-full max-w-3xl overflow-y-auto overscroll-contain"
          >
            <List
              id="workspace-manager-project-list-users"
              data-testid="workspace-manager-project-list-users"
              dataSource={inviteList}
              className="text-white mr-1 px-4"
              renderItem={(invite, index) => (
                <List.Item key={index} className="border-primary-7 bg-white py-3!">
                  <div className="flex w-full items-start justify-start gap-3">
                    <div className="flex-1">
                      <ProjectMemberEmailInput
                        index={index}
                        value={invite.email}
                        onChange={(v) => updateInvite(index, 'email', v)}
                        disabled={mutate.isPending}
                        inviteList={inviteList}
                      />
                    </div>
                    <Select
                      value={invite.role || 'MEMBER'}
                      onChange={(role) => updateInvite(index, 'role', role)}
                      options={projectRoleOptions}
                      disabled={
                        mutate.isPending ||
                        !projectInviteEmailSchema.safeParse(invite.email).success
                      }
                      size="large"
                      className={cn(
                        'min-w-[140px]',
                        '[&_.ant-select-selector]:border-gray-200! [&_.ant-select-selector]:bg-transparent!',
                        '[&_.ant-select-selection-item]:text-primary-9! [&_.ant-select-arrow]:text-primary-8!',
                        '[&_.ant-select-arrow]:text-primary-8! [&_.ant-select-selector]:rounded-2xl!',
                        '[&_.ant-select-selection-item]:text-start!',
                        '[&.ant-select-disabled_.ant-select-selection-item]:text-gray-400!',
                        '[&.ant-select-disabled_.ant-select-arrow]:text-gray-300!'
                      )}
                    />
                    <div className="self-stretch flex items-center justify-center">
                      <Button
                        type="button"
                        variant="icon"
                        size="md"
                        rounded
                        onClick={() => removeEmailField(index)}
                        disabled={mutate.isPending || inviteList.length === 1}
                        className={cn(
                          'border border-gray-200 disabled:cursor-pointer cursor-pointer disabled:pointer-events-none',
                          'hover:bg-neutral-1/20 hover:text-destructive p-2 text-primary-9'
                        )}
                      >
                        <DeleteFilled className="text-lg" />
                      </Button>
                    </div>
                  </div>
                </List.Item>
              )}
            />
          </div>
          <div className="mx-auto flex w-full max-w-3xl shrink-0 justify-end py-4">
            <GhostRoundedIconButton
              icon={<PlusOutlined />}
              label="Add member"
              iconPosition="start"
              onClick={addEmailField}
              disabled={mutate.isPending}
              classNames={{ root: 'w-max' }}
            />
          </div>
        </div>
      </div>

      <div className="mx-auto mt-auto flex w-full max-w-3xl shrink-0 items-center justify-end pt-4">
        <div className="flex gap-3 self-end">
          <GhostRoundedIconButton label="Cancel" onClick={onBack} disabled={mutate.isPending} />
          <GhostRoundedIconButton
            icon={
              mutate.isPending ? <LoadingOutlined spin /> : <SendOutlined className="-rotate-45" />
            }
            label={`Send ${userToInviteCount} invitation(s)`}
            onClick={() => mutate.mutateAsync()}
            disabled={mutate.isPending || !inviteList.some((invite) => invite.email)}
            classNames={{
              root: 'bg-primary-9 text-white hover:bg-primary-8 group',
              label: 'text-white',
              iconWrapper: 'bg-primary-9 text-white! group-hover:bg-primary-8!',
            }}
          />
        </div>
      </div>
    </div>
  );
}

function CancelProjectInvitation({ invite }: { invite: TeamRow & { uuid: string } }) {
  const { error: notifyError, success: notifySuccess } = useAppNotification();
  const [cancelInvite, { loading }] = useMutation(TeamCancelInviteDocument);

  const mutateInvite = {
    isPending: loading,
    mutateAsync: async () => {
      const row = document.querySelector(`tr[data-row-key="${invite.uuid}"]`);
      row?.classList.add('ant-table-row-remove');
      try {
        const { data } = await cancelInvite({
          variables: { input: { inviteUuid: invite.uuid } },
          // The invite leaves the pending list.
          update: (cache) => {
            cache.evict({ id: cache.identify({ __typename: 'Invite', uuid: invite.uuid }) });
            cache.gc();
          },
        });
        unwrapPayload(data?.cancelInvite);
        notifySuccess({
          message: (
            <>
              Invite for <strong className="text-primary-8">{invite.email}</strong> cancelled
              successfully
            </>
          ),
          placement: 'topRight',
          key: 'user-cancel-invite',
        });
      } catch {
        notifyError({
          message:
            'Failed to cancel invite. Please try again or contact support if the issue persists.',
          placement: 'topRight',
          key: 'user-cancel-invite',
        });
        row?.classList.remove('ant-table-row-remove');
      }
    },
  };

  return (
    <div className="flex w-full flex-col items-end justify-end text-right">
      <GhostRoundedIconButton
        icon={
          mutateInvite.isPending ? (
            <LoadingOutlined spin />
          ) : (
            <MailRemove className="size-6! text-primary-9!" />
          )
        }
        label="Cancel invitation"
        size="md"
        onClick={() => mutateInvite.mutateAsync()}
        disabled={mutateInvite.isPending}
        classNames={{ root: 'w-max group' }}
      />
    </div>
  );
}

function ProjectRoleModifier({
  user,
  targetVirtualLabId,
  targetProjectId,
  virtualLabOwnerId,
  virtualLabAdmins,
  projectAdmins,
}: {
  user: TeamRow;
  targetVirtualLabId: string;
  targetProjectId: string;
  virtualLabOwnerId?: string | null;
  virtualLabAdmins?: Array<string> | null;
  projectAdmins?: Array<string> | null;
}) {
  const { data: session } = useSession();
  const { error: notifyError, success: notifySuccess } = useAppNotification();
  const [role, setRole] = useState(user.role);
  const userId = isMember(user) ? user.userId : (user.inviteeUserId ?? '');
  const projectCacheId = (cache: ApolloCache) =>
    cache.identify({ __typename: 'Project', uuid: targetProjectId });
  const target = { virtualLabUuid: targetVirtualLabId, projectUuid: targetProjectId, userId };

  // `Member` rows live inside the project's page: the cache is edited in place.
  const [changeRole, { loading: roleLoading }] = useMutation(TeamChangeMemberRoleDocument);
  const updateRoleMutation = {
    isPending: roleLoading,
    mutateAsync: async (nextRole: Role) => {
      try {
        const { data } = await changeRole({
          variables: { input: { ...target, role: nextRole } },
          update: (cache) => {
            cache.modify({
              id: projectCacheId(cache),
              fields: { members: editMembers(userId, { role: nextRole }) },
            });
          },
        });
        unwrapPayload(data?.changeMemberRole);
        notifySuccess({
          message: `User "${rowName(user)}" role updated to ${get(find(projectRoleOptions, { value: nextRole }), 'label')} successfully`,
          placement: 'topRight',
          key: 'user-role-update',
        });
      } catch (error) {
        notifyError({
          message: 'Update user role',
          description:
            error instanceof PayloadError
              ? error.message
              : 'Failed to update user role. Please try again.',
          placement: 'topRight',
          key: 'user-role-update',
        });
        setRole(user.role);
      }
    },
  };

  const [removeMember, { loading: removeLoading }] = useMutation(TeamRemoveMemberDocument);
  const removeItemMutation = {
    isPending: removeLoading,
    mutateAsync: async () => {
      const row = document.querySelector(`tr[data-row-key="${rowKey(user)}"]`);
      row?.classList.add('ant-table-row-remove');
      try {
        const { data } = await removeMember({
          variables: { input: target },
          update: (cache) => {
            const id = projectCacheId(cache);
            cache.modify({ id, fields: { members: editMembers(userId, { remove: true }) } });
            cache.evict({ id, fieldName: 'memberCount' }); // screens that show it read it again
            cache.gc();
          },
        });
        unwrapPayload(data?.removeMember);
        notifySuccess({
          message: `User "${rowName(user)}" removed from project successfully`,
          placement: 'topRight',
          key: 'user-remove-from-project',
        });
      } catch (error) {
        notifyError({
          message:
            toApiError(error).code === 'FORBIDDEN'
              ? 'You are not authorized to remove this user from the project.'
              : 'Failed to remove user from project. Please try again.',
          placement: 'topRight',
          key: 'user-remove-from-project',
        });
        row?.classList.remove('ant-table-row-remove');
      }
    },
  };

  if (!isMember(user)) {
    const canCancelPendingInvite = user.inviteeUserId
      ? canChangeProjectMemberRole({
          viewerId: session?.user.id,
          targetUserId: user.inviteeUserId,
          virtualLabOwnerId,
          virtualLabAdmins,
          projectAdmins,
        })
      : canManagePendingProjectInviteWithoutMemberId({
          viewerId: session?.user.id,
          virtualLabOwnerId,
          virtualLabAdmins,
          projectAdmins,
        });

    if (!canCancelPendingInvite) return null;

    return <CancelProjectInvitation invite={user} />;
  }

  const canChangeRole = canChangeProjectMemberRole({
    viewerId: session?.user.id,
    targetUserId: user.userId,
    virtualLabOwnerId,
    virtualLabAdmins,
    projectAdmins,
  });

  if (!canChangeRole) {
    return (
      <div className="flex w-full flex-col items-end justify-end pr-3 text-right">
        <ProjectRoleBadge role={user.role} />
      </div>
    );
  }

  return (
    <div className="ml-auto flex w-full flex-col items-end justify-end text-right">
      <div className="flex w-max flex-row items-center justify-center gap-2">
        <Select
          data-testid="project-role-select"
          className={cn(
            'min-w-[140px]',
            '[&_.ant-select-selector]:border-gray-200! [&_.ant-select-selector]:bg-transparent!',
            '[&_.ant-select-selection-item]:text-primary-9! [&_.ant-select-selection-item]:font-semibold!',
            '[&_.ant-select-arrow]:text-primary-8! [&_.ant-select-selector]:rounded-2xl!',
            '[&_.ant-select-selection-item]:text-start!'
          )}
          onChange={(value) => {
            setRole(value);
            updateRoleMutation.mutateAsync(value);
          }}
          value={role}
          size="large"
          options={projectRoleOptions}
          disabled={updateRoleMutation.isPending}
          loading={updateRoleMutation.isPending}
        />
        <Popconfirm
          placement="bottomRight"
          title="Remove member"
          description="Are you sure to remove this member from the project?"
          onConfirm={() => removeItemMutation.mutateAsync()}
          okText="Yes"
          cancelText="No"
          okButtonProps={{
            className: 'bg-primary-9 hover:bg-primary-8 text-white! rounded-full px-5 py-4',
          }}
          cancelButtonProps={{
            className:
              'bg-white text-primary-9 hover:text-primary-8 border border-gray-200! rounded-full px-5 py-4',
          }}
          disabled={removeItemMutation.isPending}
          classNames={{
            root: cn(
              '[&_.ant-popover-inner]:bg-white! [&_.ant-popover-inner]:text-primary-9!',
              '[&_.ant-popconfirm-description]:text-primary-9! [&_.ant-popconfirm-title]:text-primary-9!',
              '[&_.ant-popover-arrow]:after:bg-white!'
            ),
          }}
        >
          <Button
            rounded
            variant="icon"
            size="md"
            className="text-primary-9 hover:text-destructive! border border-gray-200! bg-transparent hover:bg-white!"
            disabled={removeItemMutation.isPending}
          >
            {removeItemMutation.isPending ? (
              <LoadingOutlined spin />
            ) : (
              <DeleteOutlined className="text-lg" />
            )}
          </Button>
        </Popconfirm>
      </div>
    </div>
  );
}

function ProjectMembersListing({
  onInviteMemberClick,
  targetVirtualLabId,
  targetProjectId,
}: {
  onInviteMemberClick: () => void;
  targetVirtualLabId: string;
  targetProjectId: string;
}) {
  const { data: session } = useSession();
  const tableSlotRef = useRef<HTMLDivElement>(null);
  const [tableBodyScrollY, setTableBodyScrollY] = useState<number>();

  // The same document as the project team page: one cache entry for both screens. The lab's
  // members (admins only, for a non-admin) feed the role rules.
  const { data: team, loading: isLoading } = useQuery(ProjectTeamDocument, {
    variables: { virtualLabUuid: targetVirtualLabId, projectUuid: targetProjectId },
  });
  const isMembershipLoading = isLoading;
  const project = team?.project;
  const lab = team?.virtualLab;
  const ownerId = project?.ownerId;
  const virtualLabOwnerId = lab?.ownerId;
  const virtualLabAdmins = useMemo(() => adminIds(lab?.members.items), [lab]);
  const projectAdmins = useMemo(() => adminIds(project?.members.items), [project]);
  const { isVirtualLabAdmin, isProjectAdmin } = useWorkspaceMembership({
    virtualLabId: targetVirtualLabId,
    projectId: targetProjectId,
  });
  const users: TeamRow[] = useMemo(
    () => [
      ...getFragmentData(TeamMemberFragmentDoc, project?.members.items ?? []),
      ...getFragmentData(TeamInviteFragmentDoc, project?.invites.items ?? []),
    ],
    [project]
  );

  const columns: Array<ColumnType<TeamRow>> = useMemo(
    () => [
      {
        title: 'name',
        dataIndex: 'name',
        key: 'name',
        render: (_: string, record: TeamRow, indx) => (
          <div className="flex w-full min-w-0 items-center justify-between gap-4">
            <div className="flex min-w-0 flex-1 items-start justify-start">
              <MemberAvatarCasual
                withEmail
                isOwner={
                  isMember(record) &&
                  (ownerId === record.userId || virtualLabAdmins.includes(record.userId))
                }
                shape={record.role === 'ADMIN' ? 'square' : 'circle'}
                key={`project-avatar-${rowKey(record)}`}
                index={indx}
                size="small"
                layout="horizontal"
                id={rowKey(record)}
                email={record.email ?? ''}
                role={record.role}
                pending={!isMember(record)}
                name={rowName(record)}
                initials={extractInitials(rowName(record))}
                pendingIcon={{
                  envelop: '#90a1b9',
                  halfCircle: '#002766',
                }}
                cls={{
                  text: classNames(
                    'text-primary-9! w-full',
                    isMember(record) ? 'font-bold' : 'font-light'
                  ),
                  avatar: 'p-7!',
                  email: 'text-primary-8!',
                }}
              />
            </div>
            <div className="shrink-0">
              {isMembershipLoading ? (
                <LoadingOutlined />
              ) : (
                <ProjectRoleModifier
                  user={record}
                  targetVirtualLabId={targetVirtualLabId}
                  targetProjectId={targetProjectId}
                  virtualLabOwnerId={virtualLabOwnerId}
                  virtualLabAdmins={virtualLabAdmins}
                  projectAdmins={projectAdmins}
                />
              )}
            </div>
          </div>
        ),
      },
    ],
    [
      ownerId,
      virtualLabOwnerId,
      virtualLabAdmins,
      projectAdmins,
      isMembershipLoading,
      targetVirtualLabId,
      targetProjectId,
    ]
  );

  const orderedUsers = useMemo(
    () =>
      sortBy(users, [
        (member) => (isMember(member) && member.userId === ownerId ? 0 : 1),
        (member) => (isMember(member) && member.userId === session?.user.id ? 0 : 1),
        (member) => (isMember(member) && member.role === 'ADMIN' ? 0 : 1),
        (member) => (isMember(member) && member.role === 'MEMBER' ? 0 : 1),
        (member) => (isMember(member) ? 0 : 1),
      ]),
    [users, ownerId, session?.user.id]
  );

  useLayoutEffect(() => {
    const el = tableSlotRef.current;
    if (!el) return;

    const measure = (contentHeight: number) => {
      const h = Math.floor(contentHeight);
      setTableBodyScrollY(h > 12 ? Math.max(80, h - 4) : undefined);
    };

    measure(el.getBoundingClientRect().height);

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      measure(entry.contentRect.height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const canInvite = isVirtualLabAdmin || isProjectAdmin;

  return (
    <div
      className="flex h-full min-h-0 flex-col rounded-2xl bg-white w-full p-7 px-0"
      id="workspace-manager-project-members-container"
      data-testid="workspace-manager-project-members-container"
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-2 w-full mb-8">
        <div ref={tableSlotRef} className="flex min-h-0 flex-1 flex-col overflow-hidden w-full">
          <Table
            id="workspace-manager-project-members-table"
            bordered={false}
            loading={isLoading}
            dataSource={orderedUsers}
            pagination={false}
            columns={columns}
            showHeader={false}
            size="middle"
            rowKey={rowKey}
            rootClassName={cn(
              '[&_.ant-spin-blur]:opacity-0',
              '[&_.ant-table-wrapper]:bg-white!',
              '[&_#workspace-manager-project-members-table]:bg-white!'
            )}
            className={cn(
              'h-full min-h-0',
              '[&_.ant-table]:bg-white!',
              '[&_.ant-table-tbody>tr]:transition-all [&_.ant-table-tbody>tr]:duration-1000',
              '[&_.ant-table-tbody>tr.ant-table-row-remove]:h-0 [&_.ant-table-tbody>tr.ant-table-row-remove]:opacity-40',
              '[&_.ant-table-body]:secondary-scrollbar! [&_.ant-table-body]:pr-3',
              '[&_.ant-table-placeholder]:bg-white!',
              '[&_.ant-table-container]:h-full [&_.ant-table-container]:min-h-0',
              '[&_.ant-empty-description]:text-primary-9!',
              '[&_.ant-table-cell]:bg-white!'
            )}
            scroll={{ y: tableBodyScrollY ?? 'calc(100vh - 40rem)' }}
          />
        </div>
      </div>
      {canInvite && (
        <div className="flex justify-end w-full mt-auto px-7">
          <GhostRoundedIconButton
            icon={<PlusOutlined />}
            label="Add member"
            onClick={onInviteMemberClick}
            classNames={{ root: 'w-max' }}
            data-testid="workspace-manager-project-add-member-btn"
          />
        </div>
      )}
    </div>
  );
}

const ProjectMembersSteps = {
  Listing: 'listing',
  Invite: 'invite',
} as const;

type TProjectMembersStep = (typeof ProjectMembersSteps)[keyof typeof ProjectMembersSteps];

function ProjectMembersPanel({
  targetProjectId,
  targetVirtualLabId,
}: {
  targetProjectId: string;
  targetVirtualLabId: string;
}) {
  const [currentStep, setCurrentStep] = useState<TProjectMembersStep>(ProjectMembersSteps.Listing);

  const handleInviteMemberClick = () => setCurrentStep(ProjectMembersSteps.Invite);
  const handleBackToListing = () => setCurrentStep(ProjectMembersSteps.Listing);

  return match(currentStep)
    .with(ProjectMembersSteps.Listing, () => (
      <div className="flex h-full min-h-0 flex-col">
        <ProjectMembersListing
          onInviteMemberClick={handleInviteMemberClick}
          targetVirtualLabId={targetVirtualLabId}
          targetProjectId={targetProjectId}
        />
      </div>
    ))
    .with(ProjectMembersSteps.Invite, () => (
      <div className="animate-fade-in flex h-full min-h-0 flex-col">
        <ProjectInviteMembers
          onBack={handleBackToListing}
          targetVirtualLabId={targetVirtualLabId}
          targetProjectId={targetProjectId}
        />
      </div>
    ))
    .otherwise(() => null);
}

function ProjectResolvedContent({
  activeSection,
  targetProjectId,
  targetVirtualLabId,
  onClose,
}: {
  activeSection: string;
  targetProjectId?: string;
  targetVirtualLabId?: string;
  onClose: () => void;
}) {
  if (activeSection === 'members' && targetProjectId && targetVirtualLabId) {
    return (
      <div
        data-testid="workspace-manager-project-members-section"
        id="workspace-manager-project-members-section"
        className="h-full grow overflow-hidden"
      >
        <ProjectMembersPanel
          targetProjectId={targetProjectId}
          targetVirtualLabId={targetVirtualLabId}
        />
      </div>
    );
  }

  if (
    activeSection === WorkspaceManagerSectionDict.Activities &&
    targetProjectId &&
    targetVirtualLabId
  ) {
    return (
      <div
        data-testid="workspace-manager-project-activities-section"
        id="workspace-manager-project-activities-section"
        className="h-full grow overflow-hidden"
      >
        <ProjectActivities
          card={false}
          showTitle={false}
          targetProjectId={targetProjectId}
          targetVirtualLabId={targetVirtualLabId}
          onNavigate={onClose}
        />
      </div>
    );
  }

  if (targetProjectId && targetVirtualLabId) {
    return (
      <div
        data-testid="workspace-manager-project-overview-section"
        id="workspace-manager-project-overview-section"
        className="h-full grow overflow-hidden"
      >
        <ProjectOverviewPanel
          targetProjectId={targetProjectId}
          targetVirtualLabId={targetVirtualLabId}
        />
      </div>
    );
  }

  return null;
}

export type TActiveSection =
  | Extract<TWorkspaceManagerSection, 'overview' | 'members' | 'activities'>
  | 'new';
type Props = {
  activeSection: TActiveSection;
  onClose: () => void;
  targetProjectId?: string;
  targetVirtualLabId?: string;
};
export function ProjectContent({
  activeSection,
  onClose,
  targetProjectId,
  targetVirtualLabId,
}: Props) {
  if (activeSection === 'new') {
    return (
      <div
        data-testid="workspace-manager-project-new-section"
        id="workspace-manager-project-new-section"
        className="h-full grow overflow-hidden"
      >
        <ProjectCreation
          key={`project-creation-${targetVirtualLabId}`}
          fixedVirtualLabId={targetVirtualLabId}
          onClose={onClose}
          showVirtualLabSelect={!targetVirtualLabId}
        />
      </div>
    );
  }

  return (
    <ProjectResolvedContent
      activeSection={activeSection}
      targetProjectId={targetProjectId}
      targetVirtualLabId={targetVirtualLabId}
      onClose={onClose}
    />
  );
}
