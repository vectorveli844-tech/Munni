import type { TrackPoint, TrailWaypoint } from '../types/nepal';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildGpxXml(params: {
  title: string;
  region: string;
  adventureType: string;
  points: TrackPoint[];
  waypoints?: TrailWaypoint[];
}): string {
  const { title, region, adventureType, points, waypoints = [] } = params;
  const nowIso = new Date().toISOString();

  const wptXml = waypoints
    .map(
      (w) =>
        `  <wpt lat="${w.lat.toFixed(6)}" lon="${w.lon.toFixed(6)}">\n` +
        `    <ele>${w.ele.toFixed(1)}</ele>\n` +
        `    <name>${escapeXml(w.name)}</name>\n` +
        `    <desc>${escapeXml(w.note)}</desc>\n` +
        `    <sym>${escapeXml(w.kind)}</sym>\n` +
        `  </wpt>`
    )
    .join('\n');

  const trkptsXml = points
    .map(
      (pt) =>
        `      <trkpt lat="${pt.lat.toFixed(6)}" lon="${pt.lon.toFixed(6)}">\n` +
        `        <ele>${pt.ele.toFixed(1)}</ele>\n` +
        `        <time>${pt.timestamp || nowIso}</time>\n` +
        `        <extensions><surface>${escapeXml(pt.surface)}</surface></extensions>\n` +
        `      </trkpt>`
    )
    .join('\n');

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<gpx version="1.1" creator="HimalTrail Nepal" xmlns="http://www.topografix.com/GPX/1/1">\n` +
    `  <metadata>\n` +
    `    <name>${escapeXml(title)}</name>\n` +
    `    <desc>${escapeXml(`${region} · ${adventureType} track recorded on HimalTrail Nepal`)}</desc>\n` +
    `    <time>${nowIso}</time>\n` +
    `  </metadata>\n` +
    (wptXml ? `${wptXml}\n` : '') +
    `  <trk>\n` +
    `    <name>${escapeXml(title)}</name>\n` +
    `    <type>${escapeXml(adventureType)}</type>\n` +
    `    <trkseg>\n` +
    `${trkptsXml}\n` +
    `    </trkseg>\n` +
    `  </trk>\n` +
    `</gpx>\n`
  );
}

export function downloadGpxFile(filename: string, gpxXml: string): void {
  const safeName = filename.replace(/[^a-zA-Z0-9_\-]+/g, '_').toLowerCase() || 'nepal_track';
  const blob = new Blob([gpxXml], { type: 'application/gpx+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${safeName}.gpx`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseGpxXml(xmlText: string): {
  title: string;
  points: TrackPoint[];
  distanceKm: number;
  elevationGainM: number;
  maxElevationM: number;
} {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const titleNode = doc.querySelector('trk > name') || doc.querySelector('metadata > name');
  const title = titleNode?.textContent?.trim() || 'Imported GPX Route';

  const trkpts = Array.from(doc.querySelectorAll('trkpt'));
  const points: TrackPoint[] = trkpts
    .map((el) => {
      const lat = Number(el.getAttribute('lat'));
      const lon = Number(el.getAttribute('lon'));
      const ele = Number(el.querySelector('ele')?.textContent || '1400');
      const time = el.querySelector('time')?.textContent || undefined;
      if (Number.isNaN(lat) || Number.isNaN(lon)) return null;
      return {
        lat,
        lon,
        ele: Number.isNaN(ele) ? 1400 : ele,
        surface: 'alpine_singletrack' as const,
        timestamp: time,
      };
    })
    .filter((p): p is NonNullable<typeof p> => p !== null);

  let distanceKm = 0;
  let elevationGainM = 0;
  let maxElevationM = points.length ? points[0].ele : 0;

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    distanceKm += haversineKm(prev.lat, prev.lon, curr.lat, curr.lon);
    if (curr.ele > prev.ele) {
      elevationGainM += curr.ele - prev.ele;
    }
    if (curr.ele > maxElevationM) {
      maxElevationM = curr.ele;
    }
  }

  return {
    title,
    points,
    distanceKm: Number(distanceKm.toFixed(2)),
    elevationGainM: Math.round(elevationGainM),
    maxElevationM: Math.round(maxElevationM),
  };
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
