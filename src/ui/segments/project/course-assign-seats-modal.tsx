import { useMutation } from '@apollo/client/react';
import { type ChangeEvent, useState } from 'react';

import { errorMessage, unwrapPayload } from '@/api/workspace-manager/errors';
import { AssignSeatsDocument } from '@/api/workspace-manager/gql/graphql';
import { InformationIcon } from '@/components/icons';
import { SyncProgressWheel } from '@/features/notebooks/components/sync-progress-wheel';
import { syncTemplateNotebooksToStudents } from '@/services/notebooks/sync-template-notebooks';
import { Button } from '@/ui/molecules/button';
import { Modal } from '@/ui/molecules/modal';

import type { ApolloCache } from '@apollo/client';
import type { AssignSeatsMutation } from '@/api/workspace-manager/gql/graphql';

type Student = { student_id: string; email: string };
type Assignment = AssignSeatsMutation['assignSeats']['assignments'][number];

/** After seats are assigned or dropped: the course's lists and the lab's projects changed. The
 * screens showing them read them again. */
export function evictCourseLists(cache: ApolloCache, courseUuid: string, virtualLabUuid: string) {
  const course = cache.identify({ __typename: 'Course', uuid: courseUuid });
  cache.evict({ id: course, fieldName: 'enrolments' });
  cache.evict({ id: course, fieldName: 'seats' });
  cache.evict({
    id: cache.identify({ __typename: 'VirtualLab', uuid: virtualLabUuid }),
    fieldName: 'projects',
  });
  cache.gc();
}

/** A student got a seat; PROVISIONING means the project is still being set up. */
const isAssigned = (a: Assignment) => !!a.enrolment && a.state !== 'FAILED';

interface AssignSeatsModalProps {
  open: boolean;
  courseId: string;
  virtualLabId: string;
  templateProjectId: string;
  enrolments: Array<{ studentId: string; contactEmail: string }>;
  onClose: () => void;
}

export function AssignSeatsModal({
  open,
  courseId,
  virtualLabId,
  templateProjectId,
  enrolments,
  onClose,
}: AssignSeatsModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string>('');
  const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);
  const [existingStudents, setExistingStudents] = useState<Student[]>([]);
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

  const [assign, assignMutation] = useMutation(AssignSeatsDocument, {
    update: (cache) => evictCourseLists(cache, courseId, virtualLabId),
  });

  const syncNotebooks = async (assignments: Assignment[]) => {
    const studentProjectIds = assignments.flatMap((a) =>
      isAssigned(a) && a.enrolment ? [a.enrolment.projectUuid] : []
    );
    if (studentProjectIds.length === 0) return;
    try {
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
    } catch {
      setSyncWarning(
        "Couldn't sync template notebooks. You can re-sync manually from the notebooks section."
      );
    }
  };

  const results = assignMutation.data?.assignSeats.assignments ?? [];

  const parseCSV = (content: string): Student[] => {
    const lines = content
      .trim()
      .split('\n')
      .filter((line) => line.trim());
    const students: Student[] = [];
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
      students.push({ student_id: studentId, email });
    }

    return students;
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setError('');
      setFilteredStudents([]);
      setExistingStudents([]);
      assignMutation.reset();

      try {
        const content = await selectedFile.text();
        const students = parseCSV(content);
        const byId = new Map<string, Student>();
        const byEmail = new Map<string, Student>();
        const duplicates: string[] = [];

        for (const s of students) {
          if (byId.has(s.student_id)) {
            duplicates.push(`duplicate student_id: ${s.student_id}`);
          } else if (byEmail.has(s.email)) {
            duplicates.push(`duplicate email: ${s.email}`);
          } else {
            byId.set(s.student_id, s);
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
          (s) => !existingIds.has(s.student_id) && !existingEmails.has(s.email)
        );
        const alreadyExisting = uniqueInFile.filter(
          (s) => existingIds.has(s.student_id) || existingEmails.has(s.email)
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

    try {
      const { data } = await assign({
        variables: {
          input: {
            courseUuid: courseId,
            students: filteredStudents.map((st) => ({ email: st.email, studentId: st.student_id })),
          },
        },
      });
      await syncNotebooks(unwrapPayload(data?.assignSeats).assignments);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const isDisabled = !file || filteredStudents.length === 0 || assignMutation.loading;

  const successCount = results.filter(isAssigned).length;
  const failureCount = results.length - successCount;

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
                  {results.filter(isAssigned).map((result) => (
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
                    .filter((r) => !isAssigned(r))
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
                disabled={assignMutation.loading}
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
                    <li key={student.student_id}>
                      {student.student_id} - {student.email}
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
                    <li key={student.student_id}>
                      {student.student_id} - {student.email}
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
                disabled={assignMutation.loading}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={handleUpload}
                disabled={isDisabled}
                className={`flex-1 ${isDisabled ? '!opacity-50 !bg-gray-300 !text-gray-500' : ''}`}
              >
                {assignMutation.loading ? 'Assigning...' : 'Assign'}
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
