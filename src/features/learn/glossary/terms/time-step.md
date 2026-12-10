---
term: Time step
aka:
  - dt
category: Simulation
short: How far forward in time a simulation moves each step.
facts:
  - label: Typical
    value: 0.025 ms
related:
  - simulation
  - neuron-simulator
---

Smaller steps are more accurate and slower. Detailed neuron models usually use a step of 0.025 ms, short enough to follow the fastest channels during a spike.
