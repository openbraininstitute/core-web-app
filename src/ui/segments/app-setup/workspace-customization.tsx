'use client';

import {
  CheckCircleFilled,
  CloseCircleFilled,
  EditOutlined,
  LoadingOutlined,
  RightOutlined,
} from '@ant-design/icons';
import { useApolloClient, useMutation } from '@apollo/client/react';
import { useRouter } from '@bprogress/next/app';
import { Form } from 'antd';
import { type ComponentProps, type ReactNode, useEffect, useState, useTransition } from 'react';
import z from 'zod';

import { errorMessage, unwrapPayload } from '@/api/workspace-manager/errors';
import {
  WorkspaceSetupLabNameAvailableDocument,
  WorkspaceSetupProjectNameAvailableDocument,
  WorkspaceSetupRecentWorkspaceDocument,
  WorkspaceSetupRenameLabDocument,
  WorkspaceSetupRenameProjectDocument,
} from '@/api/workspace-manager/gql/graphql';
import { useAppNotification } from '@/components/notification';
import { config } from '@/config';
import { useDefaultBreakpoint } from '@/ui/hooks/create-break-point';
import { Button } from '@/ui/molecules/button';
import { Card, CardContent } from '@/ui/molecules/card';
import { Input } from '@/ui/molecules/input';
import { cn } from '@/utils/css-class';
import { log } from '@/utils/logger';
import { HydrateWrapper } from '@/wrappers/hydrate-wrapper';

export type Props = {
  virtualLabId: string;
  virtualLabName: string;
  projectName: string;
  projectId: string;
};

type NameCheck = (name: string) => Promise<boolean>;

const nameSchema = (subject: string) =>
  z
    .string({ message: `Please enter your ${subject} name` })
    .min(2, { message: `Please enter your ${subject} name` })
    .max(80, { message: `Please enter your ${subject} name` });

/** The name rules plus a server check that the name is free. */
const withAvailability = (
  schema: z.ZodString,
  isAvailable: NameCheck,
  messages: { taken: string; failed: string }
) =>
  schema.superRefine(async (name, ctx) => {
    try {
      if (!(await isAvailable(name))) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: messages.taken });
      }
    } catch {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: messages.failed });
    }
  });

export const FinalFormSchema = z.object({
  virtual_lab_name: nameSchema('virtual lab'),
  project_name: nameSchema('project'),
});

type FinalFormType = z.infer<typeof FinalFormSchema>;

function CustomInput({
  value = '',
  disabled = false,
  onEdit,
  name,
  extra,
  ...rest
}: ComponentProps<'input'> & {
  extra?: ReactNode;
  onEdit?: () => void;
}) {
  const form = Form.useFormInstance();
  const field = Form.useWatch(name, form);
  const hasError = !!form.getFieldError(name).length;
  const validating = form.isFieldValidating(name);

  return (
    <div className="relative">
      <Input
        value={value}
        disabled={disabled}
        className={cn(
          'border-neutral-1 text-primary-9! h-auto rounded-full bg-white py-2.5! pr-10 pl-4 shadow-sm md:text-base lg:py-3 lg:text-lg',
          'placeholder:text-sm placeholder:font-light disabled:font-black disabled:opacity-70',
          'focus-visible:text-primary-9! font-black! focus-visible:font-bold!'
        )}
        {...rest}
      />
      <span className="absolute top-1/2 right-5 -translate-y-1/2 transform">
        {(() => {
          if (disabled) {
            return (
              <EditOutlined
                className="text-neutral-3! hover:text-primary-7! cursor-pointer"
                onClick={onEdit}
              />
            );
          }
          if (!validating && field && !hasError) {
            return <CheckCircleFilled className="text-lg text-green-500" />;
          }
          if (hasError && !validating) {
            return <CloseCircleFilled className="text-lg text-red-500" />;
          }
          if (extra) {
            return extra;
          }
          return null;
        })()}
      </span>
    </div>
  );
}

export function WorkspaceCustomization({
  virtualLabId,
  projectId,
  virtualLabName,
  projectName,
}: Props) {
  const breakpoint = useDefaultBreakpoint();
  const { error: notifyError } = useAppNotification();
  const { replace } = useRouter();
  const [isTransitioning, startTransition] = useTransition();
  const [editableField, setEditableField] = useState<{
    virtual_lab_name: boolean;
    project_name: boolean;
  }>({
    virtual_lab_name: false,
    project_name: false,
  });
  const [form] = Form.useForm();
  const [submittable, setSubmittable] = useState<boolean>(true);

  useEffect(() => {
    if (!editableField.project_name && !editableField.virtual_lab_name) {
      setSubmittable(true);
      return;
    }

    if (editableField.project_name || editableField.virtual_lab_name) {
      form
        .validateFields({ validateOnly: true })
        .then(() => setSubmittable(true))
        .catch(() => setSubmittable(false));
    }
  }, [form, editableField]);

  const handleEdit = (fieldName: keyof typeof editableField) => {
    setEditableField((prev) => ({
      ...prev,
      [fieldName]: true,
    }));
  };

  const client = useApolloClient();
  const [renameLab, renameLabState] = useMutation(WorkspaceSetupRenameLabDocument);
  const [renameProject, renameProjectState] = useMutation(WorkspaceSetupRenameProjectDocument);
  const [setRecentWorkspace] = useMutation(WorkspaceSetupRecentWorkspaceDocument);

  const virtualLabNameSchema = withAvailability(
    nameSchema('virtual lab'),
    async (name) =>
      (
        await client.query({
          query: WorkspaceSetupLabNameAvailableDocument,
          variables: { name },
          fetchPolicy: 'no-cache',
        })
      ).data?.virtualLabNameAvailable === true,
    {
      taken: 'Another virtual lab with same name already exists, Please use a different name.',
      failed: 'Failed to validate virtual lab name',
    }
  );
  const projectNameSchema = withAvailability(
    nameSchema('project'),
    async (name) =>
      (
        await client.query({
          query: WorkspaceSetupProjectNameAvailableDocument,
          variables: { virtualLabUuid: virtualLabId, name },
          fetchPolicy: 'no-cache',
        })
      ).data?.projectNameAvailable === true,
    {
      taken: 'You already have a project with this name',
      failed: 'Failed to validate project name',
    }
  );

  const onSubmitForm = async (values: FinalFormType) => {
    if (editableField.virtual_lab_name) {
      try {
        const { data } = await renameLab({
          variables: { input: { virtualLabUuid: virtualLabId, name: values.virtual_lab_name } },
        });
        unwrapPayload(data?.updateVirtualLab);
      } catch (error) {
        notifyError({
          message: <h2 className="text-primary-9">{values.virtual_lab_name}</h2>,
          description: <p className="text-primary-9">{errorMessage(error)}</p>,
          placement: 'topRight',
          key: 'virtual-lab-name-update-error',
        });
        return;
      }
    }
    if (editableField.project_name) {
      try {
        const { data } = await renameProject({
          variables: {
            input: {
              virtualLabUuid: virtualLabId,
              projectUuid: projectId,
              name: values.project_name,
            },
          },
        });
        unwrapPayload(data?.updateProject);
      } catch (error) {
        notifyError({
          message: <h2 className="text-primary-9">{values.project_name}</h2>,
          description: <p className="text-primary-9">{errorMessage(error)}</p>,
        });
        return;
      }
    }
    try {
      const { data } = await setRecentWorkspace({
        variables: { input: { virtualLabUuid: virtualLabId, projectUuid: projectId } },
      });
      unwrapPayload(data?.setRecentWorkspace);
    } catch (error) {
      // Not worth blocking the user: the next sign-in opens the first project instead.
      log('error', error);
    }

    startTransition(() => {
      replace(`${config.ROOT_ROUTE}/${virtualLabId}/${projectId}`, {
        showProgress: true,
      });
    });
  };

  const pending = renameProjectState.loading || renameLabState.loading || isTransitioning;
  const disabled = pending || !submittable;

  return (
    <HydrateWrapper>
      <div className="w-full max-w-md space-y-2">
        <div className="text-neutral-2 flex items-center justify-center gap-2 select-none">
          <span className="text-[#8C8C8C]">Account</span>
          <RightOutlined className="text-sm" />
          <span className="text-primary-9 font-bold">Virtual Lab</span>
        </div>
        <Card className="flex w-full flex-col bg-transparent shadow-none backdrop-blur-sm">
          <div className="mx-auto mb-2 flex w-full max-w-sm items-start justify-center gap-3 px-1.5">
            <CheckCircleFilled className="mt-1.5 shrink-0 text-green-600" />
            <p className="text-primary-9 text-left">
              Congratulations! Your virtual lab{' '}
              <strong className="font-bold">{virtualLabName}</strong> has been created. We have
              created for you your first project. It means that you are ready to go!
            </p>
          </div>
          <CardContent>
            <Form<FinalFormType>
              form={form}
              name="final-form-flow-step"
              layout="vertical"
              className={cn(
                'relative flex h-full grow flex-col px-4 py-2 [&_.ant-form-item-explain-error]:pl-2',
                '[&_.ant-form-item-explain-error]:text-sm xl:[&_.ant-form-item-explain-error]:text-base',
                '[&_.ant-form-item-label]:pb-0!'
              )}
              requiredMark={false}
              initialValues={{
                virtual_lab_name: virtualLabName,
                project_name: projectName,
              }}
              onFinish={onSubmitForm}
              validateTrigger={['onChange']}
            >
              <Form.Item
                validateDebounce={500}
                validateTrigger={['onChange']}
                name="virtual_lab_name"
                className="flex-1"
                label={<span className="block text-sm text-[#8C8C8C]">Virtual lab name</span>}
                rules={[
                  {
                    validator: async (_rule, value: string) => {
                      if (value.trim() !== virtualLabName) {
                        try {
                          await virtualLabNameSchema.parseAsync(value);
                        } catch (error) {
                          return Promise.reject(
                            error instanceof z.ZodError
                              ? error.issues.at(0)?.message
                              : 'Virtual lab name is required !'
                          );
                        }
                        return Promise.resolve();
                      }
                    },
                  },
                ]}
              >
                <CustomInput
                  placeholder="Enter your virtual lab name"
                  disabled={!editableField.virtual_lab_name}
                  onEdit={() => handleEdit('virtual_lab_name')}
                  name="virtual_lab_name"
                  extra={
                    renameLabState.loading ? (
                      <LoadingOutlined />
                    ) : renameLabState.data?.updateVirtualLab.virtualLab ? (
                      <CheckCircleFilled className="text-secondary-3" />
                    ) : null
                  }
                />
              </Form.Item>
              <Form.Item
                validateDebounce={500}
                validateTrigger={['onChange']}
                name="project_name"
                className="flex-1"
                label={<span className="block text-sm text-[#8C8C8C]">Project name</span>}
                rules={[
                  {
                    validator: async (_rule, value: string) => {
                      if (value.trim() !== projectName) {
                        try {
                          await projectNameSchema.parseAsync(value);
                        } catch (error) {
                          return Promise.reject(
                            error instanceof z.ZodError
                              ? error.issues.at(0)?.message
                              : 'Project name is required !'
                          );
                        }
                        return Promise.resolve();
                      }
                    },
                  },
                ]}
              >
                <CustomInput
                  placeholder="Enter your project name"
                  disabled={!editableField.project_name}
                  name="project_name"
                  onEdit={() => handleEdit('project_name')}
                  extra={
                    renameProjectState.loading ? (
                      <LoadingOutlined />
                    ) : renameProjectState.data?.updateProject.project ? (
                      <CheckCircleFilled className="text-secondary-3" />
                    ) : null
                  }
                />
              </Form.Item>
              <Form.Item className="mt-5">
                <Button
                  rounded
                  variant="success"
                  size={breakpoint === 'xl' ? 'lg' : 'md'}
                  type="submit"
                  className="disabled:bg-neutral-1 disabled:text-neutral-4! w-full px-8! py-6! font-bold hover:text-white"
                  disabled={disabled}
                >
                  <div className="flex items-center justify-center gap-3.5">
                    <span>Go to project</span>
                    {pending && <LoadingOutlined spin />}
                  </div>
                </Button>
              </Form.Item>
            </Form>
          </CardContent>
        </Card>
      </div>
    </HydrateWrapper>
  );
}
