'use client';

import { Polyline, MapContainer, TileLayer, CircleMarker, Popup, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

type LatLng = { latitude: number; longitude: number };

type Segment = {
    start: LatLng;
    end: LatLng;
    risk: number;
    placeLabel?: string;
};

interface RouteMapProps {
    start: LatLng;
    end: LatLng;
    shortestPath: LatLng[]; // typically [start, end]
    safePath: LatLng[]; // full polyline
    safeSegments: Segment[];
    selectionMode?: 'start' | 'end' | null;
    onSelectPoint?: (mode: 'start' | 'end', point: LatLng) => void;
}

const getRiskColor = (ratio: number) => {
    if (ratio >= 0.75) return '#f43f5e'; // rose-500
    if (ratio >= 0.4) return '#f59e0b'; // amber-500
    return '#6366f1'; // indigo-500
};

export default function RouteMap({
    start,
    end,
    shortestPath,
    safeSegments,
    safePath,
    selectionMode,
    onSelectPoint,
}: RouteMapProps) {
    const center: [number, number] = [(start.latitude + end.latitude) / 2, (start.longitude + end.longitude) / 2];
    const maxRisk = Math.max(1e-6, ...safeSegments.map((s) => s.risk));

    const MapClickHandler = () => {
        useMapEvents({
            click(e) {
                if (!onSelectPoint || !selectionMode) return;
                onSelectPoint(selectionMode, { latitude: e.latlng.lat, longitude: e.latlng.lng });
            },
        });
        return null;
    };

    return (
        <MapContainer
            center={center}
            zoom={13}
            style={{ width: '100%', height: '420px', background: '#0f172a' }}
            className="rounded-2xl"
        >
            <MapClickHandler />

            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            />

            {/* Direct / “fastest” line */}
            {shortestPath.length >= 2 ? (
                <Polyline
                    positions={shortestPath.map((p) => [p.latitude, p.longitude]) as [number, number][]}
                    pathOptions={{ color: '#f59e0b', weight: 3, opacity: 0.6, dashArray: '6 6' }}
                />
            ) : null}

            {/* Safe route overall line (underlay) */}
            {safePath.length >= 2 ? (
                <Polyline
                    positions={safePath.map((p) => [p.latitude, p.longitude]) as [number, number][]}
                    pathOptions={{ color: '#60a5fa', weight: 2, opacity: 0.22 }}
                />
            ) : null}

            {/* Safe route: color per segment */}
            {safeSegments.map((seg, idx) => {
                const ratio = seg.risk / maxRisk;
                const color = getRiskColor(ratio);
                return (
                    <Polyline
                        key={idx}
                        positions={[
                            [seg.start.latitude, seg.start.longitude],
                            [seg.end.latitude, seg.end.longitude],
                        ]}
                        pathOptions={{ color, weight: 4, opacity: 0.85 }}
                    >
                        <Popup>
                            <div className="min-w-[160px]">
                                <div className="font-semibold text-sm mb-1">{seg.placeLabel ?? 'Road segment'}</div>
                                <div className="text-xs text-gray-200">
                                    Risk: {seg.risk.toFixed(2)} (relative {(ratio * 100).toFixed(0)}%)
                                </div>
                            </div>
                        </Popup>
                    </Polyline>
                );
            })}

            {/* Start/end markers */}
            <CircleMarker
                center={[start.latitude, start.longitude]}
                radius={8}
                pathOptions={{ color: '#22c55e', fillColor: '#22c55e', fillOpacity: 0.9 }}
            >
                <Popup>Start</Popup>
            </CircleMarker>
            <CircleMarker
                center={[end.latitude, end.longitude]}
                radius={8}
                pathOptions={{ color: '#ef4444', fillColor: '#ef4444', fillOpacity: 0.9 }}
            >
                <Popup>End</Popup>
            </CircleMarker>
        </MapContainer>
    );
}

