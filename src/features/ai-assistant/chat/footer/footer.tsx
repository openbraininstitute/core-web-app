import { useAtom } from 'jotai';

import { AgentChatStatus } from '@/services/ai-agent/constants';

import { useFileAttachments } from '../../hooks/use-file-attachments';
import { promptAtom } from '../../state';
import Prompt from '../prompt';

import type { TAgentChatStatus } from '@/services/ai-agent/constants';
import type { FileAttachment } from '../../hooks/use-file-attachments';

interface FooterProps {
  className?: string;
  status: TAgentChatStatus;
  threadId: string | undefined;
  onPrompt(prompt: string, files?: File[]): void;
  messagesCount: number;
  stop(): void;
  isLoadingSuggestions?: boolean;
  isUploading?: boolean;
  hasUnresolvedApprovals?: boolean;
  open?: boolean;
}

const isStreaming = (status: FooterProps['status']) =>
  status === AgentChatStatus.Streaming || status === AgentChatStatus.Submitted;

export default function Footer({
  className,
  status,
  onPrompt,
  stop,
  threadId,
  isUploading,
  hasUnresolvedApprovals,
  open,
}: FooterProps) {
  const [prompt, setPrompt] = useAtom(promptAtom);
  const { attachments, addFiles, removeAttachment, clearAttachments, handlePaste } =
    useFileAttachments();

  const handlePrompt = (value: string) => {
    const files =
      attachments.length > 0 ? attachments.map((a: FileAttachment) => a.file) : undefined;
    onPrompt(value, files);
    setPrompt('');
    clearAttachments();
  };

  return (
    <footer className={className}>
      <Prompt
        value={prompt}
        onChange={setPrompt}
        onClick={handlePrompt}
        disabled={!threadId || isUploading || hasUnresolvedApprovals}
        isStreaming={hasUnresolvedApprovals ? false : isStreaming(status) || !!isUploading}
        onCancel={stop}
        attachments={attachments}
        onAddFiles={addFiles}
        onRemoveAttachment={removeAttachment}
        onPaste={handlePaste}
        open={open}
        disabledReason={
          hasUnresolvedApprovals ? 'Approve or reject the pending tool call to continue' : undefined
        }
      />
    </footer>
  );
}
