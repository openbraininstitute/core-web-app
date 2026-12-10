---
term: Ion channel electrophysiology
category: Electrophysiology
short: Voltage-clamp recordings of ion channel currents, usually from channels expressed in cell lines.
platform:
  - [Data, Experimental, Ion channel electrophysiology]
related:
  - ion-channel
  - voltage-clamp
  - nwb
  - ion-channel-model
---

Electrophysiological recordings of [ion channel](https://en.wikipedia.org/wiki/Ion_channel) activity, typically obtained from ion channels expressed in biological cell lines such as CHO (Chinese Hamster Ovary) cells in biological experiments. These recordings contain the ion channel current recordings from various activation, inactivation, deactivation and other voltage-clamp protocols. See Ranjan et al. (2019), https://doi.org/10.3389/fncel.2019.00358 and [Channelpedia](https://channelpedia.epfl.ch/) for more details. The data is stored in NWB format, which is compatible with Python libraries such as [h5py](https://github.com/h5py/h5py). This dataset can be used to extract meaningful electrical features, such as voltage and current characteristics, using tools like [eFEL](https://github.com/openbraininstitute/eFEL).
