import { RiCloseLine } from '@remixicon/react';
import { useQueryClient } from '@tanstack/react-query';
import { type DynamicToolUIPart, getToolName, type ToolUIPart } from 'ai';
import Link from 'next/link';
import { useState } from 'react';

import { CheckIcon } from '@/components/icons';
import Chevron from '@/components/icons/Chevron';
import HelpIconI from '@/components/icons/HelpIcon';
import { useAccessToken } from '@/hooks/useAccessToken';
import { serviceAiAgentPatchSettings } from '@/services/ai-agent/api/settings';
import { ToolCallState } from '@/services/ai-agent/constants';
import { useAITools } from '@/services/ai-agent/tools/tools';
import { keyBuilderAI } from '@/ui/use-query-keys/ai-assistant';
import { cn } from '@/utils/css-class';

import { IconGear } from '../../icons/gear';
import LoadingDots from './loading-dots/loading-dots';
import { ToolPayload, useViewMode } from './tool-payload';
import { ViewToggle } from './tool-payload/ViewToggle';

import type { AIAssistantTool } from '@/services/ai-agent/tools/ai-assistant-tool';

import styles from './tools-progress.module.css';

/** Tools gated by the requireApprovalForCodeExecution user setting. */
const SANDBOX_HIL_TOOLS = new Set(['execute-python', 'execute-shell', 'kill-sandbox']);

export type ApprovalResponseFn = (params: {
  id: string;
  approved: boolean;
  reason?: string;
}) => void | PromiseLike<void>;

interface ToolsProgressProps {
  className?: string;
  part: ToolUIPart | DynamicToolUIPart;
  addToolApprovalResponse?: ApprovalResponseFn | null;
}

export default function ToolsProgress({
  className,
  part,
  addToolApprovalResponse,
}: ToolsProgressProps) {
  const tools = useAITools();
  const accessToken = useAccessToken() ?? '';
  const queryClient = useQueryClient();
  const [expandedToolKeys, setExpandedToolKeys] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState<'arguments' | 'result'>('arguments');
  const [viewMode] = useViewMode();
  const [isAutoApproving, setIsAutoApproving] = useState(false);

  const toggleExpanded = (key: string) => {
    setExpandedToolKeys((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(key)) {
        newSet.delete(key);
      } else {
        newSet.add(key);
      }
      return newSet;
    });
  };

  if (!tools) return null;

  const toolsState = getToolsState(part, tools);
  if (toolsState === null) return null;

  const { tool, state, key } = toolsState;
  const Icon = tool.icon;
  const isExpanded = expandedToolKeys.has(key);
  const toolName = getToolName(part);
  const isSandboxHilTool = Boolean(toolName && SANDBOX_HIL_TOOLS.has(toolName));

  // Approval states
  const isApprovalRequested = state === ToolCallState.ApprovalRequested;
  // Auto-expand approval cards so users see what they're approving
  const isEffectivelyExpanded = isExpanded || isApprovalRequested;
  const isApprovalResponded = state === ToolCallState.ApprovalResponded;
  const isOutputDenied = state === ToolCallState.OutputDenied;

  // Running means not in a terminal state AND not in an approval state
  const isRunning =
    state !== ToolCallState.OutputAvailable &&
    state !== ToolCallState.OutputError &&
    !isApprovalRequested &&
    !isApprovalResponded &&
    !isOutputDenied;
  const isError = state === ToolCallState.OutputError;

  const handleApprove = () => {
    if (addToolApprovalResponse && isApprovalRequested && 'approval' in part && part.approval) {
      addToolApprovalResponse({ id: part.approval.id, approved: true });
    }
  };

  const handleReject = () => {
    if (addToolApprovalResponse && isApprovalRequested && 'approval' in part && part.approval) {
      addToolApprovalResponse({ id: part.approval.id, approved: false });
    }
  };

  const handleAlwaysAllow = async () => {
    if (
      !addToolApprovalResponse ||
      !isApprovalRequested ||
      !('approval' in part) ||
      !part.approval ||
      !accessToken ||
      isAutoApproving
    ) {
      return;
    }

    setIsAutoApproving(true);
    try {
      await serviceAiAgentPatchSettings({
        accessToken,
        requireApprovalForCodeExecution: false,
      });
      queryClient.setQueryData(keyBuilderAI.settings(), {
        requireApprovalForCodeExecution: false,
      });
      void queryClient.invalidateQueries({ queryKey: keyBuilderAI.settings() });
      addToolApprovalResponse({ id: part.approval.id, approved: true });
    } catch {
      setIsAutoApproving(false);
    }
  };

  // Approval-requested: inline card using the same layout as other states
  if (isApprovalRequested) {
    return (
      <div className={cn(styles.container, className)}>
        <div
          className={cn(
            styles.card,
            styles.cardApproval,
            isEffectivelyExpanded && styles.cardExpanded
          )}
          key={key}
        >
          <button
            type="button"
            className={styles.header}
            onClick={() => toggleExpanded(key)}
            aria-label={isEffectivelyExpanded ? 'Collapse details' : 'Expand details'}
            aria-expanded={isEffectivelyExpanded}
          >
            <div className={cn(styles.iconWrapper, styles.iconWrapperApproval)}>
              <Icon />
            </div>
            <div className={styles.content}>
              <div className={styles.toolName}>{tool.name}</div>
              <div className={cn(styles.status, styles.statusApproval)}>
                <span>Approval needed</span>
              </div>
            </div>
            <div className={styles.actions}></div>
          </button>

          {/* Expandable Details — always open for approval */}
          <section
            className={cn(
              styles.details,
              isEffectivelyExpanded ? styles.detailsOpen : styles.detailsClosed
            )}
            aria-hidden={!isEffectivelyExpanded}
            aria-label={`${tool.name} details`}
          >
            <div className={styles.detailsInner}>
              <DetailsTabBar
                activeTab="arguments"
                setActiveTab={() => {}}
                hasArguments={
                  part.input != null &&
                  typeof part.input === 'object' &&
                  Object.keys(part.input as Record<string, unknown>).length > 0
                }
                hasResult={false}
              />
              {part.input != null &&
              typeof part.input === 'object' &&
              Object.keys(part.input as Record<string, unknown>).length > 0 ? (
                <div className={styles.section}>
                  <ToolPayload value={part.input} mode={viewMode} isFirst />
                </div>
              ) : null}
            </div>
          </section>

          {/* Approval action bar */}
          <div className={styles.approvalBar}>
            <button
              type="button"
              className={styles.approvalBarReject}
              onClick={handleReject}
              disabled={isAutoApproving}
            >
              <RiCloseLine size={14} />
              <span>Reject</span>
            </button>
            {isSandboxHilTool && (
              <button
                type="button"
                className={styles.approvalBarAlwaysAllow}
                onClick={() => {
                  void handleAlwaysAllow();
                }}
                disabled={isAutoApproving}
                title="Approve this call and stop asking for code-execution approval. You can turn it back on in Settings."
              >
                <span>{isAutoApproving ? 'Saving…' : 'Always allow'}</span>
              </button>
            )}
            <button
              type="button"
              className={styles.approvalBarApprove}
              onClick={handleApprove}
              disabled={isAutoApproving}
            >
              <CheckIcon style={{ width: 12, height: 9 }} />
              <span>Run tool</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Approval-responded card — show decision state while waiting for batch
  if (isApprovalResponded) {
    const wasApproved = 'approval' in part && (part as any).approval?.approved === true;

    return (
      <div className={cn(styles.container, className)}>
        <div
          className={cn(
            styles.card,
            wasApproved ? styles.cardRunning : styles.cardDenied,
            isExpanded && styles.cardExpanded
          )}
          key={key}
        >
          <button
            className={styles.header}
            onClick={() => toggleExpanded(key)}
            aria-label={isExpanded ? 'Collapse details' : 'Expand details'}
            aria-expanded={isExpanded}
            type="button"
          >
            <div
              className={cn(
                styles.iconWrapper,
                wasApproved ? styles.iconWrapperRunning : undefined
              )}
            >
              {wasApproved ? <IconGear className={styles.spinningIcon} /> : <Icon />}
            </div>
            <div className={styles.content}>
              <div className={styles.toolName}>{tool.name}</div>
              <div
                className={cn(
                  styles.status,
                  wasApproved ? styles.statusRunning : styles.statusDenied
                )}
              >
                {wasApproved ? (
                  <>
                    <LoadingDots />
                    <span className={styles.statusText}>Resuming</span>
                  </>
                ) : (
                  <>
                    <RiCloseLine className={styles.checkIcon} />
                    <span>Rejected</span>
                  </>
                )}
              </div>
            </div>
            <div className={styles.actions}>
              <div className={styles.expandButton}>
                <Chevron className={cn(styles.chevron, isExpanded && styles.chevronExpanded)} />
              </div>
            </div>
          </button>

          {/* Expandable Details */}
          <section
            className={cn(styles.details, isExpanded ? styles.detailsOpen : styles.detailsClosed)}
            aria-hidden={!isExpanded}
            aria-label={`${tool.name} details`}
          >
            <div className={styles.detailsInner}>
              <DetailsTabBar
                activeTab="arguments"
                setActiveTab={() => {}}
                hasArguments={
                  part.input != null &&
                  typeof part.input === 'object' &&
                  Object.keys(part.input as Record<string, unknown>).length > 0
                }
                hasResult={false}
              />
              {part.input != null &&
              typeof part.input === 'object' &&
              Object.keys(part.input as Record<string, unknown>).length > 0 ? (
                <div className={styles.section}>
                  <ToolPayload value={part.input} mode={viewMode} isFirst />
                </div>
              ) : null}
            </div>
          </section>
        </div>
      </div>
    );
  }

  // Output-denied card
  if (isOutputDenied) {
    return (
      <div className={cn(styles.container, className)}>
        <div className={cn(styles.card, styles.cardDenied)} key={key}>
          <button
            className={styles.header}
            onClick={() => toggleExpanded(key)}
            aria-label={isExpanded ? 'Collapse details' : 'Expand details'}
            aria-expanded={isExpanded}
            type="button"
          >
            <div className={styles.iconWrapper}>
              <Icon />
            </div>
            <div className={styles.content}>
              <div className={styles.toolName}>{tool.name}</div>
              <div className={cn(styles.status, styles.statusDenied)}>
                <RiCloseLine className={styles.checkIcon} />
                <span>Denied</span>
              </div>
            </div>
            <div className={styles.actions}>
              <div className={styles.expandButton}>
                <Chevron className={cn(styles.chevron, isExpanded && styles.chevronExpanded)} />
              </div>
            </div>
          </button>

          {/* Expandable Details */}
          <section
            className={cn(styles.details, isExpanded ? styles.detailsOpen : styles.detailsClosed)}
            aria-hidden={!isExpanded}
            aria-label={`${tool.name} details`}
          >
            <div className={styles.detailsInner}>
              <DetailsTabBar
                activeTab="arguments"
                setActiveTab={() => {}}
                hasArguments={
                  part.input != null &&
                  typeof part.input === 'object' &&
                  Object.keys(part.input as Record<string, unknown>).length > 0
                }
                hasResult={false}
              />
              {part.input != null &&
              typeof part.input === 'object' &&
              Object.keys(part.input as Record<string, unknown>).length > 0 ? (
                <div className={styles.section}>
                  <ToolPayload value={part.input} mode={viewMode} isFirst />
                </div>
              ) : null}
            </div>
          </section>
        </div>
      </div>
    );
  }

  // Default: running / complete / error
  return (
    <div className={cn(styles.container, className)}>
      <div
        className={cn(
          styles.card,
          isRunning && styles.cardRunning,
          isError && styles.cardError,
          isExpanded && styles.cardExpanded
        )}
        key={key}
      >
        {/* Header */}
        <button
          className={styles.header}
          onClick={() => toggleExpanded(key)}
          aria-label={isExpanded ? 'Collapse details' : 'Expand details'}
          aria-expanded={isExpanded}
          type="button"
        >
          <div className={cn(styles.iconWrapper, isRunning && styles.iconWrapperRunning)}>
            {isRunning ? <IconGear className={styles.spinningIcon} /> : <Icon />}
          </div>

          <div className={styles.content}>
            <div className={styles.toolName}>{tool.name}</div>

            <div
              className={cn(
                styles.status,
                isRunning && styles.statusRunning,
                isError && styles.statusError,
                !isRunning && !isError && styles.statusComplete
              )}
            >
              {isRunning ? (
                <>
                  <LoadingDots />
                  <span className={styles.statusText}>Running</span>
                </>
              ) : isError ? (
                <>
                  <RiCloseLine className={styles.checkIcon} />
                  <span>Error</span>
                </>
              ) : (
                <>
                  <CheckIcon className={styles.checkIcon} />
                  <span>Complete</span>
                </>
              )}
            </div>
          </div>

          <div className={styles.actions}>
            <div className={styles.expandButton}>
              <Chevron className={cn(styles.chevron, isExpanded && styles.chevronExpanded)} />
            </div>

            <Link
              href={tool.docURL()}
              target="documentation"
              aria-label="Tool information"
              className={cn(styles.helpButton)}
              onClick={(e) => e.stopPropagation()}
            >
              <HelpIconI className={styles.helpIcon} />
            </Link>
          </div>
        </button>

        {/* Expandable Details */}
        <section
          className={cn(styles.details, isExpanded ? styles.detailsOpen : styles.detailsClosed)}
          aria-hidden={!isExpanded}
          aria-label={`${tool.name} details`}
        >
          <div className={styles.detailsInner}>
            {/* Tab bar */}
            <DetailsTabBar
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              hasArguments={
                part.input != null &&
                typeof part.input === 'object' &&
                Object.keys(part.input as Record<string, unknown>).length > 0
              }
              hasResult={
                (part.state === ToolCallState.OutputAvailable && part.output != null) ||
                (part.state === ToolCallState.OutputError && 'errorText' in part)
              }
            />

            {/* Tab content */}
            {activeTab === 'arguments' &&
            part.input != null &&
            typeof part.input === 'object' &&
            Object.keys(part.input as Record<string, unknown>).length > 0 ? (
              <div className={styles.section}>
                <ToolPayload value={part.input} mode={viewMode} isFirst />
              </div>
            ) : null}

            {activeTab === 'result' &&
            part.state === ToolCallState.OutputAvailable &&
            part.output != null ? (
              <div className={styles.section}>
                <ToolPayload value={part.output} mode={viewMode} isFirst />
              </div>
            ) : null}

            {activeTab === 'result' &&
            part.state === ToolCallState.OutputError &&
            'errorText' in part ? (
              <div className={styles.section}>
                <pre className={cn(styles.codeBlock, styles.errorText)}>
                  {(part as unknown as { errorText: string }).errorText}
                </pre>
              </div>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}

type ToolsStates = {
  tool: AIAssistantTool;
  state: (ToolUIPart | DynamicToolUIPart)['state'];
  key: string;
};

/* === Tab bar for details panel === */

interface DetailsTabBarProps {
  activeTab: 'arguments' | 'result';
  setActiveTab: (tab: 'arguments' | 'result') => void;
  hasArguments: boolean;
  hasResult: boolean;
}

function DetailsTabBar({ activeTab, setActiveTab, hasArguments, hasResult }: DetailsTabBarProps) {
  return (
    <div className={styles.tabBar}>
      <div className={styles.tabButtons}>
        {hasArguments && (
          <button
            type="button"
            className={cn(styles.tabButton, activeTab === 'arguments' && styles.tabButtonActive)}
            onClick={() => setActiveTab('arguments')}
          >
            Arguments
          </button>
        )}
        {hasResult && (
          <button
            type="button"
            className={cn(styles.tabButton, activeTab === 'result' && styles.tabButtonActive)}
            onClick={() => setActiveTab('result')}
          >
            Result
          </button>
        )}
      </div>
      <ViewToggle />
    </div>
  );
}

function getToolsState(
  part: ToolUIPart | DynamicToolUIPart,
  tools: AIAssistantTool[]
): ToolsStates | null {
  const toolName = getToolName(part);
  if (!toolName) return null;
  const tool = tools.find((t) => t.id === toolName);
  if (!tool) return null;
  const key = `${toolName}-${tool.id}`;

  return {
    tool,
    state: part.state,
    key,
  };
}
