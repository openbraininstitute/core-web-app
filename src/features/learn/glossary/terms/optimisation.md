---
term: Optimisation
aka:
  - Parameter fitting
category: Modelling
short: Searching for the model parameters that best reproduce experimental data.
platform:
  - [Workflows, Optimize]
  - [Data, Simulation, E-model optimization result]
related:
  - e-model
  - e-feature
  - validation
---

For an e-model, the parameters are channel densities and the score is how far the model’s e-features are from the recorded ones. Evolutionary algorithms try many candidate models, keep the best, and vary them, often over thousands of generations.
