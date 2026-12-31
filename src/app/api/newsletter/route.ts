import { createHash } from 'crypto';

import { captureException } from '@sentry/nextjs';
import { match } from 'ts-pattern';
import { z } from 'zod';

import { serverConfig as config } from '@/config/server';

const MemberStatus = { Subscribed: 'subscribed', Pending: 'pending' } as const;

const newsletterFormSchema = z.object({
  email: z.email({ error: 'Please enter a valid email address.' }),
  name: z
    .string({ error: 'Please enter a name.' })
    .min(2, { error: 'Please a correct name' })
    .optional(),
  tags: z.array(z.literal('newsletter')).optional(),
});

const ErrorMessageMap = {
  'Invalid Resource': 'Please provide a valid email address.',
  'Forgotten Email Not Subscribed':
    'This email was permanently removed from our list and cannot be re-subscribed here. Please use a different email address.',
  'Member Exists': 'This email is already subscribed to our newsletter.',
  default: 'Adding new email to newsletter audience failed',
};

type ErrorMessageMapType = keyof typeof ErrorMessageMap;
type MailchimpErrorResponse = {
  type: string;
  title: ErrorMessageMapType;
  status: number;
  detail: string;
  instance: string;
};

type RequestBody = {
  email: string;
  name?: string;
  tags?: Array<string>;
};

function getErrorMessage(key: ErrorMessageMapType) {
  return ErrorMessageMap[key] || ErrorMessageMap.default;
}

export async function POST(req: Request) {
  const url = `https://${config.MAILCHIMP_API_SERVER}.api.mailchimp.com/3.0/lists/${config.MAILCHIMP_AUDIENCE_ID}/members`;

  let formValidation: RequestBody | null = null;

  try {
    const { email, name, tags } = (await req.json()) as RequestBody;

    formValidation = await newsletterFormSchema.parseAsync({ email, name, tags });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const issues = error.issues.map((o) => o.message);
      const reason = error.issues.map((o) => ({ path: o.path, message: o.message }));
      captureException(error, {
        tags: { section: 'landing-page', feature: 'newsletter' },
        extra: {
          issues,
          email: formValidation?.email,
        },
      });
      return Response.json(
        {
          message: 'Oops! There was an error subscribing you to the newsletter',
          reason,
        },
        { status: 422 }
      );
    }

    return Response.json(
      {
        message: 'Oops! There was an error subscribing you to the newsletter',
        reason:
          'message' in (error as { message: string }) ? (error as { message: string }).message : '',
      },
      { status: 500 }
    );
  }

  let tags = ['website'];

  if (config.DEPLOYMENT_ENV === 'production') {
    tags.push('prod');
  } else {
    tags.push('test');
  }

  if (formValidation.tags && formValidation.tags.length) {
    tags = [...tags, ...formValidation.tags];
  }

  const subscriberHash = createHash('md5')
    .update(formValidation.email.trim().toLowerCase())
    .digest('hex');
  const mailchimpUri = `${url}/${subscriberHash}`;
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `api_key ${config.MAILCHIMP_API_KEY}`,
  };

  try {
    const lookup = await fetch(`${mailchimpUri}?fields=status`, { headers });
    const memberStatus = lookup.ok ? ((await lookup.json()) as { status: string }).status : null;

    const data = {
      tags,
      email_address: formValidation.email,
      status_if_new: MemberStatus.Pending,
      ...match(memberStatus)
        .with(null, () => ({ merge_fields: { FNAME: formValidation.name } }))
        .with(MemberStatus.Subscribed, MemberStatus.Pending, () => ({}))
        .otherwise(() => ({ status: MemberStatus.Pending })),
    };

    const response =
      lookup.ok || lookup.status === 404
        ? await fetch(mailchimpUri, { method: 'put', headers, body: JSON.stringify(data) })
        : lookup;

    if (response.ok) {
      return Response.json(
        {
          message:
            'Almost done! If you’re not subscribed yet, click the link in the email we sent you.',
        },
        { status: 200 }
      );
    }

    const result = (await response.json()) as MailchimpErrorResponse;

    return Response.json(
      {
        message: getErrorMessage(result.title ?? 'default'),
        reason: result.title ?? null,
      },
      { status: result.status ?? 400 }
    );
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('error sending newsletter email', error);
    captureException(error, {
      tags: { section: 'landing-page', feature: 'newsletter' },
      extra: {
        email: formValidation.email,
      },
    });

    return Response.json(
      {
        message: 'Oops! There was an error subscribing you to the newsletter',
        reason:
          'message' in (error as { message: string }) ? (error as { message: string }).message : '',
      },
      { status: 500 }
    );
  }
}
