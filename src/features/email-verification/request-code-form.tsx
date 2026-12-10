'use client';
import { LoadingOutlined } from '@ant-design/icons';
import { RiMailSendLine } from '@remixicon/react';
import { Form, Statistic } from 'antd';
import { useMemo, useState } from 'react';

import {
  EmailVerificationStateDocument,
  EmailVerificationStatus,
  RequestEmailVerificationCodeDocument,
} from '@/api/workspace-manager/gql/graphql';
import { useWorkspaceMutation, useWorkspaceQuery } from '@/api/workspace-manager/hooks';
import { Button } from '@/ui/molecules/button';
import { Input } from '@/ui/molecules/input';
import { createZodFieldValidator } from '@/ui/segments/contribute/shared';
import { cn } from '@/utils/css-class';
import { log } from '@/utils/logger';

import { emailSchema, POLL_INTERVAL } from './constants';

const { Timer } = Statistic;

type RequestCodeFormProps = {
  virtualLabId: string;
  onCodeSent: (value: boolean) => void;
  onEmailChange: (email: string) => void;
  classname?: string;
};

export function RequestCodeForm({
  virtualLabId,
  onCodeSent,
  onEmailChange,
  classname,
}: RequestCodeFormProps) {
  const [form] = Form.useForm();
  const email = Form.useWatch('email', form);

  const isValidEmail = !!email && emailSchema.safeParse({ email }).success;

  const { data: state, refetch } = useWorkspaceQuery(EmailVerificationStateDocument, {
    variables: { virtualLabUuid: virtualLabId, email },
    skip: !isValidEmail,
    pollInterval: POLL_INTERVAL,
  });
  const [requestCode, { loading: isPending }] = useWorkspaceMutation(
    RequestEmailVerificationCodeDocument
  );

  const generateNewCode = async ({ email: nextEmail }: { email: string }) => {
    try {
      const { data } = await requestCode({
        variables: { input: { virtualLabUuid: virtualLabId, email: nextEmail } },
      });
      if (data?.requestEmailVerificationCode.status === EmailVerificationStatus.CodeSent)
        onCodeSent(true);
    } catch (error) {
      log('error', 'Failed to request a verification code', error);
    }
    if (isValidEmail) refetch(); // after both paths; no `finally` (React Compiler)
  };

  const initiateStatus = state?.emailVerificationState.request;
  const isLocked = initiateStatus?.status === EmailVerificationStatus.Locked;
  const [currentTime] = useState(() => Date.now());
  const lockDeadline = useMemo(
    () => currentTime + (initiateStatus?.remainingSeconds ?? 0) * 1000,
    [currentTime, initiateStatus?.remainingSeconds]
  );

  return (
    <div
      id="request-code-form"
      data-testid="request-code-form"
      className={cn('text-primary-9 w-full px-2', classname)}
    >
      <h4 className="text-lg font-bold" data-testid="credit-verification-heading">
        Verify your email to continue
      </h4>
      <p className="text-base font-light">
        We'll send a one-time code to your email. Enter it to confirm your identity and proceed with
        your purchase
      </p>
      <div className="w-full mx-auto flex items-center justify-center mt-5!">
        <Form
          form={form}
          name="basic"
          labelCol={{ span: 8 }}
          wrapperCol={{ span: 16 }}
          style={{ maxWidth: 600 }}
          onFieldsChange={(changed) => {
            const name = changed.at(0)?.name;
            if (Array.isArray(name) && name[0] === 'email') {
              onEmailChange(changed[0]?.value);
            }
          }}
          autoComplete="off"
          onFinish={generateNewCode}
          className="w-full mx-auto relative"
        >
          <Form.Item
            name="email"
            className={cn(
              'border border-gray-200 rounded-full w-full',
              '[&_.ant-row]:w-full [&_.ant-row]:relative',
              '[&_.ant-form-item-row]:w-full! [&_.ant-form-item-row]:flex!',
              '[&_.ant-form-item-control]:max-w-full! [&_.ant-form-item-control]:flex!',
              '[&_.ant-form-item-control-input-content]:w-full!',
              '[&_.ant-form-item-control-input]:w-full!'
            )}
            rules={[
              {
                required: true,
                validator: createZodFieldValidator(emailSchema, 'email', form),
              },
            ]}
          >
            <Input
              data-testid="purchase-email"
              className={cn(
                'h-12 border-none focus-visible:ring-0 pr-52! w-full placeholder:text-white/80',
                'text-primary-8! font-semibold text-lg! rounded-full',
                '[&:-webkit-autofill]:rounded-full'
              )}
              placeholder="Enter the reference email"
              disabled={isLocked}
            />
          </Form.Item>
          <Button
            rounded
            variant="outline"
            className={cn(
              'absolute right-1.5 top-[calc(50%-12px)] -translate-y-1/2 border-gray-200',
              'hover:border-gray-400 hover:bg-primary-8 hover:text-white group'
            )}
            disabled={isLocked}
            data-testid="send-verification-email-btn"
          >
            {isPending ? (
              <LoadingOutlined />
            ) : (
              <RiMailSendLine className="text-primary-8 group-hover:text-white" />
            )}
            <span>Send verification email</span>
          </Button>
        </Form>
      </div>
      {isLocked && (
        <div className="flex flex-col items-center justify-center">
          <p>Too many attempts. Please wait before trying again ⏳</p>
          <Timer
            className="text-white"
            type="countdown"
            value={lockDeadline}
            valueStyle={{ color: 'white' }}
            onFinish={() => refetch()}
          />
        </div>
      )}
    </div>
  );
}
