import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AssetContentType, AssetLabel } from '@/api/entitycore/types/shared/global';
import { TaskIOFileItem } from '@/features/scan-config/components/shared/task-io-file-item';
import { ActivityCustomFileRenderer } from '@/features/scan-config/types';

import type { IAsset } from '@/api/entitycore/types/shared/global';
import type { TActivityCustomFile } from '@/features/scan-config/types';

function makeFile(asset: Partial<IAsset>, assetPath?: string): TActivityCustomFile {
  return {
    entity: { id: 'e1' },
    asset: { id: 'a1', path: 'result.json', is_directory: false, ...asset },
    assetPath,
    renderer: ActivityCustomFileRenderer.Default,
  } as unknown as TActivityCustomFile;
}

describe('TaskIOFileItem badge', () => {
  it('names the SONATA circuit entry after the directory, not its config file', () => {
    render(
      <TaskIOFileItem
        file={makeFile(
          { path: 'circuit', is_directory: true, label: AssetLabel.sonata_circuit },
          'circuit_config.json'
        )}
        onSelect={vi.fn()}
      />
    );

    expect(screen.getByText('Circuit directory')).toBeInTheDocument();
    expect(screen.getByText('folder')).toBeInTheDocument();
    expect(screen.queryByText('circuit_config.json')).not.toBeInTheDocument();
  });

  it('names the OBI-ONE config alike in every workflow, whatever its asset label', () => {
    for (const label of [AssetLabel.task_config, AssetLabel.simulation_generation_config]) {
      const { unmount } = render(
        <TaskIOFileItem
          file={makeFile({ path: 'obi_one_coordinate.json', label })}
          onSelect={vi.fn()}
        />
      );
      expect(screen.getByText('OBI-ONE Config')).toBeInTheDocument();
      expect(screen.getByText('json')).toBeInTheDocument();
      unmount();
    }
  });

  it('keeps the generic folder badge for any other directory asset', () => {
    render(
      <TaskIOFileItem
        file={makeFile({
          path: 'figures',
          is_directory: true,
          label: AssetLabel.efeature_extraction_figures,
        })}
        onSelect={vi.fn()}
      />
    );

    expect(screen.getByText('folder')).toBeInTheDocument();
  });

  it('pins the tail of a long name so the run id survives truncation', () => {
    const name = 'EFeature Extraction Result — Dm_16Sept2026_1129';
    const { container } = render(
      <TaskIOFileItem file={makeFile({ path: 'result.json' })} name={name} onSelect={vi.fn()} />
    );

    // the head is what the ellipsis eats; the tail cannot shrink, so it is always readable, and it
    // is cut at the last separator rather than mid-token
    expect(screen.getByText('EFeature Extraction Result — Dm_16Sept2026')).toBeInTheDocument();
    expect(screen.getByText('_1129')).toBeInTheDocument();
    expect(container.querySelector('[data-file-name]')).toHaveAttribute('data-file-name', name);
  });

  it('shows a detail after the name, whole, and names the row by both', () => {
    const { container } = render(
      <TaskIOFileItem
        file={makeFile({ path: 'result.json' })}
        name="Skeletonized morphology"
        detail="bd25e031-e669-41f3-bf16-bf06d62e8cbc"
        onSelect={vi.fn()}
      />
    );

    // the name is not split into head and tail: the detail is what gives way
    expect(screen.getByText('Skeletonized morphology')).toBeInTheDocument();
    expect(screen.getByText('bd25e031-e669-41f3-bf16-bf06d62e8cbc')).toBeInTheDocument();
    const row = container.querySelector('[data-file-name]');
    const fullName = 'Skeletonized morphology (bd25e031-e669-41f3-bf16-bf06d62e8cbc)';
    expect(row).toHaveAttribute('data-file-name', fullName);
    expect(row).toHaveAttribute('title', fullName);
  });

  it('leaves a short name in one piece', () => {
    render(<TaskIOFileItem file={makeFile({ path: 'result.json' })} onSelect={vi.fn()} />);

    expect(screen.getByText('result.json')).toBeInTheDocument();
  });

  it('falls back to the extension for a plain file', () => {
    render(
      <TaskIOFileItem
        file={makeFile({ path: 'out/result.json', content_type: AssetContentType.json })}
        onSelect={vi.fn()}
      />
    );

    expect(screen.getByText('json')).toBeInTheDocument();
  });
});
