import { LoadingOutlined } from '@ant-design/icons';

import { UserProfileDocument } from '@/api/workspace-manager/gql/graphql';
import { useWorkspaceQuery } from '@/api/workspace-manager/hooks';
import { ErrorMinimal } from '@/ui/molecules/feedback-card';
import { Profile } from '@/ui/segments/profile/sections/profile-form/form';

export function UserProfile() {
  const { loading: isLoading, data, error } = useWorkspaceQuery(UserProfileDocument);

  if (isLoading) {
    return <LoadingOutlined className="text-white" spin />;
  }

  if (error) {
    return (
      <ErrorMinimal
        title="Profile error"
        description="We were unable to fetch your profile information from our servers. Please refresh the page or try again later. if the issue persists, please contact support at support@openbraininstitute.org."
      />
    );
  }

  return <Profile data={data?.viewer.profile ?? undefined} />;
}
