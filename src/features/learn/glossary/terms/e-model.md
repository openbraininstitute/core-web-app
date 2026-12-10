---
term: E-model
aka:
  - Electrical model
category: Modelling
short: The set of ion channels and their densities that make a model neuron fire like an e-type.
platform:
  - [Data, Model, E-model]
  - [Workflows, Optimize]
related:
  - me-model
  - e-type
  - ion-channel
  - current-clamp
---

An e-model says which channels sit in the soma, axon and dendrites and how dense they are. The densities are found by optimisation: an algorithm tries values until the model’s features match those extracted from recordings.
