'use client';

import { useEffect } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

interface Report {
    id: string;
    title: string;
    description: string;
    severity: number;
    createdAt: string;
    latitude: number;
    longitude: number;
    type: string;
    status: string;
}

interface MapComponentProps {
    reports: Report[];
    activeLocation?: [number, number] | null;
}

function MapFlyTo({ activeLocation }: { activeLocation?: [number, number] | null }) {
    const map = useMap();
    useEffect(() => {
        if (activeLocation) {
            map.flyTo(activeLocation, 16, { animate: true, duration: 1.5 });
        }
    }, [activeLocation, map]);
    return null;
}

export default function MapComponent({ reports, activeLocation }: MapComponentProps) {
    // Karachi center coords
    const center: [number, number] = [24.8607, 67.0011];

    const getSeverityColor = (severity: number) => {
        if (severity >= 7) return '#f43f5e'; // rose-500
        if (severity >= 4) return '#f59e0b'; // amber-500
        return '#6366f1'; // indigo-500
    };

    return (
        <MapContainer
            center={center}
            zoom={13}
            style={{ width: '100%', height: '100%', background: '#0f172a' }}
            className="rounded-2xl"
        >
            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            />
            <MapFlyTo activeLocation={activeLocation} />
            {reports.map((report) => (
                <CircleMarker
                    key={report.id}
                    center={[report.latitude, report.longitude]}
                    radius={report.severity * 2}
                    pathOptions={{
                        color: getSeverityColor(report.severity),
                        fillColor: getSeverityColor(report.severity),
                        fillOpacity: 0.4,
                        weight: 2,
                    }}
                >
                    <Popup className="custom-popup">
                        <div className="p-1">
                            <p className="font-bold text-sm mb-1">{report.title}</p>
                            <p className="text-xs text-gray-600 mb-2">{report.type.replace('_', ' ')}</p>
                            <p className="text-xs">{report.description}</p>
                            <div className="mt-2 flex items-center gap-1">
                                <span
                                    className="text-xs font-semibold px-2 py-0.5 rounded-full text-white"
                                    style={{ background: getSeverityColor(report.severity) }}
                                >
                                    Severity: {report.severity}/10
                                </span>
                            </div>
                        </div>
                    </Popup>
                </CircleMarker>
            ))}
        </MapContainer>
    );
}
