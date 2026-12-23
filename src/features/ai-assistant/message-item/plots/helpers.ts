export function renameMapboxToMap(plotJson: string): string {
  return plotJson.replace(/"(scatter|choropleth|density)?mapbox(\d*)"/g, '"$1map$2"');
}
