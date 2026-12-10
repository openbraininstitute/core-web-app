---
term: Point neuron
aka:
  - Integrate-and-fire
  - LIF
category: Modelling
short: A neuron model with no shape, reduced to a single voltage.
related:
  - compartment
  - me-model
  - circuit
---

The leaky integrate-and-fire neuron, the simplest, sums its input and emits a spike when the voltage crosses threshold, then resets. Point neurons are thousands of times cheaper than detailed ones, so they are used for very large networks, at the cost of dendritic effects.
