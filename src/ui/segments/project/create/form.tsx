'use client';

import { LoadingOutlined, PlusOutlined } from '@ant-design/icons';
import { useApolloClient, useMutation, useQuery } from '@apollo/client/react';
import { Form, Input, Select } from 'antd';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { PayloadError, unwrapPayload } from '@/api/workspace-manager/errors';
import {
  ProjectCreationCreateDocument,
  ProjectCreationLabsDocument,
  ProjectCreationNameAvailableDocument,
} from '@/api/workspace-manager/gql/graphql';
import { useAppNotification } from '@/components/notification';
import { config } from '@/config';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Label, XInput } from '@/ui/segments/profile/sections/profile-form/elements';
import { makeTriggerWorkspaceConfigurationClickEvent } from '@/ui/segments/workspaces/space-manager/event';
import { useSetRecentWorkspace } from '@/ui/segments/workspaces/space-manager/recent-workspace';
import { GhostRoundedIconButton } from '@/ui/segments/workspaces/space-manager/sections/elements';
import { cn } from '@/utils/css-class';

type ProjectCreationFormValues = { name: string; description?: string; virtual_lab_id: string };

export function CreationForm({
  fixedVirtualLabId,
  showVirtualLabSelect,
}: {
  fixedVirtualLabId?: string;
  showVirtualLabSelect?: boolean;
}) {
  const { virtualLabId } = useWorkspace();
  const selectedVirtualLabId = fixedVirtualLabId ?? virtualLabId;

  const { success: notifySuccess, error: notifyError } = useAppNotification();
  const client = useApolloClient();

  const { push: navigate } = useRouter();
  const [form] = Form.useForm<ProjectCreationFormValues>();

  useEffect(() => {
    if (!showVirtualLabSelect && selectedVirtualLabId) {
      form.setFieldsValue({ virtual_lab_id: selectedVirtualLabId });
    }
  }, [form, showVirtualLabSelect, selectedVirtualLabId]);

  const { data: labsData, loading: virtualLabsLoading } = useQuery(ProjectCreationLabsDocument, {
    skip: !showVirtualLabSelect,
  });
  const virtualLabs = labsData?.virtualLabs.items;

  const setRecentWorkspace = useSetRecentWorkspace();

  const [createProject, { loading: isPending }] = useMutation(ProjectCreationCreateDocument);

  const mutateAsync = async (values: ProjectCreationFormValues) => {
    const virtualLabUuid = values.virtual_lab_id;
    try {
      const { data } = await createProject({
        variables: {
          input: { virtualLabUuid, name: values.name, description: values.description || null },
        },
        // The lab gained a project and the caller a membership: the screens showing them read
        // them again.
        update: (cache) => {
          const lab = cache.identify({ __typename: 'VirtualLab', uuid: virtualLabUuid });
          cache.evict({ id: lab, fieldName: 'projects' });
          cache.evict({ id: lab, fieldName: 'projectCount' });
          const viewer = cache.identify({ __typename: 'Viewer' });
          cache.evict({ id: viewer, fieldName: 'projects' });
          cache.evict({ id: viewer, fieldName: 'memberships' });
          cache.gc();
        },
      });
      const project = unwrapPayload(data?.createProject).project;
      if (!project) return;
      setRecentWorkspace(project.virtualLabUuid, project.uuid);
      notifySuccess({
        message: `Your Project ${values.name} has been created successfully and is now ready to use.`,
        placement: 'topRight',
      });
      makeTriggerWorkspaceConfigurationClickEvent({
        on: false,
        data: null,
        type: null,
      });
      navigate(`${config.ROOT_ROUTE}/${project.virtualLabUuid}/${project.uuid}`);
    } catch (error) {
      notifyError({
        message: 'Error creating project',
        description:
          error instanceof PayloadError && error.has('PROJECT_LIMIT_REACHED')
            ? 'You have reached the maximum number of projects allowed. Please delete an existing project or contact support for more details.'
            : 'Project creation failed. Please check your details and try again.',
        placement: 'topRight',
        key: 'create-project-error',
      });
    }
  };

  const onFormSubmit = async (values: ProjectCreationFormValues) => {
    const virtual_lab_id = showVirtualLabSelect
      ? values.virtual_lab_id
      : (selectedVirtualLabId ?? values.virtual_lab_id);
    if (!virtual_lab_id) return;
    await mutateAsync({ ...values, virtual_lab_id });
  };

  const [validName, setValidName] = useState<{
    loading: boolean;
    status: 'valid' | 'non-valid' | null;
  }>({
    loading: false,
    status: null,
  });
  const nameRef = useRef<string | null>(null);

  const values = Form.useWatch([], form);
  const hasErrors = form.getFieldsError().some(({ errors }) => errors.length > 0);
  const resolvedVirtualLabId = showVirtualLabSelect
    ? values?.virtual_lab_id
    : (selectedVirtualLabId ?? values?.virtual_lab_id);
  const requiredFilled = !!values?.name?.trim() && !!resolvedVirtualLabId;
  const submittable = requiredFilled && !hasErrors && validName.status === 'valid';

  return (
    <Form
      name="project-creation-flow"
      form={form}
      layout="vertical"
      onFinish={onFormSubmit}
      className="flex h-full flex-col p-2"
      requiredMark={false}
      validateTrigger={['onChange']}
      initialValues={{
        name: '',
        description: '',
        virtual_lab_id: undefined,
      }}
      disabled={isPending}
    >
      <div className="relative flex flex-col">
        {showVirtualLabSelect ? (
          <Form.Item
            label={<Label title="Virtual Lab" className="text-primary-9" required />}
            name="virtual_lab_id"
            className="w-full"
            rules={[{ required: true, message: 'Please select a virtual lab' }]}
          >
            <Select
              showSearch
              loading={virtualLabsLoading}
              placeholder="Select virtual lab"
              optionFilterProp="label"
              size="large"
              className={cn(
                '[&_.ant-select-selector]:bg-white! [&_.ant-select-selector]:rounded-lg [&_.ant-select-selector]:border-gray-300!',
                '[&_.ant-select-selector]:rounded-gray-200!',
                '[&_.ant-select-selector]:border-b! [&_.ant-select-selection-placeholder]:text-primary-9!',
                '[&_.ant-select-selection-item]:text-primary-9!',
                'placeholder:text-gray-400! placeholder:text-sm! placeholder:font-light!'
              )}
              options={(virtualLabs ?? []).map((lab) => ({
                label: lab.name,
                value: lab.uuid,
              }))}
            />
          </Form.Item>
        ) : (
          <Form.Item name="virtual_lab_id" hidden>
            <Input type="hidden" />
          </Form.Item>
        )}
        <Form.Item
          validateDebounce={800}
          label={<Label title="Project&#39;s Name" className="text-primary-9" required />}
          name="name"
          className="w-full"
          dependencies={['virtual_lab_id']}
          rules={[
            { required: true, message: 'Please enter project name' },
            {
              max: 60,
              message: 'Project name cannot exceed 60 characters',
            },
            {
              validator: async (_rule: unknown, name: string) => {
                if (!name?.trim()) {
                  setValidName({ loading: false, status: 'non-valid' });
                  return Promise.reject();
                }
                const virtualLabIdForCheck = showVirtualLabSelect
                  ? form.getFieldValue('virtual_lab_id')
                  : (selectedVirtualLabId ?? form.getFieldValue('virtual_lab_id'));

                if (!virtualLabIdForCheck) {
                  setValidName({ loading: false, status: 'non-valid' });
                  return Promise.reject(new Error('Please select a virtual lab first.'));
                }

                const validationCacheKey = `${virtualLabIdForCheck}::${name.trim()}`;
                if (validationCacheKey === nameRef.current) {
                  return Promise.resolve();
                }

                setValidName({ loading: true, status: null });
                try {
                  const { data } = await client.query({
                    query: ProjectCreationNameAvailableDocument,
                    variables: { virtualLabUuid: virtualLabIdForCheck, name },
                    fetchPolicy: 'network-only',
                  });
                  if (!data?.projectNameAvailable) {
                    setValidName({ loading: false, status: 'non-valid' });
                    return Promise.reject(new Error('This project name is already taken.'));
                  }
                  nameRef.current = validationCacheKey;
                  setValidName({ loading: false, status: 'valid' });
                  return Promise.resolve();
                } catch (err) {
                  nameRef.current = null;
                  setValidName({ loading: false, status: 'non-valid' });
                  throw err instanceof Error
                    ? err
                    : new Error('Unable to verify project name. Please try again.');
                }
              },
            },
          ]}
        >
          <XInput
            autoComplete="off"
            data-testid="project-creation-name"
            size="large"
            maxLength={60}
            placeholder="Enter your project's name here..."
            className={cn(
              '[&_.ant-input]:placeholder:text-sm! [&_.ant-input]:placeholder:text-gray-400! [&_.ant-input]:placeholder:font-light'
            )}
            suffix={
              <LoadingOutlined
                className={cn(
                  'text-primary-4 text-base',
                  validName.loading ? 'visible' : 'invisible'
                )}
              />
            }
          />
        </Form.Item>
        <Form.Item
          label={<Label title="Description" className="text-primary-9" />}
          name="description"
          rules={[
            {
              max: 600,
              message: 'Project description cannot exceed 600 characters',
            },
          ]}
        >
          <Input.TextArea
            rows={4}
            autoComplete="off"
            data-testid="project-creation-description"
            size="large"
            className={cn(
              'border-gray-300 rounded-lg px-3 text-primary-9! focus:ring-0',
              'focus:border-gray-300 hover:border-gray-300 focus:border-b-2',
              'focus-within:border-gray-300! focus-within:border-b-2! focus-within:ring-0!',
              '[&.ant-input-status-error]:border-0! [&.ant-input-status-error]:border-b-2! [&.ant-input-status-error]:border-red-300!',
              'bg-white! focus-within:text-primary-9! [&.ant-input-status-error]:focus:ring-0!',
              'placeholder:text-gray-400! placeholder:text-sm! placeholder:font-light!',
              'disabled:opacity-40'
            )}
            placeholder="Write your description here"
          />
        </Form.Item>
      </div>
      <div className="mt-4 flex w-full items-end justify-end gap-3">
        <GhostRoundedIconButton
          label="Create project"
          disabled={isPending || !submittable}
          onClick={() => form.submit()}
          icon={isPending ? <LoadingOutlined spin /> : <PlusOutlined />}
          classNames={{
            root: 'bg-primary-9 text-white hover:bg-primary-8 group',
            label: 'text-white',
            iconWrapper: 'bg-primary-9 text-white! group-hover:bg-primary-8!',
          }}
          data-testid="create-project-btn"
        />
      </div>
    </Form>
  );
}
