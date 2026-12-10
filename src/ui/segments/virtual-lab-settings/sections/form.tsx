'use client';

import { EditOutlined, LoadingOutlined } from '@ant-design/icons';
import { useMutation, useQuery } from '@apollo/client/react';
import { RiRestartLine } from '@remixicon/react';
import { Form } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { z } from 'zod';

import { errorMessage, formFieldErrors, unwrapPayload } from '@/api/workspace-manager/errors';
import {
  LabOverviewDocument,
  UpdateLabOverviewDocument,
} from '@/api/workspace-manager/gql/graphql';
import { useAppNotification } from '@/components/notification';
import { useWorkspaceMembership } from '@/hooks/use-user-membership';
import { messages } from '@/i18n/en/virtual-lab';
import { Button } from '@/ui/molecules/button';
import { ErrorSoft } from '@/ui/molecules/feedback-card';
import { createZodFieldValidator } from '@/ui/segments/contribute/shared/helpers';
import { Label, XInput } from '@/ui/segments/profile/sections/profile-form/elements';
import { GhostRoundedIconButton } from '@/ui/segments/workspaces/space-manager/sections/elements';
import { cn } from '@/utils/css-class';

import type { LabOverviewQuery } from '@/api/workspace-manager/gql/graphql';

export const VirtualLabFormSchema = z.object({
  name: z
    .string({ error: 'Please provide a name!' })
    .trim()
    .min(1, { error: 'Please provide a name!' })
    .max(60, { error: 'Name must be at most 60 characters.' }),
});

export type TVirtualLabFormValues = z.infer<typeof VirtualLabFormSchema>;

type Props = {
  virtualLab: NonNullable<LabOverviewQuery['virtualLab']>;
  virtualLabId: string;
};

function VirtualLabOverviewForm({ virtualLab, virtualLabId }: Props) {
  const { error: errorNotify, success: successNotify } = useAppNotification();
  const { isVirtualLabOwner } = useWorkspaceMembership({ virtualLabId });
  const [form] = Form.useForm<TVirtualLabFormValues>();
  const [isEditing, setIsEditing] = useState(false);

  const initialValues = useMemo(
    (): TVirtualLabFormValues => ({ name: virtualLab.name }),
    [virtualLab.name]
  );

  const formValues = Form.useWatch([], form);
  const isValid = VirtualLabFormSchema.safeParse(formValues ?? initialValues).success;

  useEffect(() => {
    if (!isEditing) {
      form.setFieldsValue({ name: virtualLab.name });
    }
  }, [form, isEditing, virtualLab.name]);

  const [updateLab, { loading: isPending }] = useMutation(UpdateLabOverviewDocument);

  const onSubmit = async (values: TVirtualLabFormValues) => {
    const name = values.name.trim();
    try {
      // The lab comes back in the payload, so the cache (and every screen showing the name)
      // updates itself; the optimistic name is dropped again if the server refuses it.
      const { data } = await updateLab({
        variables: { input: { virtualLabUuid: virtualLabId, name } },
        optimisticResponse: {
          updateVirtualLab: {
            __typename: 'UpdateVirtualLabPayload',
            virtualLab: { __typename: 'VirtualLab', uuid: virtualLabId, name },
            errors: [],
          },
        },
      });
      unwrapPayload(data?.updateVirtualLab);
      successNotify({
        message: messages.RenameVirtualLabSucceedTitle,
        description: messages.RenameVirtualLabSucceedDescription,
        placement: 'topRight',
        key: 'virtual-lab-overview-update-success',
      });
      setIsEditing(false);
    } catch (error) {
      // VIRTUAL_LAB_NAME_TAKEN and BAD_USER_INPUT carry a path: shown under the name field.
      form.setFields(formFieldErrors(error));
      errorNotify({
        message: messages.RenameVirtualLabFailedTitle,
        description: errorMessage(error),
        placement: 'topRight',
        key: 'virtual-lab-overview-update-error',
      });
    }
  };

  const formDisabled = !isEditing || isPending;
  const readOnly = !isEditing;

  return (
    <section className="w-full rounded-2xl bg-white p-7">
      <Form
        id="workspace-manager-virtual-lab-overview-form"
        data-testid="workspace-manager-virtual-lab-overview-form"
        form={form}
        layout="vertical"
        className="profile-form"
        initialValues={initialValues}
        disabled={formDisabled}
        onFinish={onSubmit}
        scrollToFirstError
        autoComplete="false"
        requiredMark={false}
        preserve={false}
        validateTrigger={isEditing ? ['onBlur', 'onChange'] : []}
        rootClassName={cn(
          '[&_.ant-form-item]:mb-0! [&_.ant-form-item-explain-error]:text-sm! ',
          '[&_.ant-form-item-explain-error]:pl-0.5! [&_.ant-form-item-explain-error]:select-none!'
        )}
      >
        <div className="grid grid-cols-1 gap-x-6 gap-y-4">
          <Form.Item
            rules={[
              {
                required: true,
                validator: createZodFieldValidator(VirtualLabFormSchema, 'name', form),
              },
            ]}
            className="[&_.ant-form-item-label]:pb-0!"
            name="name"
            label={<Label title="Name" className="text-primary-9" required />}
          >
            <XInput
              id="vl_overview_name"
              name="vl_overview_name"
              type="text"
              maxLength={60}
              plain={readOnly}
            />
          </Form.Item>
        </div>
        {isVirtualLabOwner && (
          <div className="relative mt-10 min-h-14">
            {isEditing ? (
              <div
                key="virtual-lab-overview-form-actions-edit"
                className="absolute inset-y-0 right-0 flex flex-wrap items-center justify-end gap-3"
              >
                <Button
                  rounded
                  type="button"
                  variant="ghost"
                  size="responsive"
                  className="rounded-full px-8 py-2 text-base font-semibold transition-colors"
                  data-testid="workspace-manager-virtual-lab-overview-cancel"
                  id="workspace-manager-virtual-lab-overview-cancel"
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
                  data-testid="workspace-manager-virtual-lab-overview-update"
                  id="workspace-manager-virtual-lab-overview-update"
                  disabled={isPending || !isValid || !isVirtualLabOwner}
                >
                  <div className="flex items-center gap-2 px-6">
                    {isPending && <LoadingOutlined />}
                    Update
                  </div>
                </Button>
              </div>
            ) : (
              <div
                key="virtual-lab-overview-form-actions-view"
                className="absolute inset-y-0 right-0 flex items-center justify-end"
              >
                <GhostRoundedIconButton
                  size="md"
                  icon={<EditOutlined />}
                  label="Edit information"
                  classNames={{ label: 'text-lg font-semibold' }}
                  data-testid="workspace-manager-virtual-lab-overview-edit"
                  id="workspace-manager-virtual-lab-overview-edit"
                  onClick={() => setIsEditing(true)}
                />
              </div>
            )}
          </div>
        )}
      </Form>
    </section>
  );
}

export function VirtualLabOverview({ virtualLabId }: { virtualLabId: string }) {
  const { data, error, loading, refetch } = useQuery(LabOverviewDocument, {
    variables: { uuid: virtualLabId },
    skip: !virtualLabId,
  });
  const virtualLab = data?.virtualLab;

  if (loading && !virtualLab) {
    return (
      <div className="text-primary-9 flex h-40 items-center justify-center">
        <LoadingOutlined spin />
      </div>
    );
  }

  if (error || !virtualLab) {
    return (
      <ErrorSoft
        title="Unable to load this virtual lab."
        description="We were unable to load this virtual lab. Please try again later."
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
    <div
      className="flex h-full flex-col justify-between"
      data-testid="workspace-manager-virtual-lab-overview-root"
      id="workspace-manager-virtual-lab-overview-root"
    >
      <VirtualLabOverviewForm
        key={virtualLabId}
        virtualLab={virtualLab}
        virtualLabId={virtualLabId}
      />
    </div>
  );
}
