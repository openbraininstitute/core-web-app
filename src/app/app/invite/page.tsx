import { redirect } from 'next/navigation';
import { ErrorBoundary } from 'react-error-boundary';

import { tryCatch } from '@/api/utils';
import { InvitePageDocument } from '@/api/workspace-manager/gql/graphql';
import { query } from '@/api/workspace-manager/server';
import { getSession } from '@/auth-fetch';
import { ErrorComponent as SimpleErrorComponent } from '@/components/GenericErrorFallback';
import { InvitationProcessing } from '@/ui/segments/invites';
import { getErrorUrl, InviteErrorCodes } from '@/ui/segments/invites/helpers';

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

  const { data, error } = await tryCatch(
    query({ query: InvitePageDocument, variables: { token } })
  );
  const invite = data?.data?.inviteByToken;

  if (error) {
    return redirect(getErrorUrl({ error, accessToken: session?.accessToken, inviteToken: token }));
  }
  if (!invite) {
    return redirect(`/?errorcode=${InviteErrorCodes.INVALID_LINK}`); // no invite behind the token
  }

  return (
    <ErrorBoundary FallbackComponent={SimpleErrorComponent}>
      <InvitationProcessing invite={invite} />
    </ErrorBoundary>
  );
}
