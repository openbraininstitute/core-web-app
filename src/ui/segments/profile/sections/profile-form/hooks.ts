import { useMutation, useQueryClient } from '@tanstack/react-query';

import { errorMessage, fieldErrors, isProblem } from '@/api/workspace-manager/errors';
import { updateProfile } from '@/api/workspace-manager/queries/viewer';
import { ErrorCode } from '@/api/workspace-manager/types/schema';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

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

/** Server field errors renamed to the profile form's field names. */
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
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: TProfileFormData) =>
      updateProfile({
        body: {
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
      }),
    onSuccess: () => {
      successNotify({
        message: 'Your profile information has been successfully updated',
        placement: 'topRight',
        key: 'profile-update-success',
      });
    },
    onError: (error) => {
      errorNotify({
        message: isProblem(error, ErrorCode.ProfileEmailTaken)
          ? errorMessage(
              error,
              'We’re unable to update your profile with this email address. Please make sure the email is correct or try another one.'
            )
          : 'Unable to save your profile changes due to a server error.\nPlease verify your information and try submitting again.',
        placement: 'topRight',
        key: 'profile-update-error',
      });
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: workspaceManagerKeys.profile() });
    },
  });
}
