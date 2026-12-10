import { useMutation } from '@apollo/client/react';

import {
  errorMessage,
  formFieldErrors,
  PayloadError,
  unwrapPayload,
} from '@/api/workspace-manager/errors';
import { UpdateProfileDocument } from '@/api/workspace-manager/gql/graphql';

import type { NotificationInstance } from 'antd/es/notification/interface';
import type { TProfileFormData } from './types';

/** API input field → form field. Address fields arrive as `address.street` etc. */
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

/** Field errors of a refused update, named as the form names its fields. */
export function profileFieldErrors(error: unknown) {
  return formFieldErrors(error).flatMap(({ name, errors }) => {
    const field = FORM_FIELD[String(name.at(-1))];
    return field ? [{ name: field, errors }] : [];
  });
}

/** Rejects after notifying, so the caller keeps the form open; field errors are on the error. */
export function useSubmitCallback(
  errorNotify: NotificationInstance['error'],
  successNotify: NotificationInstance['success']
) {
  const [updateProfile, { loading }] = useMutation(UpdateProfileDocument);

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
      // The answer's profile updates the cached one (keyed by uuid).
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
