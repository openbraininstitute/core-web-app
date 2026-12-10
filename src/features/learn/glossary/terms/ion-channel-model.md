---
term: Ion channel model
category: Modelling
short: The differential equations for how one type of ion channel behaves, written as a NEURON .mod file.
platform:
  - [Data, Model, Ion channel model]
  - [Workflows, Build, Ion channel model]
related:
  - ion-channel
  - hodgkin-huxley
  - nmodl
  - neuron-simulator
---

Ion channel model is a computational model containing the differential equations representing the behavior of a particular ion channel type e.g. voltage-gated potassium channel 1.1 (Kv1.1). Models are built using different formalisms such as Hodgkin-Huxley formalism, [Markov Channel kinetic formalism](https://en.wikipedia.org/wiki/Markov_model), etc. The model file are built written in [NEURON](https://github.com/neuronsimulator/nrn) simulator's [NMODL](https://nrn.readthedocs.io/en/release-9.0/nmodl/language/nmodl.html) language and have a .mod extension. The model can be inserted into any neuronal model and on different sections of the neuron model such as soma, dendrites, axon, etc.
