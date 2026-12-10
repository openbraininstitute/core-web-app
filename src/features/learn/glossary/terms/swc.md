---
term: Morphology file formats
aka:
  - SWC
  - ASC
  - H5
category: Modelling
short: "The file types neuron shapes are stored in: SWC, Neurolucida ASC and HDF5."
platform:
  - [Data, Experimental, Morphology]
related:
  - morphology
  - skeletonization
---

SWC is a plain table, one point per line with its type (soma, axon, dendrite), position, radius and parent. Neurolucida’s ASC also keeps contours and annotations, and HDF5 (H5) is compact for large numbers of cells. Tools convert between them.
