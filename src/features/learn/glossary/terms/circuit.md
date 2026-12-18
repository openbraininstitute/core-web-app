---
term: "Circuit"
category: Artifact
type: "Model"
status: "Available"
---

A neuronal network of interconnected neurons that work together to process information and generate specific outputs or behaviors. Circuits in the data base are in [SONATA format](https://sonata-extension.readthedocs.io/en/latest/). This is a graph-based representation of a neuronal network, where nodes correspond to brain cells (neurons or virtual input sources) and edges represent their connections (such as synapses or other forms of contact). Nodes and edges are organized into populations for convenience, and can be described with extensive, user-defined attributes. The entire circuit, including its structure, cell and synapse properties, is encoded using standardized, efficient file formats (CSV, HDF5, and JSON) to support large-scale, reproducible computational modeling and simulation of brain networks. We categorize circuits into different types:

- **Whole brain (whole_brain)**: Circuit representing an entire brain.
- **Brain region (region)**: Atlas-based continuous volume of an entire brain region or a set of continuous sub-regions. 
- **System (system)**: Non-continuous circuit consisting of at least two microcircuits/regions that are connected by inter-region connectivity. 
- **Microcircuit (microcircuit)**: Any circuit larger than 20 neurons but not being a region, system, or whole-brain circuit.
- **Small microcircuit (small)**: Circuit with 3-20 neurons together with synapses coming from inside and outside its volume (usually called intrinsic and extrinsic synapses respectively).
- **Paired neuron (pair)**: Circuit with 2 connected neurons together with its extrinsic synapses.
- **Synaptome (single)**: Circuit with a single neuron together with its extrinsic synapses (see the **Synaptome** term).
