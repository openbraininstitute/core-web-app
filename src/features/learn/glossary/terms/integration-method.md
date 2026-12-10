---
term: Numerical integration
aka:
  - Implicit Euler
  - Crank–Nicolson
category: Simulation
short: The method a simulator uses to step a model’s equations forward in time.
related:
  - time-step
  - neuron-simulator
  - simulation
---

Neuron models are stiff, mixing very fast and slow processes, so simulators like NEURON use implicit methods that stay stable at reasonable time steps. Crank–Nicolson is more accurate for the same step; backward Euler is more robust.
