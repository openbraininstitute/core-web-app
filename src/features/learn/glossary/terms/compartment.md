---
term: Compartment
aka:
  - Segment
category: Modelling
short: A short piece of a neuron treated as having one voltage, the unit a model is solved in.
related:
  - morphology
  - hodgkin-huxley
  - neuron-simulator
---

A detailed model chops the morphology into many small compartments, each with its own channels, joined by the resistance of the cytoplasm. Solving them together shows how signals spread and fade along dendrites and axon.

A point neuron is the extreme case: the whole cell in one compartment.
