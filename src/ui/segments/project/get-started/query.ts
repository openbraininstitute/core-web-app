import { defineQuery } from 'next-sanity';

import { config } from '@/config';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { TMediaType } from '@/services/sanity/media-type';

export const getQuickAccessQuery = () => {
  const env = config.DEPLOYMENT_ENV;
  let _type = 'quickaccess';
  if (env === 'production') _type = 'quickaccessproduction';

  return defineQuery(
    `*[_type == "${_type}"][]{
      group,
      title,
      "list": list[]{
        description,
        entityId,
        isPreview,
        extendedType,
        title,
        "thumbnail": select(
          assetInfoType == "file" => assetFile.asset->url,
          assetInfoType == "url" => assetFile.asset,
          null
        ),

        "assetLabel": select(
          assetInfoType == "label" => assetLabel,
          null
        )
      }
    }`
  );
};

export const QuickAccessGroupDict = {
  Data: 'data',
  Notebooks: 'notebooks',
  Workflows: 'workflows',
} as const;
export type TQuickAccessGroup = (typeof QuickAccessGroupDict)[keyof typeof QuickAccessGroupDict];

export type TQuickAccessItem = {
  description: string;
  entityId: string;
  isPreview: boolean;
  title: string;
  thumbnail: string | null;
  assetLabel: string | null;
  extendedType: TExtendedEntitiesTypeDict;
};

export interface IQuickAccessList {
  group: TQuickAccessGroup;
  title: string;
  list?: Array<TQuickAccessItem>;
}

export const ProjectHomeGetStartedQuery = defineQuery(
  `*[_type == "projectHome"][0]{
    "getStarted": getStarted[]{
      _key,
      title,
      description,
      label,
      link,
      thumbnailType,
      video,
      "image": image.asset->{"url": url, "width": metadata.dimensions.width, "height": metadata.dimensions.height},
      "resources": resources[]{
        _key,
        label,
        entityType,
        targetType,
        "stagingLink": coalesce(stagingEntityId, stagingLink),
        "productionLink": coalesce(productionEntityId, productionLink)
      }
    }
  }`
);

export const ProjectHomeResourceEntityTypeDict = {
  Data: 'data',
  Workflow: 'workflow',
  Notebook: 'notebook',
} as const;

export type TProjectHomeResourceEntityType =
  (typeof ProjectHomeResourceEntityTypeDict)[keyof typeof ProjectHomeResourceEntityTypeDict];

export type TProjectHomeResource = {
  _key: string;
  label: string;
  entityType: TProjectHomeResourceEntityType | null;
  targetType: string | null;
  stagingLink: string | null;
  productionLink: string | null;
};

export type TProjectHomeGetStartedCard = {
  _key: string;
  title: string;
  description: string;
  label: string;
  link: string;
  thumbnailType: TMediaType;
  video?: string;
  image?: { url: string; width: number; height: number };
  resources: Array<TProjectHomeResource>;
};

export type TProjectHomeData = {
  getStarted: TProjectHomeGetStartedCard[] | null;
};
