import { describe, expect, it } from 'vitest';

import { CourseStatus } from '@/admin/sections/virtual-lab/api/admin-types';
import { courseActions, parseLabSearch } from '@/admin/sections/virtual-lab/helpers';
import { LabSearchKind } from '@/admin/sections/virtual-lab/types';

const NOW = new Date('2026-06-15T12:00:00Z');
const PAST = '2026-06-01T00:00:00Z';
const FUTURE = '2026-07-01T00:00:00Z';

describe('courseActions', () => {
  it('lets a draft be activated and deleted, but not take seats', () => {
    expect(courseActions({ status: CourseStatus.Draft, last_drop_date: PAST }, NOW)).toEqual([
      'edit',
      'activate',
      'void',
      'delete',
    ]);
  });

  it('lets an active course past its last drop date transfer seats, but not be deleted', () => {
    expect(courseActions({ status: CourseStatus.Active, last_drop_date: PAST }, NOW)).toEqual([
      'edit',
      'provision',
      'transfer',
      'void',
    ]);
  });

  it('keeps transfer until the last drop date has passed', () => {
    expect(courseActions({ status: CourseStatus.Active, last_drop_date: FUTURE }, NOW)).toEqual([
      'edit',
      'provision',
      'void',
    ]);
    expect(
      courseActions({ status: CourseStatus.Active, last_drop_date: NOW.toISOString() }, NOW)
    ).not.toContain('transfer');
  });

  it('only lets a voided course be deleted', () => {
    expect(courseActions({ status: CourseStatus.Voided, last_drop_date: PAST }, NOW)).toEqual([
      'delete',
    ]);
  });
});

const LAB = '3fa85f64-5717-4562-b3fc-2c963f66afa6';
const PROJECT = '9b2c7e10-4d3a-4f6b-8e21-5a7c0d9e1f42';
const BOTH = { kind: LabSearchKind.Link, labId: LAB, projectId: PROJECT };
const BAD_LINK = { kind: LabSearchKind.BadLink };

describe('parseLabSearch', () => {
  it('reads a whole id as a lab and a project id, trimmed and lowercased', () => {
    expect(parseLabSearch(`  ${LAB.toUpperCase()} `)).toEqual({
      kind: LabSearchKind.Id,
      labId: LAB,
      projectId: LAB,
    });
  });

  it('reads both ids from a project link with a trailing path and a query string', () => {
    expect(
      parseLabSearch(
        `https://www.openbraininstitute.org/app/virtual-lab/${LAB}/${PROJECT}/data?tab=x#top`
      )
    ).toEqual(BOTH);
  });

  it('reads the older lab and project link shape on any host', () => {
    expect(
      parseLabSearch(`http://localhost:3000/app/virtual-lab/lab/${LAB}/project/${PROJECT}/home`)
    ).toEqual(BOTH);
  });

  it('reads a link without its scheme, or just its path', () => {
    expect(parseLabSearch(`www.openbraininstitute.org/app/virtual-lab/${LAB}/${PROJECT}`)).toEqual(
      BOTH
    );
    expect(parseLabSearch(`/app/virtual-lab/${LAB}/${PROJECT}/data`)).toEqual(BOTH);
  });

  it('reads a lab link with no project', () => {
    expect(parseLabSearch(`https://staging.example.org/app/virtual-lab/${LAB}`)).toEqual({
      kind: LabSearchKind.Link,
      labId: LAB,
      projectId: null,
    });
  });

  it('reads links to the admin lab and project pages', () => {
    expect(parseLabSearch(`https://example.org/app/admin/virtual-labs/${LAB}?tab=billing`)).toEqual(
      { kind: LabSearchKind.Link, labId: LAB, projectId: null }
    );
    expect(parseLabSearch(`https://example.org/app/admin/projects/${PROJECT}`)).toEqual({
      kind: LabSearchKind.Link,
      labId: null,
      projectId: PROJECT,
    });
  });

  it('says a link has no lab or project rather than searching names for it', () => {
    expect(parseLabSearch(`https://example.com/search?q=${LAB}`)).toEqual(BAD_LINK);
    expect(parseLabSearch('https://www.openbraininstitute.org/app/virtual-lab')).toEqual(BAD_LINK);
    expect(parseLabSearch(`https://example.org/app/admin/users/${LAB}`)).toEqual(BAD_LINK);
  });

  it('reads a link that cannot be parsed, such as one still being typed, as a bad link', () => {
    expect(parseLabSearch('http://')).toEqual(BAD_LINK);
    expect(parseLabSearch(`https://a b/app/virtual-lab/${LAB}`)).toEqual(BAD_LINK);
  });

  it('searches names for anything else, including a short id', () => {
    expect(parseLabSearch(' Neuro lab ')).toEqual({ kind: LabSearchKind.Name, query: 'Neuro lab' });
    expect(parseLabSearch('3fa85f64')).toEqual({ kind: LabSearchKind.Name, query: '3fa85f64' });
    expect(parseLabSearch('')).toEqual({ kind: LabSearchKind.Name, query: '' });
  });
});
