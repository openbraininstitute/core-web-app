'use client';

import { WarningOutlined } from '@ant-design/icons';

import { CourseStudentProjectsDocument } from '@/api/workspace-manager/gql/graphql';
import { patchNotebookMetadataInProjects } from '@/services/notebooks/sync-template-notebooks';
import { Alert, AlertContent, AlertDescription, AlertIcon, AlertTitle } from '@/ui/molecules/alert';
import { Checkbox } from '@/ui/molecules/checkbox';

import type { ApolloClient } from '@apollo/client';

/** The projects of everyone enrolled on the lab's course, minus the template project itself.
 * Reads every page of enrolments (lab admins only). `courseId` is kept to check the course. */
export async function studentProjectIds({
  client,
  virtualLabId,
  courseId,
  templateProjectId,
}: {
  client: ApolloClient;
  virtualLabId: string;
  courseId: string;
  templateProjectId: string;
}) {
  const ids: string[] = [];
  for (let offset = 0; ; offset += 100) {
    // Straight from the server: a stale cached page would miss a student just enrolled.
    const { data } = await client.query({
      query: CourseStudentProjectsDocument,
      variables: { virtualLabUuid: virtualLabId, offset },
      fetchPolicy: 'no-cache',
    });
    const course = data?.virtualLab?.course;
    if (!course || course.uuid !== courseId) break;
    ids.push(...course.enrolments.items.map((e) => e.projectUuid));
    if (!course.enrolments.pageInfo.hasNextPage) break;
  }
  return ids.filter((id) => id !== templateProjectId);
}

/** Releases the assignment ID from a template's student copies. Returns the projects it visited. */
export async function clearAssignmentIdFromStudentCopies({
  client,
  virtualLabId,
  courseId,
  templateProjectId,
  notebookName,
}: {
  client: ApolloClient;
  virtualLabId: string;
  courseId: string;
  templateProjectId: string;
  notebookName: string;
}) {
  const targetProjectIds = await studentProjectIds({
    client,
    virtualLabId,
    courseId,
    templateProjectId,
  });
  await patchNotebookMetadataInProjects({
    virtualLabId,
    notebookName,
    targetProjectIds,
    patch: { assignment_id: null },
  });
  return targetProjectIds;
}

export function AssignmentIdConflictAlert({
  conflictName,
  checkboxId,
  clear,
  onClearChange,
  isCourseTemplate,
}: {
  conflictName: string;
  checkboxId: string;
  clear: boolean;
  onClearChange: (clear: boolean) => void;
  isCourseTemplate: boolean;
}) {
  return (
    <Alert variant="warning" appearance="light" className="mt-3">
      <AlertIcon>
        <WarningOutlined />
      </AlertIcon>
      <AlertContent>
        <AlertTitle>{conflictName} already uses this assignment ID</AlertTitle>
        <AlertDescription>
          Grading launches whichever notebook it finds first, so only one may hold it.
        </AlertDescription>
        <label htmlFor={checkboxId} className="mt-3 flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox
            id={checkboxId}
            checked={clear}
            onCheckedChange={(checked) => onClearChange(checked === true)}
          />
          <span>
            Clear the assignment ID from {conflictName}
            {isCourseTemplate ? ' and from its student copies' : ''}
          </span>
        </label>
      </AlertContent>
    </Alert>
  );
}
