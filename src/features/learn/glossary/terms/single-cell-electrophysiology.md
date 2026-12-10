---
term: Single cell electrophysiology
aka:
  - Electrical cell recording
category: Electrophysiology
short: Intracellular current-clamp recordings from single neurons, with their input stimuli.
platform:
  - [Data, Experimental, Single cell electrophysiology]
related:
  - current-clamp
  - nwb
  - e-feature
  - ion-channel-electrophysiology
---

These are experimental intracellular current-clamp recordings, typically obtained from the neuronal soma in biological experiments. Each dataset includes both the input stimuli and the corresponding trace recordings. A single file may contain recordings from multiple experiments of various types, with several experiments repeated across multiple iterations. The data is stored in NWB format, which is compatible with Python libraries such as [PyNWB](https://github.com/NeurodataWithoutBorders/pynwb) and [h5py](https://github.com/h5py/h5py). This dataset can be used to extract meaningful electrical features, such as voltage and current characteristics, using tools like [eFEL](https://github.com/openbraininstitute/eFEL) and [BluePyEfe](https://github.com/openbraininstitute/BluePyEfe). Note: Single cell electrophysiology data consists of current clamp data from single neurons and it differs from Ion channel electrophysiology data, which is voltage-clamp experiments done to record ion channel currents. See Ion channel electrophysiology in glossary for more details.
