import { describe, expect, it } from 'vitest';

import { renameMapboxToMap } from '@/features/ai-assistant/message-item/plots/helpers';

const rename = (plot: unknown) => JSON.parse(renameMapboxToMap(JSON.stringify(plot)));

describe('renameMapboxToMap', () => {
  it('gives the removed map traces and their layout the names Plotly 4 draws', () => {
    expect(
      rename({
        data: [
          { type: 'scattermapbox', subplot: 'mapbox' },
          { type: 'choroplethmapbox', subplot: 'mapbox2' },
          { type: 'densitymapbox' },
        ],
        layout: { mapbox: { style: 'open-street-map' }, mapbox2: { zoom: 3 } },
      })
    ).toEqual({
      data: [
        { type: 'scattermap', subplot: 'map' },
        { type: 'choroplethmap', subplot: 'map2' },
        { type: 'densitymap' },
      ],
      layout: { map: { style: 'open-street-map' }, map2: { zoom: 3 } },
    });
  });

  it('leaves every other plot and text as it is', () => {
    const plot = {
      data: [{ type: 'scatter', name: 'mapbox style', text: ['a "mapbox" label'] }],
      layout: { title: { text: 'scattermapbox in a title' } },
    };
    expect(rename(plot)).toEqual(plot);
  });
});
