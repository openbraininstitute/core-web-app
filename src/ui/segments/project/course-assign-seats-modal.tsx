import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { type ChangeEvent, useState } from 'react';

import { errorMessage } from '@/api/workspace-manager/errors';
import { assignSeats } from '@/api/workspace-manager/queries/course';
import { getVirtualLab } from '@/api/workspace-manager/queries/virtual-lab';
import { idempotencyKey } from '@/api/workspace-manager/utils';
import { InformationIcon } from '@/components/icons';
import { SyncProgressWheel } from '@/features/notebooks/components/sync-progress-wheel';
import { syncTemplateNotebooksToStudents } from '@/services/notebooks/sync-template-notebooks';
import { Button } from '@/ui/molecules/button';
import { Modal } from '@/ui/molecules/modal';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

import type { TEnrolment, TStudentInput } from '@/api/workspace-manager/types/schema';

interface AssignSeatsModalProps {
  open: boolean;
  courseId: string;
  enrolments: TEnrolment[];
  onClose: () => void;
  onSuccess: () => void;
  virtualLabId?: string;
}

export function AssignSeatsModal({
  open,
  courseId,
  enrolments,
  onClose,
  onSuccess,
  virtualLabId: propVirtualLabId,
}: AssignSeatsModalProps) {
  const params = useParams();
  const queryClient = useQueryClient();
  const virtualLabId = propVirtualLabId || (params.virtualLabId as string);
  const [requestKey, setRequestKey] = useState(() => idempotencyKey());
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string>('');
  const [filteredStudents, setFilteredStudents] = useState<TStudentInput[]>([]);
  const [existingStudents, setExistingStudents] = useState<TStudentInput[]>([]);
  const [syncProgress, setSyncProgress] = useState<{ completed: number; total: number } | null>(
    null
  );
  const [syncWarning, setSyncWarning] = useState<string | null>(null);

  const resetState = () => {
    setFile(null);
    setFilteredStudents([]);
    setExistingStudents([]);
    setError('');
    setSyncProgress(null);
    setSyncWarning(null);
    assignMutation.reset();
  };

  const assignMutation = useMutation({
    mutationFn: async (students: TStudentInput[]) =>
      assignSeats({ courseId, body: { students }, idempotencyKey: requestKey }),
    onSuccess: async (data) => {
      setRequestKey(idempotencyKey());
      onSuccess();

      const successfulAssignments = data.filter((r) => !r.error);
      if (successfulAssignments.length > 0) {
        try {
          const virtualLabData = await queryClient.fetchQuery({
            queryKey: workspaceManagerKeys.labDetail(virtualLabId),
            queryFn: () => getVirtualLab({ virtualLabId }),
          });
          const templateProjectId = virtualLabData.course?.templateProjectUuid;

          if (templateProjectId) {
            const studentProjectIds = successfulAssignments.flatMap((r) =>
              r.enrolment ? [r.enrolment.projectUuid] : []
            );

            if (studentProjectIds.length > 0) {
              setSyncProgress({ completed: 0, total: 0 });
              const failures = await syncTemplateNotebooksToStudents({
                templateProjectId,
                studentProjectIds,
                context: { virtualLabId, projectId: templateProjectId },
                onProgress: (completed, total) => setSyncProgress({ completed, total }),
              });

              if (failures.length > 0) {
                const names = failures.map((f) => f.name).join(', ');
                setSyncWarning(
                  `Failed to sync ${failures.length} notebook(s): ${names}. You can re-sync manually from the notebooks section.`
                );
              } else {
                setSyncProgress(null);
              }
            }
          }
        } catch {
          setSyncWarning(
            "Couldn't sync template notebooks. You can re-sync manually from the notebooks section."
          );
        }
      }
    },
    onError: (err: unknown) => {
      setError(errorMessage(err, 'Failed to assign seats'));
    },
  });

  const results = assignMutation.data ?? [];

  const parseCSV = (content: string): TStudentInput[] => {
    const lines = content
      .trim()
      .split('\n')
      .filter((line) => line.trim());
    const students: TStudentInput[] = [];
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    for (const line of lines) {
      const parts = line.split(',').map((part) => part.trim());
      if (parts.length !== 2) {
        throw new Error('Each line must contain exactly 2 columns: student_id and email');
      }
      const [studentId, email] = parts;
      if (!studentId || !email) {
        throw new Error('Student ID and email cannot be empty');
      }
      if (!emailRegex.test(email)) {
        throw new Error(`Invalid email format: ${email}`);
      }
      students.push({ studentId, email });
    }

    return students;
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setRequestKey(idempotencyKey());
      setError('');
      setFilteredStudents([]);
      setExistingStudents([]);
      assignMutation.reset();

      try {
        const content = await selectedFile.text();
        const students = parseCSV(content);
        const byId = new Map<string, TStudentInput>();
        const byEmail = new Map<string, TStudentInput>();
        const duplicates: string[] = [];

        for (const s of students) {
          if (byId.has(s.studentId)) {
            duplicates.push(`duplicate student_id: ${s.studentId}`);
          } else if (byEmail.has(s.email)) {
            duplicates.push(`duplicate email: ${s.email}`);
          } else {
            byId.set(s.studentId, s);
            byEmail.set(s.email, s);
          }
        }

        const uniqueInFile = Array.from(byId.values());

        if (duplicates.length > 0) {
          setError(
            `${duplicates.length} duplicate(s) detected in file (by student_id or email) and will be ignored.`
          );
        }

        // Filter out students that already exist in enrolments
        const existingIds = new Set(enrolments.map((e) => e.studentId));
        const existingEmails = new Set(enrolments.map((e) => e.contactEmail));

        const newStudents = uniqueInFile.filter(
          (s) => !existingIds.has(s.studentId) && !existingEmails.has(s.email)
        );
        const alreadyExisting = uniqueInFile.filter(
          (s) => existingIds.has(s.studentId) || existingEmails.has(s.email)
        );

        setFilteredStudents(newStudents);
        setExistingStudents(alreadyExisting);
      } catch (err) {
        setError((err as Error).message || 'Failed to parse CSV file');
        setFile(null);
      }
    }
  };

  const handleUpload = async () => {
    if (!file || filteredStudents.length === 0) {
      setError('Please select a valid file with new students');
      return;
    }

    await assignMutation.mutateAsync(filteredStudents);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const isDisabled = !file || filteredStudents.length === 0 || assignMutation.isPending;

  const successCount = results.filter((r) => !r.error).length;
  const failureCount = results.filter((r) => r.error).length;

  return (
    <Modal open={open} onClose={handleClose} size="sm">
      <div>
        <div className="mb-6">
          <h2 className="text-lg font-bold text-primary-9">Assign Seats</h2>
        </div>

        {!syncProgress && !syncWarning && results.length > 0 && (
          <>
            {successCount > 0 && (
              <div className="mb-4 rounded-lg bg-green-50 p-4">
                <p className="text-sm font-semibold text-green-800">
                  ✓ Successfully assigned {successCount} student(s):
                </p>
                <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-xs text-green-700">
                  {results
                    .filter((r) => !r.error)
                    .map((result) => (
                      <li key={result.studentId}>
                        {result.studentId} - {result.email}
                      </li>
                    ))}
                </ul>
              </div>
            )}

            {failureCount > 0 && (
              <div className="mb-4 rounded-lg bg-red-50 p-4">
                <p className="text-sm font-semibold text-red-800">
                  ✗ Failed to assign {failureCount} student(s):
                </p>
                <ul className="mt-2 max-h-32 space-y-2 overflow-y-auto">
                  {results
                    .filter((r) => r.error)
                    .map((result) => (
                      <li key={result.studentId} className="text-xs text-red-700">
                        <p className="font-medium">{result.studentId}</p>
                        <p className="text-red-600">{result.error?.message || 'Unknown error'}</p>
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </>
        )}

        {!syncProgress && !syncWarning && results.length === 0 && (
          <>
            <div className="mb-6 flex items-start gap-2 rounded-lg bg-blue-50 p-4">
              <InformationIcon iconColor="#1e40af" className="mt-0.5 h-5 w-5 flex-shrink-0" />
              <div className="text-sm text-blue-800">
                <p className="font-semibold">CSV Format (no headers)</p>
                <p className="mt-1">Column 1: Student ID (unique identifier)</p>
                <p>Column 2: Email address</p>
                <p className="mt-2 font-mono text-xs">Example:</p>
                <p className="font-mono text-xs">STU001,student1@example.com</p>
                <p className="font-mono text-xs">STU002,student2@example.com</p>
              </div>
            </div>

            <div className="mb-6">
              <label htmlFor="csv-file" className="block text-sm font-medium text-gray-700">
                Select CSV File
              </label>
              <input
                id="csv-file"
                type="file"
                accept=".csv"
                onChange={handleFileChange}
                className="mt-2 w-full"
                disabled={assignMutation.isPending}
              />
              {file && <p className="mt-2 text-sm text-gray-600">Selected: {file.name}</p>}
            </div>

            {existingStudents.length > 0 && (
              <div className="mb-4 rounded-lg bg-yellow-50 p-4">
                <p className="text-sm font-semibold text-yellow-800">
                  {existingStudents.length} student(s) already enrolled:
                </p>
                <ul className="mt-2 max-h-24 space-y-1 overflow-y-auto text-xs text-yellow-700">
                  {existingStudents.map((student) => (
                    <li key={student.studentId}>
                      {student.studentId} - {student.email}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {filteredStudents.length > 0 && (
              <div className="mb-6 rounded-lg bg-green-50 p-4">
                <p className="text-sm font-semibold text-green-800">
                  Ready to assign {filteredStudents.length} new student(s):
                </p>
                <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-xs text-green-700">
                  {filteredStudents.map((student) => (
                    <li key={student.studentId}>
                      {student.studentId} - {student.email}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {error && (
              <div className="mb-4 rounded-lg bg-red-50 p-4 text-sm text-red-800">{error}</div>
            )}

            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={handleClose}
                disabled={assignMutation.isPending}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={handleUpload}
                disabled={isDisabled}
                className={`flex-1 ${isDisabled ? '!opacity-50 !bg-gray-300 !text-gray-500' : ''}`}
              >
                {assignMutation.isPending ? 'Assigning...' : 'Assign'}
              </Button>
            </div>
          </>
        )}

        {(syncProgress || syncWarning) && (
          <div className="mt-4 flex flex-col items-center gap-3 p-6">
            <SyncProgressWheel
              completed={syncProgress?.completed ?? 0}
              total={syncProgress?.total ?? 0}
              warning={!!syncWarning}
              label={`Syncing notebooks (${syncProgress?.completed ?? 0}/${syncProgress?.total ?? 0})`}
            />
          </div>
        )}

        {syncWarning && (
          <div className="mt-4 flex flex-col items-center gap-3 rounded-lg bg-yellow-50 p-6">
            <p className="text-center text-sm font-medium text-yellow-800">
              Seats were assigned successfully, but notebook sync failed.
            </p>
            <p className="text-center text-xs text-yellow-700">{syncWarning}</p>
          </div>
        )}

        {((!syncProgress && results.length > 0) || syncWarning) && (
          <div className="mt-4 flex gap-3">
            <Button onClick={handleClose} className="flex-1">
              OK
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
