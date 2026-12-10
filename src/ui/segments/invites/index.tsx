'use client';

import { useRouter } from '@bprogress/next/app';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';

import { tryCatch } from '@/api/utils';
import { acceptInvite } from '@/api/workspace-manager/queries/invite';
import { getVirtualLabProjects } from '@/api/workspace-manager/queries/virtual-lab';
import { config } from '@/config';
import { Button } from '@/ui/molecules/button';
import { Card, CardDescription } from '@/ui/molecules/card';
import { getErrorUrl } from '@/ui/segments/invites/helpers';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';
import { cn } from '@/utils/css-class';
import { log } from '@/utils/logger';

import type { TInvite } from '@/api/workspace-manager/types/schema';

export function InvitationProcessing({ invite }: { invite: TInvite }) {
  const { data: session } = useSession();
  const inviteToken = useSearchParams().get('token');
  const { push: navigate } = useRouter();
  const queryClient = useQueryClient();

  const { isPending, mutate } = useMutation({
    mutationFn: () => acceptInvite({ body: { token: inviteToken ?? '' } }),
    onError(error) {
      log('error', 'error invitation processing', error);
      navigate(getErrorUrl({ error, accessToken: session?.accessToken, inviteToken, invite }));
    },
    async onSuccess({ invite: accepted }) {
      await queryClient.invalidateQueries({ queryKey: workspaceManagerKeys.me() });
      if (!accepted) {
        navigate(`${config.ROOT_ROUTE}/sync`);
        return;
      }
      const labId = accepted.virtualLabUuid;
      if (accepted.projectUuid) {
        navigate(`${config.ROOT_ROUTE}/${labId}/${accepted.projectUuid}`);
        return;
      }
      const { data: projects } = await tryCatch(
        getVirtualLabProjects({ virtualLabId: labId, limit: 1 })
      );
      const projectId = projects?.items.at(0)?.uuid;
      navigate(
        projectId ? `${config.ROOT_ROUTE}/${labId}/${projectId}` : `${config.ROOT_ROUTE}/sync`
      );
    },
  });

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
            onClick={() => mutate()}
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
