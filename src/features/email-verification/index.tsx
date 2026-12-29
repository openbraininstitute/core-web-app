'use client';

import { useState } from 'react';

import { RequestCodeForm } from './request-code-form';
import { VerificationCodeForm } from './verification-code-form';

import type { EmailVerificationProps } from './types';

export function EmailVerification({
  virtualLabId,
  onVerificationComplete,
  classnames,
}: EmailVerificationProps & { classnames?: { codeForm?: string; requestForm?: string } }) {
  const [email, setEmail] = useState<string | null>(null);
  const [codeSent, setCodeSent] = useState(false);

  if (codeSent && email) {
    return (
      <VerificationCodeForm
        virtualLabId={virtualLabId}
        email={email}
        onVerificationComplete={onVerificationComplete}
        classname={classnames?.codeForm}
      />
    );
  }

  return (
    <RequestCodeForm
      virtualLabId={virtualLabId}
      onCodeSent={setCodeSent}
      onEmailChange={setEmail}
      classname={classnames?.requestForm}
    />
  );
}
