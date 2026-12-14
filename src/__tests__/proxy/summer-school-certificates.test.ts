// @vitest-environment node
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

import { NextRequest, NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { proxy } from '@/proxy';

const { authMiddlewareMock } = vi.hoisted(() => ({ authMiddlewareMock: vi.fn() }));

vi.mock('next-auth/middleware', () => ({ default: authMiddlewareMock }));

const CERTIFICATE_FOLDER = 'summer-school-2026';

/** The file names printed as QR codes on the certificates (openbraininstitute/PMO#742). */
const CERTIFICATES = [
  'certificate-chi-xiao.pdf',
  'certificate-hongyang-zhou.pdf',
  'certificate-jie-li.pdf',
  'certificate-jing-jie.pdf',
  'certificate-nanyunlu-cao.pdf',
  'certificate-qin-peng.pdf',
  'certificate-runsheng-yang.pdf',
  'certificate-xinyu-han.pdf',
  'certificate-xuxuan-ma.pdf',
  'certificate-yibo-xu.pdf',
  'certificate-yuelin-huang.pdf',
  'certificate-zeyu-lin.pdf',
  'certificate-zhao-feng.pdf',
  'certificate-zhouxin-wang.pdf',
  'certificate-zixuan-zhou.pdf',
] as const;

const request = (pathname: string) =>
  new NextRequest(`https://www.openbraininstitute.org${pathname}`);

beforeEach(() => {
  authMiddlewareMock.mockReset();
  authMiddlewareMock.mockResolvedValue(
    NextResponse.redirect('https://www.openbraininstitute.org/api/auth/signin')
  );
});

describe('Summer School 2026 certificates', () => {
  it('ships exactly the certificates printed as QR codes', () => {
    const files = readdirSync(join(process.cwd(), 'public', CERTIFICATE_FOLDER)).sort();

    expect(files).toEqual([...CERTIFICATES].sort());
  });

  it.each(CERTIFICATES)('serves %s without a login', async (file) => {
    const response = await proxy(request(`/${CERTIFICATE_FOLDER}/${file}`));

    expect(authMiddlewareMock).not.toHaveBeenCalled();
    expect(response.headers.get('x-middleware-next')).toBe('1');
  });

  it('keeps paths next to the folder behind the login', async () => {
    const response = await proxy(request(`/${CERTIFICATE_FOLDER}-other`));

    expect(authMiddlewareMock).toHaveBeenCalledOnce();
    expect(response.headers.get('location')).toContain('/api/auth/signin');
  });
});
