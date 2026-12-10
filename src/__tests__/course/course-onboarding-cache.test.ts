import { InMemoryCache } from '@apollo/client';
import { describe, expect, it } from 'vitest';

import { typePolicies } from '@/api/workspace-manager/cache';
import { PayloadError } from '@/api/workspace-manager/errors';
import { evictMembershipLists } from '@/components/activate-enrolments';
import {
  fromRemotePreference,
  toRemotePreference,
  writeViewerPreferences,
} from '@/features/brain-region-hierarchy/hooks/use-brain-region-species';
import { toOnboardingFeature } from '@/hooks/use-onboarding';
import { refusedView } from '@/ui/segments/app-setup/workspace-provision';
import { profileFieldErrors } from '@/ui/segments/profile/sections/profile-form/hooks';
import { evictCourseLists } from '@/ui/segments/project/course-assign-seats-modal';

type TStore = Record<string, Record<string, unknown>>;

function seed() {
  const cache = new InMemoryCache({ typePolicies });
  cache.restore({
    ROOT_QUERY: {
      __typename: 'Query',
      viewer: { __ref: 'Viewer:{}' },
      'virtualLabs({"limit":20,"offset":0})': { __typename: 'VirtualLabPage', items: [] },
      'virtualLab({"uuid":"lab"})': { __ref: 'VirtualLab:{"uuid":"lab"}' },
    },
    'Viewer:{}': {
      __typename: 'Viewer',
      uuid: 'me',
      'memberships({"limit":20,"offset":0})': { __typename: 'MembershipPage', items: [] },
      'projects({"limit":20,"offset":0})': { __typename: 'ProjectPage', items: [] },
      preferences: { __typename: 'Preferences', workspaceHierarchySpecies: null },
      profile: null,
    },
    'VirtualLab:{"uuid":"lab"}': {
      __typename: 'VirtualLab',
      uuid: 'lab',
      name: 'Lab',
      course: { __ref: 'Course:{"uuid":"c1"}' },
      'projects({"limit":20,"offset":0})': { __typename: 'ProjectPage', items: [] },
    },
    'Course:{"uuid":"c1"}': {
      __typename: 'Course',
      uuid: 'c1',
      startDate: '2026-01-01',
      'seats({"limit":100,"offset":0})': { __typename: 'SeatPage', items: [] },
      'enrolments({"limit":100,"offset":0})': { __typename: 'EnrolmentPage', items: [] },
    },
  });
  return cache;
}

describe('course cache evictions', () => {
  it('drops the course seats and enrolments and the lab projects, keeps the rest', () => {
    const cache = seed();
    evictCourseLists(cache, 'c1', 'lab');
    const data = cache.extract() as TStore;
    const course = data['Course:{"uuid":"c1"}'] ?? {};
    expect(Object.keys(course).some((k) => k.startsWith('seats'))).toBe(false);
    expect(Object.keys(course).some((k) => k.startsWith('enrolments'))).toBe(false);
    expect(course.startDate).toBe('2026-01-01');
    const lab = data['VirtualLab:{"uuid":"lab"}'] ?? {};
    expect(Object.keys(lab).some((k) => k.startsWith('projects'))).toBe(false);
    expect(lab.name).toBe('Lab');
  });

  it('drops the caller memberships, projects and labs list after a claim', () => {
    const cache = seed();
    evictMembershipLists(cache);
    const data = cache.extract() as TStore;
    const viewer = data['Viewer:{}'] ?? {};
    expect(Object.keys(viewer).some((k) => k.startsWith('memberships'))).toBe(false);
    expect(Object.keys(viewer).some((k) => k.startsWith('projects'))).toBe(false);
    expect(viewer).toHaveProperty('profile');
    expect(Object.keys(data.ROOT_QUERY ?? {}).some((k) => k.startsWith('virtualLabs'))).toBe(false);
  });
});

describe('hierarchy preference', () => {
  const local = {
    hierarchy_id: 'h1',
    species_name: 'Mouse',
    brain_region_id: 'r1',
    brain_region_name: 'Root',
    species_selection_mode: 'focused' as const,
  };

  it('maps to the server shape and back', () => {
    const remote = toRemotePreference(local);
    expect(remote.speciesSelectionMode).toBe('FOCUSED');
    expect(fromRemotePreference(remote)).toEqual(local);
    expect(
      fromRemotePreference(toRemotePreference({ ...local, species_selection_mode: 'all' }))
        ?.species_selection_mode
    ).toBe('all');
    expect(fromRemotePreference(null)).toBeUndefined();
  });

  it('writes the saved preference onto the viewer', () => {
    const cache = seed();
    const preferences = {
      __typename: 'Preferences' as const,
      workspaceHierarchySpecies: toRemotePreference(local),
    };
    writeViewerPreferences(cache, {
      data: {
        updatePreferences: { __typename: 'UpdatePreferencesPayload', preferences, errors: [] },
      },
    });
    const viewer = (cache.extract() as TStore)['Viewer:{}'];
    expect(viewer?.preferences).toEqual(preferences);
  });
});

describe('first sign-in and profile', () => {
  it('maps tour names to onboarding features', () => {
    expect(toOnboardingFeature('workspace-data')).toBe('WORKSPACE_DATA');
    expect(toOnboardingFeature('simulation-spike-replay')).toBe('SIMULATION_SPIKE_REPLAY');
    expect(toOnboardingFeature('workspace-notebook')).toBeNull();
  });

  it('shows a taken lab name as a retryable lab step, anything else as an error', () => {
    const taken = refusedView(
      new PayloadError([{ code: 'VIRTUAL_LAB_NAME_TAKEN', message: 'Name taken', path: null }]),
      'run-1'
    );
    expect(taken.runId).toBe('run-1');
    expect(taken.steps[0]).toMatchObject({
      step: 'VIRTUAL_LAB',
      status: 'RETRYABLE',
      errorCode: 'VIRTUAL_LAB_NAME_TAKEN',
      message: 'Name taken',
    });
    expect(refusedView(new Error('boom'), null).steps[0]).toMatchObject({
      step: 'IDENTITY',
      status: 'ERROR',
    });
  });

  it('names refused profile fields as the form does', () => {
    const error = new PayloadError([
      { code: 'PROFILE_EMAIL_TAKEN', message: 'Bad name', path: ['input', 'firstName'] },
      {
        code: 'PROFILE_EMAIL_TAKEN',
        message: 'Bad code',
        path: ['input', 'address', 'postalCode'],
      },
    ]);
    expect(profileFieldErrors(error)).toEqual([
      { name: 'first_name', errors: ['Bad name'] },
      { name: 'postal_code', errors: ['Bad code'] },
    ]);
  });
});
