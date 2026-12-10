import { LoadingOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';

import { getProfile } from '@/api/workspace-manager/queries/viewer';
import { ErrorMinimal } from '@/ui/molecules/feedback-card';
import { Profile } from '@/ui/segments/profile/sections/profile-form/form';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

export function UserProfile() {
  const { isLoading, data, isError } = useQuery({
    queryKey: workspaceManagerKeys.profile(),
    queryFn: getProfile,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  if (isLoading) {
    return <LoadingOutlined className="text-white" spin />;
  }

  if (isError) {
    return (
      <ErrorMinimal
        title="Profile error"
        description="We were unable to fetch your profile information from our servers. Please refresh the page or try again later. if the issue persists, please contact support at support@openbraininstitute.org."
      />
    );
  }

  return <Profile data={data} />;
}
