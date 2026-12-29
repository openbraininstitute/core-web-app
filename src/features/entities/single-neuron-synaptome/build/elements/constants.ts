export const SECTION_TARGET_MAPPING = {
  apic: 'Apical dendrites',
  axon: 'Axon',
  basal: 'Basal dendrites',
  dend: 'Basal dendrites',
  myelin: 'Myelin',
  soma: 'Soma',
};

export type SectionTargetMappingKeys = keyof typeof SECTION_TARGET_MAPPING;
