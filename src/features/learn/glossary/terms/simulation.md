---
term: Simulation
category: Simulation
short: Running a model forward in time to see what it does.
platform:
  - [Workflows, Simulate]
  - [Data, Simulation]
related:
  - stimulus-protocol
  - time-step
  - neuron-simulator
  - circuit
---

A simulation takes a model, a stimulus protocol and a duration, and numerically solves the model’s equations step by step. Its outputs are recordings, voltage traces and spike times, which can be analysed like experimental data.

On the platform a set of related simulations, for example one per stimulus strength, is run together as a campaign.
