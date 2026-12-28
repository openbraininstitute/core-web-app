'use client';

import {
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  LeftOutlined,
  LoadingOutlined as LoadingIcon,
  PlusOutlined,
  RightOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { capitalize } from 'es-toolkit/compat';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { updateAnalysisNotebookResult } from '@/api/entitycore/queries/analysis-notebook-result';
import {
  getAnalysisNotebookTemplates,
  updateAnalysisNotebookTemplate,
} from '@/api/entitycore/queries/analysis-notebook-template';
import { deleteAsset, getAssets } from '@/api/entitycore/queries/assets';
import { uploadNotebookTemplateFile } from '@/api/entitycore/queries/experimental/analysis-notebook-template';
import {
  createContribution,
  deleteContribution,
  getContributions,
} from '@/api/entitycore/queries/general/contribution';
import { getRoles } from '@/api/entitycore/queries/general/role';
import { isNotebook } from '@/api/entitycore/types';
import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { AssetContentType, AssetLabel } from '@/api/entitycore/types/shared/global';
import { useAppNotification } from '@/components/notification';
import { invalidateEntityListings } from '@/features/data-grid/listing-queries';
import {
  AssignmentIdConflictAlert,
  clearAssignmentIdFromStudentCopies,
  studentProjectIds,
} from '@/features/notebooks/assignment-id-conflict';
import { useDebouncedCallback } from '@/hooks/hooks';
import { syncNotebookToProjects } from '@/services/notebooks/sync-template-notebooks';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { AsyncSelectFormItem } from '@/ui/molecules/async-select';
import { Button } from '@/ui/molecules/button';
import { Card } from '@/ui/molecules/card';
import { Input } from '@/ui/molecules/input';
import { Textarea } from '@/ui/molecules/input/text-area';
import { Modal } from '@/ui/molecules/modal';
import { SelectPopover } from '@/ui/molecules/select-popover';
import { AssetUpload } from '@/ui/segments/contribute/shared/components/asset-upload';
import { useAgentQueryFns } from '@/ui/segments/contribute/shared/hooks';
import { AgentType } from '@/ui/segments/contribute/shared/types';
import { keyBuilder } from '@/ui/use-query-keys/data';
import { cn } from '@/utils/css-class';

import type { EntityCoreObjectTypes } from '@/api/entitycore/types';
import type { Agent, IAsset, IContributor } from '@/api/entitycore/types/shared/global';
import type { PaginationFilter } from '@/api/entitycore/types/shared/request';
import type { IRole } from '@/api/entitycore/types/shared/role';
import type { TVirtualLab } from '@/api/virtual-lab-svc/queries/types';
import type { TAgentType } from '@/ui/segments/contribute/shared/types';

interface UpdateNotebookModalProps {
  open: boolean;
  onClose: () => void;
  record: EntityCoreObjectTypes;
  virtualLabData?: TVirtualLab;
}

/**
 * Syncs a template notebook to all enrolled student projects.
 */
async function syncChildProjects({
  virtualLabId,
  templateProjectId,
  templateEntityId,
  entityType,
  notebookName,
  previousName,
  courseId,
  targetProjectIds,
  onProgress,
}: {
  virtualLabId: string;
  templateProjectId: string;
  templateEntityId: string;
  entityType: EntityCoreObjectTypes['type'];
  notebookName: string;
  previousName?: string;
  courseId: string;
  /** Already-resolved enrolment projects, to save a second lookup of the same course. */
  targetProjectIds?: string[];
  onProgress?: (completed: number, total: number) => void;
}) {
  await syncNotebookToProjects({
    virtualLabId,
    templateProjectId,
    templateEntityId,
    entityType,
    notebookName,
    previousName,
    targetProjectIds:
      targetProjectIds ?? (await studentProjectIds({ courseId, templateProjectId })),
    onProgress,
  });
}

const ASSET_FILE_CONFIGS = [
  {
    key: 'notebook' as const,
    label: 'Jupyter Notebook',
    accept: ['.ipynb', '.IPYNB'],
    acceptLabel: 'ipynb',
    contentType: AssetContentType.ipynb,
    assetLabel: AssetLabel.jupyter_notebook,
    validate: (file: File): string | null => {
      if (!file.name.endsWith('.ipynb')) return 'File must have .ipynb extension';
      return null;
    },
  },
  {
    key: 'requirements' as const,
    label: 'Requirements File',
    accept: ['.txt', '.TXT'],
    acceptLabel: 'txt',
    contentType: AssetContentType.text,
    assetLabel: AssetLabel.requirements,
    validate: (file: File): string | null => {
      if (file.name !== 'requirements.txt') return 'File must be named requirements.txt';
      return null;
    },
  },
  {
    key: 'zip' as const,
    label: 'Supporting Files',
    accept: ['.zip', '.ZIP'],
    acceptLabel: 'zip',
    contentType: AssetContentType.zip,
    assetLabel: AssetLabel.notebook_required_files,
    validate: (file: File): string | null => {
      if (!file.name.endsWith('.zip')) return 'File must have .zip extension';
      return null;
    },
  },
] as const;

const AGENT_TYPE_OPTIONS = Object.entries(AgentType).map(([, value]) => ({
  label: value.label,
  value: value.key,
}));

type PendingContribution = {
  agent_type: TAgentType;
  agent_id: string;
  role_id: string;
};

/** Matches the debounce the contribute flow uses for its name-uniqueness check. */
const CONFLICT_CHECK_DEBOUNCE_MS = 500;

const STEPS = [
  { key: 'setup', label: 'Setup' },
  { key: 'assets', label: 'Assets' },
  { key: 'contribution', label: 'Contribution' },
] as const;

type StepKey = (typeof STEPS)[number]['key'];

export function SyncNotebookModal({
  open,
  onClose,
  record,
  virtualLabId,
  projectId,
  courseId,
}: {
  open: boolean;
  onClose: () => void;
  record: EntityCoreObjectTypes;
  virtualLabId: string;
  projectId: string;
  courseId: string;
}) {
  const notification = useAppNotification();
  const [syncProgress, setSyncProgress] = useState<{ completed: number; total: number } | null>(
    null
  );
  const [syncWarning, setSyncWarning] = useState(false);

  const name = 'name' in record ? (record.name as string) : '';

  const startSync = async () => {
    setSyncProgress({ completed: 0, total: 0 });
    setSyncWarning(false);
    try {
      await syncChildProjects({
        virtualLabId,
        templateProjectId: projectId,
        templateEntityId: record.id,
        entityType: record.type,
        notebookName: name,
        courseId,
        onProgress: (completed, total) => setSyncProgress({ completed, total }),
      });
      notification.success({
        message: 'Notebook synced to student projects',
        placement: 'topRight',
      });
      handleClose();
    } catch (_) {
      setSyncWarning(true);
    }
  };

  function handleClose() {
    setSyncProgress(null);
    setSyncWarning(false);
    onClose();
  }

  const isSyncing = syncProgress !== null;

  return (
    <Modal
      open={open}
      position="center"
      className="h-auto w-120 rounded-2xl"
      bodyClassName="flex flex-col items-center justify-center gap-6 p-8"
      overlayClassName="bg-primary-9/80 backdrop-blur-sm!"
      onClose={handleClose}
      closable={false}
      title={<h3 className="text-primary-9 text-2xl font-bold">Sync Notebook</h3>}
    >
      {name && <p className="text-primary-8 text-center text-sm font-medium">{name}</p>}

      {/* Confirmation view before sync starts */}
      {!isSyncing && !syncWarning && (
        <>
          <p className="text-primary-8 text-center text-sm">
            This will upload a copy of the notebook, assets, and contributions to all student
            projects.
          </p>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              rounded
              size="lg"
              className="text-primary-9 border-primary-9 px-10 font-bold"
              onClick={handleClose}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="success"
              rounded
              size="lg"
              className="px-10 font-bold"
              onClick={startSync}
            >
              Confirm
            </Button>
          </div>
        </>
      )}

      {/* Progress view */}
      {isSyncing && (
        <SyncProgressWheel
          completed={syncProgress.completed}
          total={syncProgress.total}
          warning={syncWarning}
        />
      )}
      {syncWarning && (
        <p className="text-orange-600 text-center text-sm">
          Failed to sync notebook to all student projects. Try again later.
        </p>
      )}
      {syncWarning && (
        <Button
          type="button"
          variant="outline"
          rounded
          size="lg"
          className="text-primary-9 border-primary-9 px-10 font-bold"
          onClick={handleClose}
        >
          Close
        </Button>
      )}
    </Modal>
  );
}

export function UpdateNotebookModal({
  open,
  onClose,
  record,
  virtualLabData,
}: UpdateNotebookModalProps) {
  const { virtualLabId, projectId } = useWorkspace();
  const notification = useAppNotification();
  const queryClient = useQueryClient();
  const ctx = { virtualLabId, projectId };

  const [activeStep, setActiveStep] = useState<StepKey>('setup');
  const [assetsToRemove, setAssetsToRemove] = useState<IAsset[]>([]);
  const [newAssetFiles, setNewAssetFiles] = useState<
    Map<string, { file: File; config: (typeof ASSET_FILE_CONFIGS)[number] }>
  >(new Map());
  const [contributionsToRemove, setContributionsToRemove] = useState<IContributor[]>([]);
  const [newContributions, setNewContributions] = useState<PendingContribution[]>([]);

  const name = 'name' in record ? (record.name as string) : '';

  // Only notebook templates carry an assignment ID; the modal also opens for notebook results.
  const notebook = isNotebook(record) ? record : null;
  const savedAssignmentId = notebook?.assignment_id ?? '';
  const isResult = record.type === EntityTypeDict.AnalysisNotebookResult;
  const detailsEditable = !!notebook || isResult;
  const savedDescription =
    'description' in record ? ((record.description as string | null) ?? '') : '';

  const [nameInput, setNameInput] = useState(name);
  const [debouncedName, setDebouncedName] = useState(name);
  const [descriptionInput, setDescriptionInput] = useState(savedDescription);
  const [assignmentId, setAssignmentId] = useState(savedAssignmentId);
  const [debouncedAssignmentId, setDebouncedAssignmentId] = useState(savedAssignmentId);
  const [clearConflict, setClearConflict] = useState(false);

  const resetDetailFields = useCallback(
    (values: { name: string; description: string; assignmentId: string }) => {
      setNameInput(values.name);
      setDebouncedName(values.name);
      setDescriptionInput(values.description);
      setAssignmentId(values.assignmentId);
      setDebouncedAssignmentId(values.assignmentId);
      setClearConflict(false);
    },
    []
  );

  // Re-seed on open so a reopened modal shows what the server now holds. Keyed on the saved value
  // rather than the record object, so a background refetch cannot wipe what is being typed.
  useEffect(() => {
    if (!open) return;
    resetDetailFields({ name, description: savedDescription, assignmentId: savedAssignmentId });
  }, [open, name, savedDescription, savedAssignmentId, resetDetailFields]);

  const trimmedName = nameInput.trim();
  const trimmedDescription = descriptionInput.trim();
  const nameChanged = detailsEditable && trimmedName !== name.trim();
  const descriptionChanged = detailsEditable && trimmedDescription !== savedDescription.trim();

  const scheduleNameCheck = useDebouncedCallback(
    (value: string) => setDebouncedName(value),
    [],
    CONFLICT_CHECK_DEBOUNCE_MS
  );

  const { data: nameMatches, isFetching: nameChecking } = useQuery({
    queryKey: keyBuilder.notebookNameConflict({ projectId, name: debouncedName }),
    queryFn: () =>
      getAnalysisNotebookTemplates({
        filters: { name: debouncedName, page_size: 2 },
        context: ctx,
      }),
    enabled: open && !!notebook && !!debouncedName && debouncedName !== name,
    staleTime: 0,
  });

  const nameTaken =
    notebook && nameChanged && debouncedName === trimmedName
      ? !!nameMatches?.data.some((nb) => nb.id !== record.id)
      : false;

  const nameCheckPending =
    !!notebook && nameChanged && !!trimmedName && (debouncedName !== trimmedName || nameChecking);

  const detailsInvalid = detailsEditable && (!trimmedName || !trimmedDescription);

  const trimmedAssignmentId = assignmentId.trim();
  const assignmentIdChanged = trimmedAssignmentId !== savedAssignmentId;

  const scheduleConflictCheck = useDebouncedCallback(
    (value: string) => setDebouncedAssignmentId(value),
    [],
    CONFLICT_CHECK_DEBOUNCE_MS
  );

  const { data: assignmentIdMatches, isFetching: conflictChecking } = useQuery({
    queryKey: ['notebook-assignment-id-conflict', projectId, debouncedAssignmentId],
    queryFn: () =>
      getAnalysisNotebookTemplates({
        // Only ever narrowed to one other holder of the ID; no need for a full page.
        filters: { assignment_id: debouncedAssignmentId, page_size: 2 },
        context: ctx,
      }),
    enabled:
      open && !!notebook && !!debouncedAssignmentId && debouncedAssignmentId !== savedAssignmentId,
  });

  // Grading resolves an assignment to the first notebook the filter returns, so a second holder of
  // the ID would make the launch pick an arbitrary one. Only trust a result once the debounce has
  // caught up with the field, otherwise the warning trails a keystroke behind.
  const conflict =
    assignmentIdChanged && debouncedAssignmentId === trimmedAssignmentId
      ? (assignmentIdMatches?.data.find((nb) => nb.id !== record.id) ?? null)
      : null;

  // Every row in a notebook list mounts its own modal, so the checkbox id has to be per-record.
  const clearConflictId = `clear-conflict-assignment-id-${record.id}`;

  const conflictCheckPending =
    assignmentIdChanged &&
    !!trimmedAssignmentId &&
    (debouncedAssignmentId !== trimmedAssignmentId || conflictChecking);

  const { data: existingAssets, isLoading: assetsLoading } = useQuery({
    queryKey: ['update-notebook-assets', record.id],
    queryFn: () => getAssets({ entityType: record.type, entityId: record.id, ctx }),
    enabled: open,
  });

  const { data: existingContributions, isLoading: contributionsLoading } = useQuery({
    queryKey: ['update-notebook-contributions', record.id],
    queryFn: () => getContributions({ context: ctx, filters: { entity__id: record.id } }),
    enabled: open,
  });

  const visibleAssets = (existingAssets?.data ?? []).filter(
    (a) => !assetsToRemove.some((r) => r.id === a.id)
  );

  const visibleContributions = (existingContributions?.data ?? []).filter(
    (c) => !contributionsToRemove.some((r) => r.id === c.id)
  );

  const [progressSteps, setProgressSteps] = useState<
    Array<{
      key: string;
      label: string;
      status: 'idle' | 'pending' | 'success' | 'error' | 'warning';
    }>
  >([]);

  // Sync phase state (separate progress wheel)
  const [syncProgress, setSyncProgress] = useState<{ completed: number; total: number } | null>(
    null
  );
  const [syncWarning, setSyncWarning] = useState(false);

  const isCourseTemplate =
    !!virtualLabData?.course && virtualLabData.course.template_project_id === projectId;

  const submitMutation = useMutation({
    mutationFn: async () => {
      const conflictToClear = clearConflict ? conflict : null;
      const courseId = isCourseTemplate ? virtualLabData?.course?.id : undefined;
      let studentProjects: string[] | null = null;

      const steps: typeof progressSteps = [];
      if (conflictToClear) {
        steps.push({
          key: 'clear-conflict',
          label: `Releasing the assignment ID from ${conflictToClear.name}`,
          status: 'idle',
        });
        if (courseId)
          steps.push({
            key: 'sync-conflict',
            label: `Updating student copies of ${conflictToClear.name}`,
            status: 'idle',
          });
      }
      if (assetsToRemove.length > 0)
        steps.push({ key: 'remove-assets', label: 'Removing assets', status: 'idle' });
      if (newAssetFiles.size > 0)
        steps.push({ key: 'upload-assets', label: 'Uploading assets', status: 'idle' });
      if (contributionsToRemove.length > 0)
        steps.push({
          key: 'remove-contributions',
          label: 'Removing contributions',
          status: 'idle',
        });
      if (newContributions.filter((c) => c.agent_id && c.role_id).length > 0)
        steps.push({ key: 'add-contributions', label: 'Adding contributions', status: 'idle' });
      if (assignmentIdChanged || nameChanged || descriptionChanged)
        steps.push({ key: 'update-details', label: 'Updating notebook details', status: 'idle' });

      setProgressSteps(steps);

      const markStep = (key: string, status: 'pending' | 'success' | 'error' | 'warning') =>
        setProgressSteps((prev) => prev.map((s) => (s.key === key ? { ...s, status } : s)));

      const runStep = async <T,>(key: string, fn: () => Promise<T>) => {
        markStep(key, 'pending');
        try {
          const result = await fn();
          markStep(key, 'success');
          return result;
        } catch (_) {
          markStep(key, 'error');
          throw new Error(`Failed while: ${steps.find((s) => s.key === key)?.label ?? key}`);
        }
      };

      // Release the ID before claiming it, so no window exists where two notebooks answer the
      // same grading lookup.
      if (conflictToClear) {
        await runStep('clear-conflict', () =>
          updateAnalysisNotebookTemplate({
            id: conflictToClear.id,
            payload: { assignment_id: null },
            context: ctx,
          })
        );

        if (courseId) {
          // Kept for the post-update sync below, so one submit resolves the enrolments once.
          studentProjects = await runStep('sync-conflict', () =>
            clearAssignmentIdFromStudentCopies({
              virtualLabId,
              courseId,
              templateProjectId: projectId,
              notebookName: conflictToClear.name,
              assignmentId: conflictToClear.assignment_id,
            })
          );
        }
      }

      if (assetsToRemove.length > 0) {
        await runStep('remove-assets', () =>
          Promise.all(
            assetsToRemove.map((a) =>
              deleteAsset({ entityType: record.type, entityId: record.id, id: a.id, ctx })
            )
          )
        );
      }

      if (newAssetFiles.size > 0) {
        await runStep('upload-assets', async () => {
          for (const [, { file, config }] of newAssetFiles) {
            await uploadNotebookTemplateFile({
              context: ctx,
              entityId: record.id,
              file,
              contentType: config.contentType,
              assetLabel: config.assetLabel,
            });
          }
        });
      }

      if (contributionsToRemove.length > 0) {
        await runStep('remove-contributions', () =>
          Promise.all(
            contributionsToRemove.map((c) => deleteContribution({ id: c.id, context: ctx }))
          )
        );
      }

      const validNewContributions = newContributions.filter((c) => c.agent_id && c.role_id);
      if (validNewContributions.length > 0) {
        await runStep('add-contributions', () =>
          Promise.all(
            validNewContributions.map((c) =>
              createContribution({
                context: ctx,
                contributor: { agent_id: c.agent_id, role_id: c.role_id, entity_id: record.id },
              })
            )
          )
        );
      }

      if (assignmentIdChanged || nameChanged || descriptionChanged) {
        const detailsPatch = {
          ...(nameChanged && { name: trimmedName }),
          ...(descriptionChanged && { description: trimmedDescription }),
        };
        await runStep('update-details', () =>
          isResult
            ? updateAnalysisNotebookResult({ id: record.id, payload: detailsPatch, context: ctx })
            : updateAnalysisNotebookTemplate({
                id: record.id,
                payload: {
                  ...detailsPatch,
                  // An empty assignment ID is a 422 server side; `null` is how it is cleared.
                  ...(assignmentIdChanged && { assignment_id: trimmedAssignmentId || null }),
                },
                context: ctx,
              })
        );
      }

      return {
        studentProjects,
        notebookName: nameChanged ? trimmedName : name,
        previousName: nameChanged ? name : undefined,
      };
    },
    onSuccess: async ({ studentProjects, notebookName, previousName }) => {
      await invalidateEntityListings(queryClient, record.type);
      await queryClient.invalidateQueries({ queryKey: ['update-notebook-assets', record.id] });
      await queryClient.invalidateQueries({
        queryKey: ['update-notebook-contributions', record.id],
      });
      notification.success({ message: 'Notebook updated successfully', placement: 'topRight' });

      // Start sync phase if course template
      if (notebook && isCourseTemplate && virtualLabData?.course) {
        setSyncProgress({ completed: 0, total: 0 });
        try {
          await syncChildProjects({
            virtualLabId,
            templateProjectId: projectId,
            templateEntityId: record.id,
            entityType: record.type,
            notebookName,
            previousName,
            courseId: virtualLabData.course.id,
            targetProjectIds: studentProjects ?? undefined,
            onProgress: (completed, total) => setSyncProgress({ completed, total }),
          });
          notification.success({
            message: 'Notebook synced to student projects',
            placement: 'topRight',
          });
          handleClose();
        } catch (_) {
          setSyncWarning(true);
        }
      } else {
        handleClose();
      }
    },
  });

  function handleClose() {
    setActiveStep('setup');
    resetDetailFields({ name, description: savedDescription, assignmentId: savedAssignmentId });
    setAssetsToRemove([]);
    setNewAssetFiles(new Map());
    setContributionsToRemove([]);
    setNewContributions([]);
    setProgressSteps([]);
    setSyncProgress(null);
    setSyncWarning(false);
    submitMutation.reset();
    onClose();
  }

  const activeStepIndex = STEPS.findIndex((s) => s.key === activeStep);
  const isFirstStep = activeStepIndex === 0;
  const isLastStep = activeStepIndex === STEPS.length - 1;

  const hasChanges =
    nameChanged ||
    descriptionChanged ||
    assignmentIdChanged ||
    assetsToRemove.length > 0 ||
    newAssetFiles.size > 0 ||
    contributionsToRemove.length > 0 ||
    newContributions.length > 0;

  const assetsTouched = assetsToRemove.length > 0 || newAssetFiles.size > 0;
  const contributionsTouched = contributionsToRemove.length > 0 || newContributions.length > 0;

  const hasNotebookAsset =
    !assetsTouched ||
    visibleAssets.some((a) => a.label === AssetLabel.jupyter_notebook) ||
    newAssetFiles.has('notebook');

  const hasAtLeastOneContribution =
    !contributionsTouched ||
    visibleContributions.length > 0 ||
    newContributions.some((c) => c.agent_id && c.role_id);

  const conflictBlocksSubmit = (!!conflict && !clearConflict) || conflictCheckPending;

  const canSubmit =
    hasChanges &&
    hasNotebookAsset &&
    hasAtLeastOneContribution &&
    !conflictBlocksSubmit &&
    !detailsInvalid &&
    !nameTaken &&
    !nameCheckPending;

  return (
    <Modal
      open={open}
      position="center"
      className="h-full max-h-[calc(100vh-6rem)] min-h-100 w-200 rounded-2xl"
      bodyClassName="flex flex-col h-[calc(100%-48px)] min-h-0 max-h-full overflow-hidden p-0 relative"
      overlayClassName="bg-primary-9/80 backdrop-blur-sm!"
      headerClassName={cn('w-full rounded-t-2xl pb-2', '[&_#modal-title]:w-full')}
      onClose={handleClose}
      closable={false}
      title={
        <div className="flex w-full items-center justify-between gap-2">
          <h3 className="text-primary-9 text-2xl font-bold">Update Notebook</h3>
          <Button
            variant="icon"
            className="text-primary-9 hover:text-primary-6 hover:bg-background ml-auto size-8 bg-white text-lg"
            onClick={handleClose}
          >
            <CloseOutlined />
          </Button>
        </div>
      }
    >
      <div className="relative mx-auto flex h-full w-full flex-col px-6 py-2">
        {/* Step navigation */}
        {!submitMutation.isPending && !submitMutation.isError && !syncProgress && (
          <div className="mb-2 shrink-0">
            <nav className="flex items-center gap-1">
              {STEPS.map((step, index) => (
                <div key={step.key} className="flex items-center gap-1">
                  <Button
                    borderless
                    rounded
                    type="button"
                    variant="outline"
                    className={cn(
                      'active:text-primary-6 text-label active:bg-neutral-1 bg-transparent px-2 text-base shadow-none',
                      { 'text-primary-6 font-bold': activeStep === step.key }
                    )}
                    onClick={() => setActiveStep(step.key)}
                  >
                    {step.label}
                  </Button>
                  {index < STEPS.length - 1 && <RightOutlined className="text-primary-9 size-2" />}
                </div>
              ))}
            </nav>
          </div>
        )}

        {/* Step content */}
        <div className="border-neutral-2 secondary-scrollbar h-full max-h-full min-h-0 flex-1 overflow-auto rounded-md border p-6">
          {/* Sync phase progress */}
          {syncProgress && (
            <div className="flex h-full flex-col items-center justify-center gap-6">
              <SyncProgressWheel
                completed={syncProgress.completed}
                total={syncProgress.total}
                warning={syncWarning}
              />
              {syncWarning && (
                <p className="text-orange-600 text-center text-sm">
                  Failed to sync notebook to all student projects. Try again later.
                </p>
              )}
            </div>
          )}

          {/* Upload phase progress */}
          {!syncProgress &&
            (submitMutation.isPending || submitMutation.isError) &&
            progressSteps.length > 0 && (
              <div className="flex h-full flex-col items-center justify-center gap-6">
                <ProgressWheel steps={progressSteps} />
                {submitMutation.isError && (
                  <p className="text-red-600 text-center text-sm">
                    Error while{' '}
                    {progressSteps.find((s) => s.status === 'error')?.label.toLowerCase()}. Please
                    try again later or contact support if the issue persists.
                  </p>
                )}
              </div>
            )}

          {!syncProgress &&
            !submitMutation.isPending &&
            !submitMutation.isError &&
            activeStep === 'setup' && (
              <div className="flex flex-col gap-6">
                <div>
                  <label
                    htmlFor={`notebook-name-${record.id}`}
                    className="text-primary-9 mb-1 block text-sm font-semibold"
                  >
                    Name
                  </label>
                  {detailsEditable ? (
                    <>
                      <Input
                        id={`notebook-name-${record.id}`}
                        value={nameInput}
                        aria-invalid={!trimmedName || nameTaken || undefined}
                        className="border-neutral-2 h-12 rounded-full px-4"
                        onChange={(e) => {
                          setNameInput(e.target.value);
                          scheduleNameCheck(e.target.value.trim());
                        }}
                      />
                      {!trimmedName && (
                        <p className="text-destructive mt-1 text-xs">Name is required</p>
                      )}
                      {nameTaken && (
                        <p className="text-destructive mt-1 text-xs">
                          A notebook with this name already exists
                        </p>
                      )}
                    </>
                  ) : (
                    <div className="bg-neutral-1 text-primary-8 h-12 rounded-full px-4 leading-[3rem]">
                      {name}
                    </div>
                  )}
                </div>

                {detailsEditable && (
                  <div>
                    <label
                      htmlFor={`notebook-description-${record.id}`}
                      className="text-primary-9 mb-1 block text-sm font-semibold"
                    >
                      Description
                    </label>
                    <Textarea
                      id={`notebook-description-${record.id}`}
                      rows={5}
                      value={descriptionInput}
                      aria-invalid={!trimmedDescription || undefined}
                      className="border-neutral-2 rounded-xl"
                      onChange={(e) => setDescriptionInput(e.target.value)}
                    />
                    {!trimmedDescription && (
                      <p className="text-destructive mt-1 text-xs">Description is required</p>
                    )}
                  </div>
                )}

                {notebook && (
                  <div>
                    <span className="text-primary-9 mb-1 block text-sm font-semibold">
                      Assignment ID
                    </span>
                    <Input
                      value={assignmentId}
                      placeholder="Optional — assignment ID this notebook grades"
                      // `border-input` on the Input molecule resolves to nothing (no
                      // --color-input token), and Tailwind v4 defaults a bare border to
                      // currentColor — so state the antd border colour the rest of the
                      // form uses.
                      className="border-neutral-2 h-12 rounded-full px-4"
                      onChange={(e) => {
                        setAssignmentId(e.target.value);
                        setClearConflict(false);
                        scheduleConflictCheck(e.target.value.trim());
                      }}
                    />

                    {conflict && (
                      <AssignmentIdConflictAlert
                        conflictName={conflict.name}
                        checkboxId={clearConflictId}
                        clear={clearConflict}
                        onClearChange={setClearConflict}
                        isCourseTemplate={isCourseTemplate}
                      />
                    )}
                  </div>
                )}
              </div>
            )}

          {!syncProgress &&
            !submitMutation.isPending &&
            !submitMutation.isError &&
            activeStep === 'assets' && (
              <AssetsStep
                assetsLoading={assetsLoading}
                visibleAssets={visibleAssets}
                newAssetFiles={newAssetFiles}
                onRemoveAsset={(asset) => setAssetsToRemove((prev) => [...prev, asset])}
                onAddAssetFile={(key, file, config) => {
                  setNewAssetFiles((prev) => {
                    const next = new Map(prev);
                    next.set(key, { file, config });
                    return next;
                  });
                }}
                onRemoveNewAsset={(key) => {
                  setNewAssetFiles((prev) => {
                    const next = new Map(prev);
                    next.delete(key);
                    return next;
                  });
                }}
              />
            )}

          {!syncProgress &&
            !submitMutation.isPending &&
            !submitMutation.isError &&
            activeStep === 'contribution' && (
              <ContributionsStep
                contributionsLoading={contributionsLoading}
                visibleContributions={visibleContributions}
                newContributions={newContributions}
                onRemoveContribution={(contrib) =>
                  setContributionsToRemove((prev) => [...prev, contrib])
                }
                onAddNewContribution={() =>
                  setNewContributions((prev) => [
                    ...prev,
                    { agent_type: '' as TAgentType, agent_id: '', role_id: '' },
                  ])
                }
                onUpdateNewContribution={(idx, updated) =>
                  setNewContributions((prev) => prev.map((c, i) => (i === idx ? updated : c)))
                }
                onRemoveNewContribution={(idx) =>
                  setNewContributions((prev) => prev.filter((_, i) => i !== idx))
                }
              />
            )}
        </div>

        {/* Footer navigation */}
        <div className="mt-auto flex w-full shrink-0 items-center justify-between gap-2 py-3">
          {submitMutation.isError || syncWarning ? (
            <Button
              type="button"
              variant="outline"
              rounded
              size="lg"
              className="text-primary-9 border-primary-9 mx-auto px-10 font-bold"
              onClick={handleClose}
            >
              Close
            </Button>
          ) : !syncProgress ? (
            <>
              <Button
                rounded
                variant="outline"
                className="text-primary-9 border-primary-9 disabled:border-neutral-1 shadow-bnb size-12"
                size="lg"
                type="button"
                onClick={() => setActiveStep(STEPS[activeStepIndex - 1].key)}
                disabled={isFirstStep}
              >
                <LeftOutlined />
              </Button>

              <Button
                type="button"
                variant="success"
                rounded
                size="lg"
                disabled={!canSubmit || submitMutation.isPending}
                onClick={() => submitMutation.mutate()}
                className={cn('px-10 font-bold', {
                  'bg-neutral-3! text-neutral-5! border-neutral-3!':
                    !canSubmit || submitMutation.isPending,
                })}
              >
                {submitMutation.isPending ? 'Saving...' : 'Confirm'}
              </Button>

              <Button
                rounded
                variant="outline"
                type="button"
                size="lg"
                className="text-primary-9 border-primary-9 disabled:border-neutral-1 shadow-bnb size-12"
                onClick={() => setActiveStep(STEPS[activeStepIndex + 1].key)}
                disabled={isLastStep}
              >
                <RightOutlined />
              </Button>
            </>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}

function AssetsStep({
  assetsLoading,
  visibleAssets,
  newAssetFiles,
  onRemoveAsset,
  onAddAssetFile,
  onRemoveNewAsset,
}: {
  assetsLoading: boolean;
  visibleAssets: IAsset[];
  newAssetFiles: Map<string, { file: File; config: (typeof ASSET_FILE_CONFIGS)[number] }>;
  onRemoveAsset: (asset: IAsset) => void;
  onAddAssetFile: (key: string, file: File, config: (typeof ASSET_FILE_CONFIGS)[number]) => void;
  onRemoveNewAsset: (key: string) => void;
}) {
  if (assetsLoading) return <p className="text-sm text-gray-500">Loading assets...</p>;

  return (
    <div>
      {visibleAssets.length > 0 && (
        <div className="mb-4 flex flex-col gap-2">
          {visibleAssets.map((asset) => (
            <div
              key={asset.id}
              className="border-neutral-2 flex items-center justify-between rounded-lg border p-3"
            >
              <div>
                <span className="text-primary-8 text-sm font-medium">{asset.path}</span>
                <span className="text-primary-5 ml-2 text-xs">{asset.label}</span>
              </div>
              <Button
                type="button"
                variant="icon"
                size="sm"
                className="hover:text-destructive text-primary-5"
                onClick={() => onRemoveAsset(asset)}
              >
                <DeleteOutlined />
              </Button>
            </div>
          ))}
        </div>
      )}

      {ASSET_FILE_CONFIGS.map((config) => {
        const hasExisting = visibleAssets.some((a) => a.label === config.assetLabel);
        const hasNew = newAssetFiles.has(config.key);
        if (hasExisting) return null;

        return (
          <div key={config.key} className="mb-4">
            <span className="text-primary-8 mb-1 block text-sm font-medium">
              {config.label}
              {hasNew && <span className="text-green-600 ml-2 text-xs">(new file staged)</span>}
            </span>
            {hasNew ? (
              <div className="border-neutral-2 flex items-center justify-between rounded-lg border p-3">
                <span className="text-sm">{newAssetFiles.get(config.key)?.file.name}</span>
                <Button
                  type="button"
                  variant="icon"
                  size="sm"
                  className="hover:text-destructive text-primary-5"
                  onClick={() => onRemoveNewAsset(config.key)}
                >
                  <DeleteOutlined />
                </Button>
              </div>
            ) : (
              <AssetUpload
                maxFiles={1}
                multiple={false}
                accept={[...config.accept]}
                acceptLabel={config.acceptLabel}
                onValidateFile={config.validate}
                onFilesChange={(files) => {
                  const file = files[0]?.file instanceof File ? (files[0].file as File) : undefined;
                  if (file) onAddAssetFile(config.key, file, config);
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function ContributionsStep({
  contributionsLoading,
  visibleContributions,
  newContributions,
  onRemoveContribution,
  onAddNewContribution,
  onUpdateNewContribution,
  onRemoveNewContribution,
}: {
  contributionsLoading: boolean;
  visibleContributions: IContributor[];
  newContributions: PendingContribution[];
  onRemoveContribution: (contrib: IContributor) => void;
  onAddNewContribution: () => void;
  onUpdateNewContribution: (idx: number, value: PendingContribution) => void;
  onRemoveNewContribution: (idx: number) => void;
}) {
  if (contributionsLoading)
    return <p className="text-sm text-gray-500">Loading contributions...</p>;

  return (
    <div>
      {visibleContributions.length > 0 && (
        <div className="mb-4 flex flex-col gap-2">
          {visibleContributions.map((contrib) => (
            <div
              key={contrib.id}
              className="border-neutral-2 flex items-center justify-between rounded-lg border p-3"
            >
              <div>
                <span className="text-primary-8 text-sm font-medium">
                  {contrib.agent.pref_label}
                </span>
                <span className="text-primary-5 ml-2 text-xs">{capitalize(contrib.role.name)}</span>
              </div>
              <Button
                type="button"
                variant="icon"
                size="sm"
                className="hover:text-destructive text-primary-5"
                onClick={() => onRemoveContribution(contrib)}
              >
                <DeleteOutlined />
              </Button>
            </div>
          ))}
        </div>
      )}

      {newContributions.map((contrib, idx) => (
        <NewContributionRow
          key={`${contrib.agent_type}-${contrib.agent_id}-${contrib.role_id}`}
          value={contrib}
          onChange={(updated) => onUpdateNewContribution(idx, updated)}
          onRemove={() => onRemoveNewContribution(idx)}
        />
      ))}

      <div className="mt-3 flex justify-end">
        <Button
          type="button"
          variant="outline"
          rounded
          size="lg"
          onClick={onAddNewContribution}
          className={cn(
            'text-primary-6 bg-background hover:bg-neutral-1',
            'hover:border-primary-7 hover:text-primary-7 w-max',
            'not-disabled:bg-primary-9 not-disabled:text-white!',
            'not-disabled:hover:bg-primary-8'
          )}
        >
          <span>Add contribution</span>
          <PlusOutlined />
        </Button>
      </div>
    </div>
  );
}

function ProgressWheel({
  steps,
}: {
  steps: Array<{
    key: string;
    label: string;
    status: 'idle' | 'pending' | 'success' | 'error' | 'warning';
  }>;
}) {
  const completed = steps.filter((s) => s.status === 'success' || s.status === 'warning').length;
  const hasError = steps.some((s) => s.status === 'error');
  const hasWarning = steps.some((s) => s.status === 'warning');
  const progress = steps.length > 0 ? (completed / steps.length) * 100 : 0;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress / 100);

  return (
    <>
      <div className="relative">
        <svg
          className="h-48 w-48 -rotate-90 transform"
          viewBox="0 0 128 128"
          role="img"
          aria-label="Upload progress"
        >
          <circle cx="64" cy="64" r={radius} stroke="#e5e7eb" strokeWidth="4" fill="none" />
          <circle
            cx="64"
            cy="64"
            r={radius}
            stroke={hasError ? '#dc2626' : hasWarning ? '#ea580c' : '#003a8c'}
            strokeWidth="8"
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-300 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span
            className={cn('text-2xl font-bold select-none', {
              'text-red-600': hasError,
              'text-orange-600': hasWarning && !hasError,
              'text-primary-8': !hasError && !hasWarning,
            })}
          >
            {Math.round(progress)}%
          </span>
        </div>
      </div>
      <div className="flex flex-col items-start gap-2">
        {steps.map((step) => (
          <div key={step.key} className="flex items-center gap-2">
            {step.status === 'pending' && <LoadingIcon className="text-primary-6 animate-spin" />}
            {step.status === 'success' && <CheckOutlined className="text-teal-600" />}
            {step.status === 'error' && <CloseOutlined className="text-red-600" />}
            {step.status === 'warning' && <WarningOutlined className="text-orange-600" />}
            {step.status === 'idle' && <div className="bg-primary-8 ml-1 size-3 rounded-full" />}
            <span
              className={cn('select-none text-sm', {
                'text-primary-6': step.status === 'pending',
                'font-bold text-teal-600': step.status === 'success',
                'font-bold text-red-600': step.status === 'error',
                'font-bold text-orange-600': step.status === 'warning',
              })}
            >
              {step.label}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

import { SyncProgressWheel } from './sync-progress-wheel';

function NewContributionRow({
  value,
  onChange,
  onRemove,
}: {
  value: PendingContribution;
  onChange: (v: PendingContribution) => void;
  onRemove: () => void;
}) {
  const AgentRoleDropdown = useMemo(
    () =>
      AsyncSelectFormItem<PaginationFilter, IRole>({
        id: 'update-agent-role-selector',
        dataKey: keyBuilder.roles({ roleType: 'contributor' }),
        queryFn: getRoles,
        getOptionLabel: (l) => capitalize(l.name),
        getOptionValue: (l) => l.id,
        placeholder: 'Select a role...',
        searchPlaceholder: 'Search role...',
        clsx: { trigger: 'rounded-full h-10', content: 'z-[99999]' },
        searchable: false,
      }),
    []
  );

  const agentQueryFns = useAgentQueryFns();

  const AgentDropdown = useMemo(() => {
    if (!value.agent_type) return null;
    const queryFn = agentQueryFns[value.agent_type];
    if (!queryFn) return null;
    return AsyncSelectFormItem<PaginationFilter, Agent>({
      id: `update-agent-${value.agent_type}-selector`,
      dataKey: keyBuilder.agents({ agentType: value.agent_type }),
      queryFn,
      getOptionLabel: (l) => l.pref_label,
      getOptionValue: (l) => l.id,
      placeholder: 'Select...',
      searchPlaceholder: 'Search...',
      clsx: { trigger: 'rounded-full h-10', content: 'z-[99999]' },
      searchable: true,
      searchField: 'pref_label__ilike',
    });
  }, [value.agent_type, agentQueryFns]);

  return (
    <Card className="relative mb-2 gap-0 p-4 shadow-sm!" borderless>
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <span className="text-xs font-medium text-primary-6">Type</span>
          <SelectPopover
            options={AGENT_TYPE_OPTIONS}
            placeholder="Select type..."
            searchable={false}
            selectedValue={value.agent_type || undefined}
            onSelect={(opt) =>
              onChange({ ...value, agent_type: opt?.value as TAgentType, agent_id: '' })
            }
            clsx={{ trigger: 'rounded-full h-10 w-full', content: 'z-[99999]' }}
          />
        </div>
        <div className="flex-1">
          <span className="text-xs font-medium text-primary-6">Role</span>
          <AgentRoleDropdown
            value={value.role_id || undefined}
            onChange={(v: string | undefined) => onChange({ ...value, role_id: v ?? '' })}
          />
        </div>
        <Button
          type="button"
          variant="icon"
          size="sm"
          className="hover:text-destructive text-primary-5 mt-4"
          onClick={onRemove}
        >
          <DeleteOutlined />
        </Button>
      </div>
      {value.agent_type && AgentDropdown && (
        <div className="mt-2">
          <span className="text-xs font-medium text-primary-6">Name</span>
          <AgentDropdown
            value={value.agent_id || undefined}
            onChange={(v: string | undefined) => onChange({ ...value, agent_id: v ?? '' })}
          />
        </div>
      )}
    </Card>
  );
}
