import {
  errorMessage,
  fieldErrors,
  PayloadError,
  unwrapPayload,
} from '@/api/workspace-manager/errors';
import { UpdateProfileDocument } from '@/api/workspace-manager/gql/graphql';
import { useWorkspaceMutation } from '@/api/workspace-manager/hooks';

import type { NotificationInstance } from 'antd/es/notification/interface';
import type { TProfileFormData } from './types';

const FORM_FIELD: Record<string, keyof TProfileFormData> = {
  firstName: 'first_name',
  lastName: 'last_name',
  email: 'email',
  country: 'country',
  street: 'street',
  postalCode: 'postal_code',
  locality: 'locality',
  region: 'region',
};

export function profileFieldErrors(error: unknown) {
  return fieldErrors(error).flatMap(({ name, errors }) => {
    const field = FORM_FIELD[String(name.at(-1))];
    return field ? [{ name: field, errors }] : [];
  });
}

export function useSubmitCallback(
  errorNotify: NotificationInstance['error'],
  successNotify: NotificationInstance['success']
) {
  const [updateProfile, { loading }] = useWorkspaceMutation(UpdateProfileDocument);

  const mutateAsync = async (values: TProfileFormData) => {
    try {
      const { data } = await updateProfile({
        variables: {
          input: {
            firstName: values.first_name,
            lastName: values.last_name,
            email: values.email,
            country: values.country,
            address: {
              street: values.street,
              postalCode: values.postal_code,
              locality: values.locality,
              region: values.region,
            },
            syncBillingAddress: values.sync_billing_address,
          },
        },
      });
      unwrapPayload(data?.updateProfile);
      successNotify({
        message: 'Your profile information has been successfully updated',
        placement: 'topRight',
        key: 'profile-update-success',
      });
    } catch (error) {
      errorNotify({
        message:
          error instanceof PayloadError && error.has('PROFILE_EMAIL_TAKEN')
            ? errorMessage(error)
            : 'Unable to save your profile changes due to a server error.\nPlease verify your information and try submitting again.',
        placement: 'topRight',
        key: 'profile-update-error',
      });
      throw error;
    }
  };

  return { mutateAsync, isPending: loading };
}
