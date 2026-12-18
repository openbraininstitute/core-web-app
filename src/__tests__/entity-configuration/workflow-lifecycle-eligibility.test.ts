import { describe, expect, it } from 'vitest';

import { EntityLifecycleStatus } from '@/api/entitycore/types/shared/global';
import { WorkspaceSection } from '@/constants';
import {
  isEntitySelectableForActivity,
  workflowBlockedRowClass,
} from '@/entity-configuration/domain/workflow-eligibility';
import {
  getWorkflowLifecycleBlockReason,
  isWorkflowPickerSection,
} from '@/entity-configuration/domain/workflow-lifecycle-eligibility';

describe('isEntitySelectableForActivity, lifecycle only', () => {
  it('allows active entities', () => {
    expect(
      isEntitySelectableForActivity({ lifecycle_status: EntityLifecycleStatus.Active }, undefined)
    ).toBe(true);
  });

  it('blocks draft entities', () => {
    expect(
      isEntitySelectableForActivity({ lifecycle_status: EntityLifecycleStatus.Draft }, undefined)
    ).toBe(false);
  });

  it('blocks disqualified entities', () => {
    expect(
      isEntitySelectableForActivity(
        { lifecycle_status: EntityLifecycleStatus.Disqualified },
        undefined
      )
    ).toBe(false);
  });

  it('allows a missing status', () => {
    expect(isEntitySelectableForActivity({}, undefined)).toBe(true);
    expect(isEntitySelectableForActivity({ lifecycle_status: null }, undefined)).toBe(true);
    expect(isEntitySelectableForActivity({ lifecycle_status: undefined }, undefined)).toBe(true);
  });

  it('allows an unknown status', () => {
    expect(isEntitySelectableForActivity({ lifecycle_status: 'archived' }, undefined)).toBe(true);
  });

  it('allows a status that collides with an Object prototype key', () => {
    expect(isEntitySelectableForActivity({ lifecycle_status: 'constructor' }, undefined)).toBe(
      true
    );
    expect(isEntitySelectableForActivity({ lifecycle_status: 'toString' }, undefined)).toBe(true);
  });
});

describe('getWorkflowLifecycleBlockReason', () => {
  it('explains draft and disqualified, and is silent otherwise', () => {
    expect(getWorkflowLifecycleBlockReason({ lifecycle_status: EntityLifecycleStatus.Draft })).toBe(
      'This Draft entity is not ready to run.\nSet it to Active before using it in a workflow.'
    );
    expect(
      getWorkflowLifecycleBlockReason({ lifecycle_status: EntityLifecycleStatus.Disqualified })
    ).toBe(
      'This Disqualified entity cannot be used as a workflow input.\nChoose an Active entity instead.'
    );
    expect(
      getWorkflowLifecycleBlockReason({ lifecycle_status: EntityLifecycleStatus.Active })
    ).toBeUndefined();
    expect(getWorkflowLifecycleBlockReason({})).toBeUndefined();
    expect(getWorkflowLifecycleBlockReason({ lifecycle_status: 'archived' })).toBeUndefined();
    expect(getWorkflowLifecycleBlockReason({ lifecycle_status: 'toString' })).toBeUndefined();
  });
});

describe('workflowBlockedRowClass, lifecycle only', () => {
  it('washes blocked rows gray and mutes cell contents', () => {
    const cls = workflowBlockedRowClass(
      { lifecycle_status: EntityLifecycleStatus.Draft },
      undefined
    );
    expect(cls).toContain('[&_.ag-cell]:bg-neutral-1!');
    expect(cls).toContain('[&_.ag-cell]:text-neutral-4!');
    expect(cls).toContain('[&_.ag-cell>*]:opacity-50');
    expect(cls).toContain('[&_td]:bg-neutral-1!');
    expect(cls).not.toContain('pointer-events-none');
  });

  it('returns nothing for selectable rows', () => {
    expect(
      workflowBlockedRowClass({ lifecycle_status: EntityLifecycleStatus.Active }, undefined)
    ).toBeUndefined();
    expect(workflowBlockedRowClass({}, undefined)).toBeUndefined();
  });
});

describe('isWorkflowPickerSection', () => {
  it.each([
    WorkspaceSection.BuildWorkflow,
    WorkspaceSection.ScanConfigBuildWorkflow,
    WorkspaceSection.SimulateWorkflow,
    WorkspaceSection.ExtractWorkflow,
    WorkspaceSection.ProcessWorkflow,
  ])('is true for %s', (section) => {
    expect(isWorkflowPickerSection(section)).toBe(true);
  });

  it.each([
    WorkspaceSection.Data,
    WorkspaceSection.Notebooks,
    WorkspaceSection.GeneralWorkflow,
  ])('is false for %s', (section) => {
    expect(isWorkflowPickerSection(section)).toBe(false);
  });

  it('is false when section is omitted', () => {
    expect(isWorkflowPickerSection(undefined)).toBe(false);
    expect(isWorkflowPickerSection(null)).toBe(false);
  });
});
