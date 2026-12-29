type PortableTextMark = {
  _key: string;
  _type: string;
  [key: string]: any;
};

type PortableTextChild = {
  _type: 'span' | string;
  _key: string;
  text?: string;
  marks?: string[];
  [key: string]: any;
};

type PortableTextBlock = {
  _type: string;
  _key: string;
  style?: string;
  children?: PortableTextChild[];
  markDefs?: PortableTextMark[];
  level?: number;
  listItem?: string;
  [key: string]: any;
};

type PortableText = PortableTextBlock[];

export type StepProps = {
  title: string;
  content: PortableText | null;
  time: number | null;
};

export type TutorialProps = {
  url: string | null;
  title: string | null;
  slug: string;
  description: string;
  imageURL: string;
  imageWidth: number;
  imageHeight: number;
};

export type ContentForTutorialItem = {
  tutorialOrder: TutorialProps[];
};

export type ContentForFeatureItem = {
  Feature_title: string;
  Description: string;
  Topic: string;
  Scale: string;
  Status: string;
};

export type ContentForGlossaryItem = {
  Name: string;
  New_suggested_name: string;
  Description: string;
  definition: PortableTextBlock[];
  Data_Type: string;
  Scale: string;
  Status: string;
};
