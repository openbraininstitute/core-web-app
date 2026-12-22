import { NextRequest, NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { proxy } from '@/proxy';

const { authMiddlewareMock } = vi.hoisted(() => ({ authMiddlewareMock: vi.fn() }));

vi.mock('next-auth/middleware', () => ({ default: authMiddlewareMock }));

const request = (pathname: string) =>
  new NextRequest(`https://www.openbraininstitute.org${pathname}`);

beforeEach(() => {
  authMiddlewareMock.mockReset();
  authMiddlewareMock.mockResolvedValue(
    NextResponse.redirect('https://www.openbraininstitute.org/api/auth/signin')
  );
});

describe('local media files', () => {
  it('serves a file under /media without a login', async () => {
    const response = await proxy(request('/media/learn/neuron.avif'));

    expect(authMiddlewareMock).not.toHaveBeenCalled();
    expect(response.headers.get('x-middleware-next')).toBe('1');
  });

  it('keeps paths next to the folder behind the login', async () => {
    const response = await proxy(request('/media-other'));

    expect(authMiddlewareMock).toHaveBeenCalledOnce();
    expect(response.headers.get('location')).toContain('/api/auth/signin');
  });
});
