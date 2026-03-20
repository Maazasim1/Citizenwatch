'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Navbar from '../../components/Navbar';

type LatLng = { latitude: number; longitude: number };
type Segment = {
    start: LatLng;
    end: LatLng;
    risk: number;
    placeLabel?: string;
};

type Suggestion = {
    label: string;
    latitude: number;
    longitude: number;
    type: string;
};

const RouteMap = dynamic(() => import('../../components/RouteMap'), {
    ssr: false,
    loading: () => <div className="w-full h-[420px] bg-slate-900 rounded-2xl animate-pulse" />,
});

export default function RoutePage() {
    const [start, setStart] = useState<LatLng>({ latitude: 24.8607, longitude: 67.0011 });
    const [end, setEnd] = useState<LatLng>({ latitude: 24.8715, longitude: 67.0305 });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const [shortestPath, setShortestPath] = useState<LatLng[]>([start, end]);
    const [safePath, setSafePath] = useState<LatLng[]>([]);
    const [safeSegments, setSafeSegments] = useState<Segment[]>([]);
    const [pickMode, setPickMode] = useState<'start' | 'end' | null>(null);
    const [avoidedPlaces, setAvoidedPlaces] = useState<Array<{ label: string; diff: number }>>([]);

    const [startAddress, setStartAddress] = useState('');
    const [endAddress, setEndAddress] = useState('');
    const [activeAddressField, setActiveAddressField] = useState<'start' | 'end' | null>(null);
    const [startSuggestions, setStartSuggestions] = useState<Suggestion[]>([]);
    const [endSuggestions, setEndSuggestions] = useState<Suggestion[]>([]);

    const [stats, setStats] = useState<{
        shortestDistanceKm: number;
        shortestRiskAvg: number;
        safeDistanceKm: number;
        safeRiskAvg: number;
        riskReductionPct: number;
    } | null>(null);

    const computePayload = useMemo(() => {
        return {
            start,
            end,
        };
    }, [start, end]);

    const searchGeocode = async (query: string): Promise<Suggestion[]> => {
        const res = await fetch(`http://localhost:3001/api/geocode?query=${encodeURIComponent(query)}&limit=6`);
        if (!res.ok) return [];
        const data = await res.json();
        return (data?.results ?? []) as Suggestion[];
    };

    useEffect(() => {
        if (activeAddressField !== 'start') return;
        const q = startAddress.trim();
        if (q.length < 3) {
            setStartSuggestions([]);
            return;
        }

        const t = setTimeout(() => {
            searchGeocode(q)
                .then((results) => setStartSuggestions(results))
                .catch(() => setStartSuggestions([]));
        }, 350);

        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [startAddress, activeAddressField]);

    useEffect(() => {
        if (activeAddressField !== 'end') return;
        const q = endAddress.trim();
        if (q.length < 3) {
            setEndSuggestions([]);
            return;
        }

        const t = setTimeout(() => {
            searchGeocode(q)
                .then((results) => setEndSuggestions(results))
                .catch(() => setEndSuggestions([]));
        }, 350);

        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [endAddress, activeAddressField]);

    const handleCompute = async () => {
        setError('');
        setLoading(true);
        try {
            const res = await fetch('http://localhost:3001/api/routes/compute', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(computePayload),
            });

            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data.error || 'Route computation failed');
            }

            const data = await res.json();

            setShortestPath(data.shortest?.path ?? [start, end]);
            setSafePath(data.safe?.path ?? [start, end]);
            setSafeSegments(data.safe?.segments ?? []);
            setAvoidedPlaces(data.meta?.avoidedPlaces ?? []);
            setStats({
                shortestDistanceKm: data.shortest?.distanceKm ?? 0,
                shortestRiskAvg: data.shortest?.riskAvg ?? 0,
                safeDistanceKm: data.safe?.distanceKm ?? 0,
                safeRiskAvg: data.safe?.riskAvg ?? 0,
                riskReductionPct: data.safe?.riskReductionPct ?? 0,
            });
        } catch (e: any) {
            setError(e?.message || 'Route computation failed');
        } finally {
            setLoading(false);
        }
    };

    const selectSuggestion = (field: 'start' | 'end', s: Suggestion) => {
        if (field === 'start') {
            setStart({ latitude: s.latitude, longitude: s.longitude });
            setStartAddress(s.label);
            setStartSuggestions([]);
        } else {
            setEnd({ latitude: s.latitude, longitude: s.longitude });
            setEndAddress(s.label);
            setEndSuggestions([]);
        }
        setActiveAddressField(null);
        setPickMode(null);
    };

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
            <Navbar />

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="flex items-start justify-between gap-6 mb-6">
                    <div>
                        <h1 className="text-2xl font-bold">Safe Route (Pilot)</h1>
                        <p className="text-slate-400 text-sm mt-1">
                            Computes a risk-aware route using nearby VERIFIED reports + hotspot risk density. (Road-network routing comes next.)
                        </p>
                    </div>

                    {stats ? (
                        <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-sm">
                            <div>Risk reduction: <span className="text-indigo-300 font-semibold">{stats.riskReductionPct.toFixed(1)}%</span></div>
                            <div className="text-slate-400 mt-1">
                                Avg risk: {stats.safeRiskAvg.toFixed(2)} (safe) vs {stats.shortestRiskAvg.toFixed(2)} (shortest)
                            </div>
                            <div className="text-slate-400 mt-1">
                                Distance: {stats.safeDistanceKm.toFixed(2)}km (safe) vs {stats.shortestDistanceKm.toFixed(2)}km (shortest)
                            </div>
                        </div>
                    ) : null}
                </div>

                {avoidedPlaces.length > 0 ? (
                    <div className="mb-6 bg-slate-900 border border-slate-800 rounded-2xl px-4 py-4">
                        <h2 className="text-sm font-semibold mb-2">Danger zones avoided</h2>
                        <div className="text-xs text-slate-400 mb-3">
                            Exposure change (shortest → safe). Negative/low means the safe route didn’t reduce risk much there.
                        </div>
                        <div className="space-y-2">
                            {avoidedPlaces.slice(0, 5).map((p, idx) => (
                                <div key={`${p.label}-${idx}`} className="flex items-center justify-between gap-3 text-sm">
                                    <div className="text-indigo-300 font-medium truncate">{p.label}</div>
                                    <div className="text-slate-400 text-xs">
                                        Δ exposure: {p.diff.toFixed(2)}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                ) : null}

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-1 space-y-4">
                        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                            <h2 className="text-sm font-semibold mb-3">Start</h2>
                            <div className="space-y-3 relative">
                                <label className="block text-xs text-slate-400 font-semibold uppercase tracking-widest">
                                    Address (autocomplete)
                                </label>
                                <input
                                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                                    value={startAddress}
                                    onChange={(e) => {
                                        setStartAddress(e.target.value);
                                        setStartSuggestions([]);
                                    }}
                                    onFocus={() => {
                                        setActiveAddressField('start');
                                        setPickMode(null);
                                    }}
                                    placeholder="Type an address..."
                                />

                                {activeAddressField === 'start' && startSuggestions.length > 0 ? (
                                    <div className="absolute left-0 right-0 mt-2 bg-slate-950 border border-slate-800 rounded-xl z-50 overflow-hidden">
                                        {startSuggestions.map((s, idx) => (
                                            <button
                                                type="button"
                                                key={`${s.label}-${idx}`}
                                                className="w-full text-left px-4 py-2 text-sm text-slate-200 hover:bg-slate-900 transition-colors border-b border-slate-800 last:border-b-0"
                                                onClick={() => selectSuggestion('start', s)}
                                            >
                                                {s.label}
                                            </button>
                                        ))}
                                    </div>
                                ) : null}

                                <div className="pt-2">
                                    <div className="flex items-center justify-between mb-2">
                                        <label className="block text-xs text-slate-400 font-semibold uppercase tracking-widest">Latitude</label>
                                    </div>
                                    <input
                                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                                        value={String(start.latitude)}
                                        onChange={(e) => {
                                            setStart((s) => ({ ...s, latitude: Number(e.target.value) }));
                                            setStartAddress('');
                                            setStartSuggestions([]);
                                            setActiveAddressField(null);
                                        }}
                                    />
                                    <div className="flex items-center justify-between mb-2 mt-3">
                                        <label className="block text-xs text-slate-400 font-semibold uppercase tracking-widest">Longitude</label>
                                    </div>
                                    <input
                                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                                        value={String(start.longitude)}
                                        onChange={(e) => {
                                            setStart((s) => ({ ...s, longitude: Number(e.target.value) }));
                                            setStartAddress('');
                                            setStartSuggestions([]);
                                            setActiveAddressField(null);
                                        }}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                            <h2 className="text-sm font-semibold mb-3">End</h2>
                            <div className="space-y-3 relative">
                                <label className="block text-xs text-slate-400 font-semibold uppercase tracking-widest">
                                    Address (autocomplete)
                                </label>
                                <input
                                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                                    value={endAddress}
                                    onChange={(e) => {
                                        setEndAddress(e.target.value);
                                        setEndSuggestions([]);
                                    }}
                                    onFocus={() => {
                                        setActiveAddressField('end');
                                        setPickMode(null);
                                    }}
                                    placeholder="Type an address..."
                                />

                                {activeAddressField === 'end' && endSuggestions.length > 0 ? (
                                    <div className="absolute left-0 right-0 mt-2 bg-slate-950 border border-slate-800 rounded-xl z-50 overflow-hidden">
                                        {endSuggestions.map((s, idx) => (
                                            <button
                                                type="button"
                                                key={`${s.label}-${idx}`}
                                                className="w-full text-left px-4 py-2 text-sm text-slate-200 hover:bg-slate-900 transition-colors border-b border-slate-800 last:border-b-0"
                                                onClick={() => selectSuggestion('end', s)}
                                            >
                                                {s.label}
                                            </button>
                                        ))}
                                    </div>
                                ) : null}

                                <div className="pt-2">
                                    <div className="flex items-center justify-between mb-2">
                                        <label className="block text-xs text-slate-400 font-semibold uppercase tracking-widest">Latitude</label>
                                    </div>
                                    <input
                                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                                        value={String(end.latitude)}
                                        onChange={(e) => {
                                            setEnd((s) => ({ ...s, latitude: Number(e.target.value) }));
                                            setEndAddress('');
                                            setEndSuggestions([]);
                                            setActiveAddressField(null);
                                        }}
                                    />
                                    <div className="flex items-center justify-between mb-2 mt-3">
                                        <label className="block text-xs text-slate-400 font-semibold uppercase tracking-widest">Longitude</label>
                                    </div>
                                    <input
                                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                                        value={String(end.longitude)}
                                        onChange={(e) => {
                                            setEnd((s) => ({ ...s, longitude: Number(e.target.value) }));
                                            setEndAddress('');
                                            setEndSuggestions([]);
                                            setActiveAddressField(null);
                                        }}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                            <h2 className="text-sm font-semibold mb-3">Pick on Map</h2>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveAddressField(null);
                                        setPickMode('start');
                                    }}
                                    className={`flex-1 px-3 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                                        pickMode === 'start' ? 'bg-indigo-500/10 border-indigo-500/40 text-indigo-300' : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white'
                                    }`}
                                >
                                    Set Start
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveAddressField(null);
                                        setPickMode('end');
                                    }}
                                    className={`flex-1 px-3 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                                        pickMode === 'end' ? 'bg-indigo-500/10 border-indigo-500/40 text-indigo-300' : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white'
                                    }`}
                                >
                                    Set End
                                </button>
                            </div>
                            {pickMode ? (
                                <div className="text-xs text-amber-300 mt-2">
                                    Map click mode: {pickMode === 'start' ? 'Start' : 'End'} (click a point)
                                </div>
                            ) : (
                                <div className="text-xs text-slate-500 mt-2">Or just type coordinates.</div>
                            )}
                        </div>

                        {error ? (
                            <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm rounded-xl px-4 py-3">
                                {error}
                            </div>
                        ) : null}

                        <button
                            type="button"
                            onClick={handleCompute}
                            disabled={loading}
                            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-3.5 rounded-xl font-semibold text-sm transition-all active:scale-95 shadow-lg shadow-indigo-600/20 disabled:opacity-60"
                        >
                            {loading ? 'Computing...' : 'Compute Safe Route'}
                        </button>
                    </div>

                    <div className="lg:col-span-2">
                        <RouteMap
                            start={start}
                            end={end}
                            shortestPath={shortestPath}
                            safePath={safePath}
                            safeSegments={safeSegments}
                            selectionMode={pickMode}
                            onSelectPoint={(mode, point) => {
                                if (mode === 'start') {
                                    setStart(point);
                                    setStartAddress('');
                                    setStartSuggestions([]);
                                } else {
                                    setEnd(point);
                                    setEndAddress('');
                                    setEndSuggestions([]);
                                }
                                setActiveAddressField(null);
                                setPickMode(null);
                            }}
                        />

                        {safeSegments.length > 0 ? (
                            <div className="mt-4 bg-slate-900 border border-slate-800 rounded-2xl p-4">
                                <div className="flex items-center justify-between gap-3 mb-3">
                                    <h2 className="text-sm font-semibold">Safe Route Segment Breakdown</h2>
                                    <div className="text-xs text-slate-400">
                                        {safeSegments.length} segment(s) · risk-colored by relative hotspot density
                                    </div>
                                </div>

                                {(() => {
                                    const maxRisk = Math.max(1e-6, ...safeSegments.map((s) => s.risk));
                                    const level = (ratio: number) => {
                                        if (ratio >= 0.66) return { label: 'High', className: 'text-rose-300' };
                                        if (ratio >= 0.33) return { label: 'Medium', className: 'text-amber-300' };
                                        return { label: 'Low', className: 'text-indigo-300' };
                                    };

                                    return (
                                        <div className="space-y-2 max-h-[240px] overflow-auto pr-1">
                                            {safeSegments
                                                .map((s, idx) => {
                                                    const ratio = s.risk / maxRisk;
                                                    const l = level(ratio);
                                                    return { s, idx, ratio, l };
                                                })
                                                .sort((a, b) => b.s.risk - a.s.risk)
                                                .map(({ s, idx, l }) => (
                                                    <div
                                                        key={`${idx}-${s.start.latitude}-${s.start.longitude}`}
                                                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs flex items-start justify-between gap-3"
                                                    >
                                                        <div>
                                                            <div className={`font-semibold ${l.className}`}>
                                                                {l.label} risk
                                                            </div>
                                                            <div className="text-slate-400">
                                                                Segment {idx + 1}: risk {s.risk.toFixed(2)}
                                                            </div>
                                                        </div>
                                                        <div className="text-slate-600">
                                                            {s.placeLabel ?? 'Road segment'}
                                                        </div>
                                                    </div>
                                                ))}
                                        </div>
                                    );
                                })()}
                            </div>
                        ) : null}
                    </div>
                </div>
            </main>
        </div>
    );
}

