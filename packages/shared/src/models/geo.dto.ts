export interface GeoPointDTO {
  type: 'Point';
  /** GeoJSON coordinate pair in [longitude, latitude] order. */
  coordinates: [number, number];
}
