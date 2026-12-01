'use client';

import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';

import { listBox } from '@/features/learn/ui/category-tiles';
import { useAITool } from '@/services/ai-agent/tools/tools';
import { cn } from '@/utils/css-class';

import type { AIAssistantTool } from '@/services/ai-agent/tools/ai-assistant-tool/ai-assistant-tool';

/** How the assistant is reached, and what it does with its tools: on each tool's card. */
const WAYS_IN =
  'Open the AI assistant from the panel at the side of any page (or its AI button in the top menu) and ask in your own words. It picks the tools it needs for the question, such as searching the literature or the web, or finding the platform’s data. While it works, each tool it calls shows in the chat, with a link back to its page here.';

/**
 * The left-hand side for the AI chat tools, in the same faint box as the glossary: what the
 * assistant is, a search, and the tools it can use, A to Z.
 */
export function AiToolsIndex({
  tools,
  selected,
  onSelect,
}: {
  /** Undefined while they load, null if they could not be. */
  tools: AIAssistantTool[] | null | undefined;
  selected?: AIAssistantTool;
  onSelect: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const shown = (tools ?? []).filter((t) => !q || t.name.toLowerCase().includes(q));
  const lb = listBox();

  return (
    <div className={lb.box}>
      <p className="px-[4px] text-[12.5px] leading-[18px] text-[#595959]">
        The tools the AI assistant can use to answer you.
      </p>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search the tools"
        aria-label="Search the AI chat tools"
        className="h-[38px] shrink-0 rounded-full border border-[#e8e8e8] bg-white px-[16px] text-[13px] text-[#002766] outline-none placeholder:text-[#bfbfbf] focus:border-[#003a8c]"
      />
      <div className="secondary-scrollbar -mr-[6px] min-h-0 flex-1 overflow-y-auto pr-[6px]">
        {tools === undefined ? (
          <p className="px-[4px] py-[20px] text-center text-[13px] text-[#8c8c8c]">Loading…</p>
        ) : tools === null || tools.length === 0 ? (
          <p className="px-[4px] py-[20px] text-center text-[13px] text-[#8c8c8c]">
            The assistant’s tools could not be loaded.
          </p>
        ) : shown.length === 0 ? (
          <p className="px-[4px] py-[20px] text-center text-[13px] text-[#8c8c8c]">
            Nothing matches “{query}”.
          </p>
        ) : (
          <ul className="flex flex-col gap-[4px]">
            {shown.map((tool) => {
              const on = tool.id === selected?.id;
              const Icon = tool.icon;
              return (
                <li key={tool.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    data-learn="row"
                    onClick={() => onSelect(tool.id)}
                    className={cn(
                      'flex w-full items-center gap-[10px] rounded-[10px] px-[12px] py-[9px] text-left text-[13.5px] leading-[19px] font-semibold text-[#002766] transition-shadow',
                      on
                        ? 'bg-[#bae7ff] shadow-[inset_0_0_0_1.5px_#003a8c]'
                        : 'bg-white shadow-[inset_0_0_0_1px_#f0f0f0] hover:shadow-[inset_0_0_0_1px_#d9d9d9]'
                    )}
                  >
                    <span className="flex size-[18px] shrink-0 items-center justify-center text-[12px] text-[#003a8c]">
                      <Icon />
                    </span>
                    <span className="min-w-0 flex-1 truncate">{tool.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

/** A tool's description, as the assistant gives it, fetched once the tool is shown. */
function ToolDescription({ tool }: { tool: AIAssistantTool }) {
  const detailed = useAITool(tool.id);
  if (detailed === undefined) return <p className="text-[#8c8c8c]">Loading…</p>;
  const description = detailed?.description || tool.description;
  if (!description) return <p className="text-[#8c8c8c]">No description yet.</p>;
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]} rehypePlugins={[rehypeRaw]}>
      {description}
    </ReactMarkdown>
  );
}

/** The right-hand side for the AI chat tools: one tool, what it does, and how to use the assistant. */
export function AiToolCard({ tool, className }: { tool?: AIAssistantTool; className?: string }) {
  return (
    <section className={cn(className, 'pt-[12px] pr-[44px] pb-[34px] pl-[40px] max-md:px-[20px]')}>
      <div className="flex max-w-[760px] flex-col gap-[22px]">
        <header data-learn="head" className="flex min-h-[86px] items-center">
          <div className="flex flex-col gap-[7px]">
            <h1 className="text-[31px] leading-[38px] font-bold text-[#002766] max-md:text-[26px] max-md:leading-[32px]">
              {tool?.name ?? 'AI chat tools'}
            </h1>
            <p className="text-[12.5px] leading-[17px] text-[#8c8c8c]">
              {tool ? 'A tool the AI assistant can use' : 'The AI assistant and its tools'}
            </p>
          </div>
        </header>
        {tool && (
          <div className="text-[15px] leading-[25px] text-[#262626] [&_a]:text-[#1890ff] [&_li]:ml-[20px] [&_ol]:list-decimal [&_p]:mb-[12px] [&_ul]:list-disc">
            <ToolDescription key={tool.id} tool={tool} />
          </div>
        )}
        <div className="rounded-[12px] bg-[#f5f9ff] px-[20px] py-[16px]">
          <h2 className="mb-[6px] text-[11px] leading-[15px] font-bold tracking-[0.8px] text-[#8c8c8c] uppercase">
            Using the assistant
          </h2>
          <p className="text-[14px] leading-[22px] text-[#595959]">{WAYS_IN}</p>
        </div>
      </div>
    </section>
  );
}
