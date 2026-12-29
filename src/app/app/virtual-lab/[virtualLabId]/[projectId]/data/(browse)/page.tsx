import { CellCompositionExplorer } from '@/features/cell-composition/elements/cell-composition-explorer';
import { AntdStylesFirst } from '@/theme/antd-styles-first';
import { Atlas } from '@/ui/segments/explore/atlas';

export default async function Page() {
  return (
    <>
      <AntdStylesFirst />
      <Atlas>
        <CellCompositionExplorer />
      </Atlas>
    </>
  );
}
