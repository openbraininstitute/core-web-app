export type ProjectBalance = {
  proj_id: string;
  balance: string;
  reservation: string;
};

export enum ServiceType {
  Oneshot = 'oneshot',
  Longrun = 'longrun',
}

export enum ServiceSubtype {
  Storage = 'storage',
  IonChannelBuild = 'ion-channel-build',
  IonChannelSim = 'ion-channel-sim',
  NeuronMeshSkeletonization = 'neuron-mesh-skeletonization',
  SingleCellSim = 'single-cell-sim',
  SingleCellBuild = 'single-cell-build',
  SynaptomeSim = 'synaptome-sim',
  SynaptomeBuild = 'synaptome-build',
  MlRetrieval = 'ml-retrieval',
  MlLlm = 'ml-llm',
  Mcp = 'mcp',
  MlRag = 'ml-rag',
  Notebook = 'notebook',
  ResearchAgent = 'research-agent',
  SmallCircuitSim = 'small-circuit-sim',
  // { CircuitScale simulations
  SingleCellSimulation = 'single-sim',
  PairCellSimulation = 'pair-sim',
  SmallMicrocircuitSimulation = 'small-sim',
  MicrocircuitSimulation = 'microcircuit-sim',
  RegionSimulation = 'region-sim',
  SystemSimulation = 'system-sim',
  WholeBrainSimulation = 'whole-brain-sim',
  EM_SYNAPSE_MAPPING = 'em-synapse-mapping',
  // } CircuitScale simulations
  CircuitExtraction = 'circuit-extraction',
  CircuitSimplification = 'circuit-simplification',
  Brian2CircuitSimulation = 'brian2-circuit-simulation',
  NestCircuitSimulation = 'nest-circuit-simulation',
  EModelFeaturesExtraction = 'emodel-features-extraction',
  EModelOptimisation = 'emodel-optimisation',
  EModelValidation = 'emodel-validation',
  SynapseParameterizationSmall = 'synapse-parameterization-small',
  SynapseParameterizationLarge = 'synapse-parameterization-large',
  ExtracellularRecordingArrayBuild = 'extracellular-recording-array-build',
}

export type OneshotReservation = {
  virtualLabId: string;
  projectId: string;
  userId: string;
  type: ServiceType;
  subtype: ServiceSubtype;
  count: number;
};

export type OneshotUsage = {
  virtualLabId: string;
  projectId: string;
  type: ServiceType;
  subtype: ServiceSubtype;
  count: number;
  jobId: string;
  timestamp: number;
};
