'use client';

import { useState } from 'react';

import {
  GENERATE_CLICKABLE,
  LAUNCH_GREEN,
} from '@/features/scan-config/components/shared/box-class';
import { Modal } from '@/ui/molecules/modal';
import { cn } from '@/utils/css-class';

import type { ICampaignInfo } from '@/features/scan-config/types';

const FIELD_CLASS =
  'w-full rounded-xl border border-neutral-3 bg-white px-3 py-2 text-sm text-primary-9 outline-none placeholder:text-neutral-4 focus:border-primary-7';

/** Asks for the campaign's name and description as it is generated; cancelling keeps what was typed. */
export function CampaignInfoDialog({
  initial,
  submitLabel,
  onCancel,
  onDone,
}: {
  initial: ICampaignInfo;
  submitLabel: string;
  onCancel: (typed: ICampaignInfo) => void;
  onDone: (info: ICampaignInfo) => void;
}) {
  const [name, setName] = useState(initial.campaign_name);
  const [description, setDescription] = useState(initial.campaign_description);
  // On a phone near the top, clear of the keyboard, which waits for a tap. Read as it opens, by a click.
  const phone =
    typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 767px)').matches;
  const ready = !!name.trim() && !!description.trim();
  const cancel = () =>
    onCancel({ campaign_name: name.trim(), campaign_description: description.trim() });

  return (
    <Modal
      open
      position={phone ? 'top' : 'center'}
      focusTrap={!phone}
      onClose={cancel}
      title={<span className="text-primary-9 text-base font-bold">Name your campaign</span>}
      closable={false}
      size="auto"
      className="ring-primary-9/5 shadow-primary-9/35 w-[460px] max-w-[calc(100vw-2rem)] rounded-3xl shadow-[0_24px_60px_-16px] ring-1"
      overlayClassName="bg-neutral-1/45 backdrop-blur-md"
      headerClassName="px-6 pt-6 pb-0"
      bodyClassName="max-h-[calc(100vh-4rem)] px-6 pt-0 pb-6"
    >
      <form
        data-testid="scan-config-campaign-info"
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!ready) return;
          onDone({ campaign_name: name.trim(), campaign_description: description.trim() });
        }}
      >
        <span className="text-xs text-neutral-4">Both are needed before it is generated.</span>
        <label className="flex flex-col gap-1">
          <span className="text-primary-9 text-xs font-semibold">Campaign name</span>
          <input
            type="text"
            data-testid="scan-config-campaign-info-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. VPM replay into the barrel column"
            className={FIELD_CLASS}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-primary-9 text-xs font-semibold">Description</span>
          <textarea
            data-testid="scan-config-campaign-info-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            placeholder="What this campaign is for"
            className={cn(FIELD_CLASS, 'resize-none')}
          />
        </label>
        <div className="mt-1 flex justify-end gap-2">
          <button
            type="button"
            onClick={cancel}
            className="text-primary-9 rounded-full px-4 py-2 text-sm font-semibold hover:bg-neutral-1"
          >
            Cancel
          </button>
          <button
            type="submit"
            data-testid="scan-config-campaign-info-submit"
            aria-disabled={!ready}
            className={cn(
              'rounded-full px-5 py-2 text-sm font-semibold',
              ready
                ? cn(LAUNCH_GREEN, GENERATE_CLICKABLE, 'text-white')
                : 'cursor-default bg-neutral-1 text-neutral-4'
            )}
          >
            {submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
