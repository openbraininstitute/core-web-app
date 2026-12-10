import { redirect } from 'next/navigation';
import { ErrorBoundary } from 'react-error-boundary';

import { tryCatch } from '@/api/utils';
import { lookupInvite } from '@/api/workspace-manager/queries/invite';
import { getSession } from '@/auth-fetch';
import { ErrorComponent as SimpleErrorComponent } from '@/components/GenericErrorFallback';
import { InvitationProcessing } from '@/ui/segments/invites';
import { getErrorUrl } from '@/ui/segments/invites/helpers';

import type { ServerSideComponentProp } from '@/types/common';

export default async function InvitePage({
  searchParams,
}: ServerSideComponentProp<null, { token: string | null }>) {
  const session = await getSession();
  const params = await searchParams;
  const { token } = params;
  if (!session?.accessToken || !token) {
    redirect(
      getErrorUrl({
        error: null,
        accessToken: session?.accessToken,
        inviteToken: token,
      })
    );
  }

  const { data: invite, error } = await tryCatch(lookupInvite({ token }));

  if (error || !invite) {
    return redirect(getErrorUrl({ error, accessToken: session?.accessToken, inviteToken: token }));
  }

  return (
    <ErrorBoundary FallbackComponent={SimpleErrorComponent}>
      <InvitationProcessing invite={invite} />
    </ErrorBoundary>
  );
}
