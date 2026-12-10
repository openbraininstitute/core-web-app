'use client';

import { useApolloClient, useMutation } from '@apollo/client/react';
import { useRouter } from '@bprogress/next/app';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';

import { tryCatch } from '@/api/utils';
import { unwrapPayload } from '@/api/workspace-manager/errors';
import {
  InviteAcceptDocument,
  InviteLabFirstProjectDocument,
} from '@/api/workspace-manager/gql/graphql';
import { config } from '@/config';
import { Button } from '@/ui/molecules/button';
import { Card, CardDescription } from '@/ui/molecules/card';
import {
  evictAfterAccept,
  getErrorUrl,
  type InvitationInvite,
} from '@/ui/segments/invites/helpers';
import { cn } from '@/utils/css-class';
import { log } from '@/utils/logger';

export function InvitationProcessing({ invite }: { invite: InvitationInvite }) {
  const { data: session } = useSession();
  const inviteToken = useSearchParams().get('token');
  const { push: navigate } = useRouter();
  const client = useApolloClient();
  const [acceptInvite, { loading: isPending }] = useMutation(InviteAcceptDocument);

  const onAccept = async () => {
    const { data: result, error } = await tryCatch(
      acceptInvite({ variables: { input: { token: inviteToken ?? '' } } }).then(({ data }) =>
        unwrapPayload(data?.acceptInvite)
      )
    );
    const accepted = result?.invite;
    if (error || !accepted) {
      log('error', 'error invitation processing', error);
      navigate(getErrorUrl({ error, accessToken: session?.accessToken, inviteToken, invite }));
      return;
    }
    evictAfterAccept(client.cache, accepted);

    const labId = accepted.virtualLabUuid;
    if (accepted.projectUuid) {
      navigate(`${config.ROOT_ROUTE}/${labId}/${accepted.projectUuid}`);
      return;
    }
    // a lab invite: open the lab's first project the caller can see
    const { data: projects } = await tryCatch(
      client.query({
        query: InviteLabFirstProjectDocument,
        variables: { virtualLabUuid: labId },
        fetchPolicy: 'network-only',
      })
    );
    const projectId = projects?.data?.virtualLab?.projects.items.at(0)?.uuid;
    navigate(
      projectId ? `${config.ROOT_ROUTE}/${labId}/${projectId}` : `${config.ROOT_ROUTE}/sync`
    );
  };

  // The invite names no lab, project or inviter: the invitee cannot read them yet.
  const welcomeText = invite.projectUuid ? (
    <div>You have been invited to join a project.</div>
  ) : (
    <div>You have been invited to join a virtual lab.</div>
  );

  return (
    <Card
      borderless
      className={cn(
        'relative z-9999 w-full max-w-2xl bg-white',
        '[box-shadow:12px_12px_45px_0px_#0000001F,-8px_-8px_24px_0px_#FFFFFFD1]'
      )}
    >
      <CardDescription className="flex flex-col items-center gap-4 px-10 select-none">
        <div className="text-primary-9 w-full self-start py-2 text-left text-2xl">
          Welcome to the Open Brain Platform
        </div>
        <div className="text-md border-neutral-2 text-primary-9 w-full border-y py-4 text-xl">
          {welcomeText}
        </div>
        <div className="mt-12 flex justify-center gap-4 text-lg">
          <Button asChild rounded variant="ghost" size="lg" className="h-14 px-10 text-xl">
            <Link href="/app/virtual-lab/sync">Cancel</Link>
          </Button>
          <Button
            rounded
            size="lg"
            onClick={onAccept}
            variant="success"
            type="button"
            className="h-14 px-10 text-xl"
            disabled={isPending}
          >
            Accept
          </Button>
        </div>
      </CardDescription>
    </Card>
  );
}
